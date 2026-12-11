const fs = require('fs');
const path = require('path');

if (!process.env.PUPPETEER_CACHE_DIR && (process.env.RENDER || process.platform === 'linux')) {
  process.env.PUPPETEER_CACHE_DIR = path.resolve(__dirname, '../../.cache/puppeteer');
}

const puppeteer = require('puppeteer');
const Quotation = require('../models/Quotation.model');
const { TAX_TYPES, ACTIVITY_MODULES, ACTIVITY_ACTIONS } = require('../config/constants');
const logger = require('../config/logger');
const { assertRecordAccess } = require('../middlewares/scope.middleware');
const { UPLOADS_ROOT } = require('../utils/fileHelper');
const { getCompanySettings } = require('./settings.service');
const { recordActivity } = require('./activityLog.service');
const cacheService = require('./cache.service');

const TEMPLATE_HTML_PATH = path.resolve(__dirname, '../templates/quotationPdf.html');
const TEMPLATE_CSS_PATH = path.resolve(__dirname, '../templates/quotationPdf.css');

const PDF_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CONCURRENT_PDF_JOBS = 3;

let browserInstance = null;
let browserLaunchPromise = null;
let activePdfJobs = 0;
const pdfWaitQueue = [];

/**
 * Limits concurrent Puppeteer PDF renders to prevent memory spikes under load.
 */
const acquirePdfSlot = () => {
  if (activePdfJobs < MAX_CONCURRENT_PDF_JOBS) {
    activePdfJobs += 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    pdfWaitQueue.push(resolve);
  });
};

const releasePdfSlot = () => {
  const nextResolve = pdfWaitQueue.shift();
  if (nextResolve) {
    nextResolve();
    return;
  }
  activePdfJobs = Math.max(0, activePdfJobs - 1);
};

const getPdfRenderStats = () => ({
  activeJobs: activePdfJobs,
  queuedJobs: pdfWaitQueue.length,
  maxConcurrentJobs: MAX_CONCURRENT_PDF_JOBS,
});

const escapeHtml = (input = '') =>
  String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatCurrency = (amount, symbol = '₹') => {
  const num = Number(amount || 0);
  const formatted = num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${escapeHtml(symbol)} ${formatted}`;
};

const formatRs = (amount) => {
  const num = Math.round(Number(amount || 0));
  const formatted = num.toLocaleString('en-IN');
  return `Rs. ${formatted}/-`;
};

const formatNumberIn = (amount) => {
  const num = Math.round(Number(amount || 0));
  return num.toLocaleString('en-IN');
};

const formatDate = (dateInput) => {
  if (!dateInput) return '-';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '-';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
};

const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

/**
 * Reads a local /uploads/... image safely into a base64 data URI for reliable Puppeteer rendering.
 */
const loadLocalUploadAsDataUri = async (publicUrl) => {
  if (!publicUrl || typeof publicUrl !== 'string') {
    return null;
  }

  if (/^https?:\/\//i.test(publicUrl)) {
    try {
      const response = await fetch(publicUrl);
      if (!response.ok) return null;
      const contentType = response.headers.get('content-type') || 'image/png';
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      return `data:${contentType};base64,${buffer.toString('base64')}`;
    } catch {
      return null;
    }
  }

  if (!publicUrl.startsWith('/uploads/')) {
    return null;
  }

  const relativePath = publicUrl.replace(/^\/uploads\//, '');
  const resolvedPath = path.resolve(UPLOADS_ROOT, relativePath);
  if (!resolvedPath.startsWith(UPLOADS_ROOT + path.sep)) {
    return null;
  }

  try {
    const buffer = await fs.promises.readFile(resolvedPath);
    const ext = path.extname(resolvedPath).toLowerCase();
    const mime = MIME_BY_EXT[ext] || 'image/png';
    return `data:${mime};base64,${buffer.toString('base64')}`;
  } catch {
    return null;
  }
};

const buildScopeBullets = (item) => {
  const bullets = [];
  if (item.description) {
    item.description
      .split(/\r?\n/)
      .map((line) => line.replace(/^[•\->➤\s]+/, '').trim())
      .filter(Boolean)
      .forEach((line) => bullets.push(line));
  }
  if (Array.isArray(item.technicalSpecs)) {
    item.technicalSpecs.forEach((spec) => {
      if (!spec?.label && !spec?.value) return;
      const unitText = spec.unit ? ` ${spec.unit}` : '';
      bullets.push(
        spec.label && spec.value
          ? `${spec.label}: ${spec.value}${unitText}`
          : `${spec.label || spec.value}${unitText}`
      );
    });
  }
  return bullets;
};

const buildItemsRowsHtml = async (items = []) => {
  const resolved = await Promise.all(
    items.map(async (item, index) => {
      let imageHtml = '';
      if (item.includeImage && item.imageUrl) {
        const dataUri = await loadLocalUploadAsDataUri(item.imageUrl);
        if (dataUri) {
          imageHtml = `<img class="item-image" src="${dataUri}" alt="${escapeHtml(item.productName)}" />`;
        }
      }
      return { item, index, imageHtml };
    })
  );

  const hasAnyImage = resolved.some((entry) => Boolean(entry.imageHtml));

  const rows = resolved.map(({ item, index, imageHtml }) => {
    const makeLine = item.make
      ? `<div class="item-make">Make: ${escapeHtml(item.make)}</div>`
      : item.productCode
      ? `<div class="item-make">Code: ${escapeHtml(item.productCode)}</div>`
      : '';

    const bullets = buildScopeBullets(item);
    const scopeHtml = bullets.length
      ? `
          <div class="scope-heading">Scope of Supply:</div>
          <ul class="scope-list">
            ${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
          </ul>
        `
      : '';

    const qtyNum = Number(item.quantity || 0);
    const qtyDisplay =
      Number.isInteger(qtyNum) && qtyNum > 0 && qtyNum < 10
        ? String(qtyNum).padStart(2, '0')
        : escapeHtml(item.quantity);

    const baseLineAmount = Number(item.taxableAmount ?? item.netAmount ?? item.lineTotal ?? 0);
    const amountDisplay = baseLineAmount <= 0 ? 'Include' : formatRs(baseLineAmount);
    const imageCellHtml = hasAnyImage ? `<td class="item-image-cell">${imageHtml}</td>` : '';

    return `
        <tr>
          <td class="cell-center">${index + 1}</td>
          <td>
            <div class="item-model">Model: <span class="item-model-name">${escapeHtml(item.productName)}</span></div>
            ${makeLine}
            ${scopeHtml}
          </td>
          ${imageCellHtml}
          <td class="cell-center">${qtyDisplay}</td>
          <td class="cell-amount">${amountDisplay}</td>
        </tr>
      `;
  });

  return { rowsHtml: rows.join(''), hasAnyImage };
};

const buildMechTechLogoSvg = () => `
  <svg width="48" height="48" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" style="display:block;flex-shrink:0;">
    <g fill="#ffffff" stroke="#ffffff" stroke-width="2" stroke-linejoin="round">
      <polygon points="43,5 57,5 60,18 40,18" />
      <polygon points="43,5 57,5 60,18 40,18" transform="rotate(45 50 50)" />
      <polygon points="43,5 57,5 60,18 40,18" transform="rotate(90 50 50)" />
      <polygon points="43,5 57,5 60,18 40,18" transform="rotate(135 50 50)" />
      <polygon points="43,5 57,5 60,18 40,18" transform="rotate(180 50 50)" />
      <polygon points="43,5 57,5 60,18 40,18" transform="rotate(225 50 50)" />
      <polygon points="43,5 57,5 60,18 40,18" transform="rotate(270 50 50)" />
      <polygon points="43,5 57,5 60,18 40,18" transform="rotate(315 50 50)" />
      <circle cx="50" cy="50" r="35" stroke="none" />
    </g>
    <circle cx="50" cy="50" r="28" fill="#ffffff" stroke="#26282a" stroke-width="1.8" />
    <path d="M28,31 L72,31 L74,33.5 L74,37.5 L56,37.5 L56,45.5 L50,51 L44,45.5 L44,37.5 L26,37.5 L26,33.5 Z" fill="#ffa800" />
    <path d="M26,39.5 L35.5,39.5 L50,53 L64.5,39.5 L74,39.5 L74,69 L71,71 L64.5,71 L64.5,49.5 L50,62.5 L35.5,49.5 L35.5,71 L29,71 L26,69 Z" fill="#ffa800" />
    <path d="M44,61 L50,66.5 L56,61 L56,71 L44,71 Z" fill="#ffa800" />
  </svg>
`;

const buildLetterheadHeader = ({ settings }) => {
  const companyName = (settings.companyName || 'MechTech Engineers').trim();
  const isDefaultBrand = companyName.toLowerCase() === 'mechtech engineers';

  const brandWordmark = isDefaultBrand
    ? `<div style="font-family:'Arial Black','Segoe UI Black',Impact,sans-serif;font-weight:900;font-size:19.5px;line-height:1;letter-spacing:0.2px;white-space:nowrap;margin-top:2px;"><span style="color:#ffa800;">M</span><span style="color:#ffffff;">echTech</span> <span style="color:#ffa800;">E</span><span style="color:#ffffff;">ngineers</span></div>`
    : `<div style="font-family:'Arial Black','Segoe UI Black',Impact,sans-serif;font-weight:900;font-size:18px;line-height:1;color:#ffa800;white-space:nowrap;margin-top:2px;">${escapeHtml(companyName)}</div>`;

  const logoHtml = `
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;">
      ${buildMechTechLogoSvg()}
      ${brandWordmark}
    </div>
  `;

  const phone = escapeHtml(settings.phone || '+91 9662064892');
  const email = escapeHtml(settings.email || 'mechtechengineers21@gmail.com');
  const website = escapeHtml(settings.website || 'www.mechtechengineers.com');

  const contactRow = (text, iconSvg) =>
    text
      ? `<div style="display:flex;align-items:center;justify-content:flex-end;gap:7px;margin-bottom:3.5px;font-size:10px;color:#1f2937;font-weight:500;line-height:1.2;">
           <span>${text}</span>
           <span style="width:14px;height:14px;background:#26282a;color:#ffffff;display:inline-flex;align-items:center;justify-content:center;border-radius:2px;flex-shrink:0;">${iconSvg}</span>
         </div>`
      : '';

  const phoneIcon = `<svg width="8.5" height="8.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`;
  const mailIcon = `<svg width="8.5" height="8.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`;
  const webIcon = `<svg width="8.5" height="8.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;

  return `
    <style>#header, #footer { padding: 0 !important; margin: 0 !important; }</style>
    <div style="width:100%;font-family:'Segoe UI',Arial,sans-serif;-webkit-print-color-adjust:exact;position:relative;height:88px;overflow:hidden;margin:0;padding:0;background:#ffffff;box-sizing:border-box;">
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" style="position:absolute;top:0;left:0;width:100%;height:86px;display:block;">
        <polygon points="0,0 468,0 488,24 414,100 0,100" fill="#26282a" />
        <polygon points="484,0 1000,0 1000,24 504,24" fill="#ffa800" />
        <polygon points="504,24 528,24 454,100 430,100" fill="#e5e7eb" />
      </svg>
      <div style="position:absolute;top:0;left:0;width:44%;height:86px;display:flex;align-items:center;justify-content:center;padding:6px 14px;box-sizing:border-box;">
        ${logoHtml}
      </div>
      <div style="position:absolute;top:29px;right:16mm;text-align:right;white-space:nowrap;">
        ${contactRow(phone, phoneIcon)}
        ${contactRow(email, mailIcon)}
        ${contactRow(website, webIcon)}
      </div>
    </div>
  `;
};

const buildLetterheadFooter = ({ settings }) => {
  const addressParts = [
    settings.address?.line1,
    settings.address?.line2,
    settings.address?.city,
    settings.address?.state,
    settings.address?.pincode,
  ].filter(Boolean);
  const addrLine = addressParts.length
    ? escapeHtml(addressParts.join(', '))
    : 'Plot No 32, B. N. Industrial Estate, Nr. Gate No. 05, Nikol Cross Road, S.P. Ring Road, Kathwada GIDC, Ahmedabad - 382430.';
  const emailLine = `Email: ${escapeHtml(settings.email || 'mechtechengineers21@gmail.com')}`;

  return `
    <style>#header, #footer { padding: 0 !important; margin: 0 !important; }</style>
    <div style="width:100%;font-family:'Segoe UI',Arial,sans-serif;-webkit-print-color-adjust:exact;position:relative;height:80px;overflow:hidden;margin:0;padding:0;background:#ffffff;box-sizing:border-box;">
      <div style="position:absolute;bottom:25px;left:16mm;max-width:45%;font-size:8.5px;line-height:1.35;color:#374151;">
        <div>${addrLine}</div>
        <div>${emailLine}</div>
      </div>
      <svg viewBox="0 0 1000 56" preserveAspectRatio="none" style="position:absolute;bottom:0;left:0;width:100%;height:54px;display:block;">
        <polygon points="0,34 1000,34 1000,44 634,44 622,56 0,56" fill="#ffa800" />
        <polygon points="590,34 622,0 1000,0 1000,34" fill="#26282a" />
        <polygon points="622,56 634,44 1000,44 1000,56" fill="#26282a" />
      </svg>
    </div>
  `;
};

const renderQuotationHtml = async ({ quotation, settings }) => {
  const [templateHtml, templateCss] = await Promise.all([
    fs.promises.readFile(TEMPLATE_HTML_PATH, 'utf8'),
    fs.promises.readFile(TEMPLATE_CSS_PATH, 'utf8'),
  ]);

  const cfg = settings.quotationConfig || {};
  const currencySymbol = cfg.currencySymbol || '₹';

  const cust = quotation.customerSnapshot || {};
  const { rowsHtml: itemsRowsHtml, hasAnyImage } = await buildItemsRowsHtml(quotation.items);

  const firstItemName = quotation.items?.[0]?.productName || 'Equipment';
  const subjectText = quotation.subject?.trim()
    ? quotation.subject.trim()
    : `Quotation of ${firstItemName}`;

  const revisionLine =
    quotation.revisionNumber > 0
      ? `<div class="ref-row"><strong>Revision:</strong> R${quotation.revisionNumber}</div>`
      : '';

  const addressLines = (cust.address || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => `<div class="customer-line">${escapeHtml(part)}</div>`)
    .join('');

  const itemsTotalBase = Number(quotation.taxableAmount ?? quotation.subtotal ?? 0);

  const chargesTotal = Number(quotation.totalAdditionalCharges ?? quotation.chargesSubtotal ?? 0);
  const gstTotal = Number(quotation.totalGst ?? quotation.totalTax ?? 0);

  const hasExtras =
    Number(quotation.overallDiscountAmount || 0) > 0 ||
    chargesTotal > 0 ||
    gstTotal > 0;

  let taxAndChargesBlock = '';
  if (hasExtras) {
    const extraRows = [];
    if (quotation.overallDiscountAmount > 0) {
      extraRows.push(
        `<div class="tax-summary-row"><span>Overall Discount</span><span>- ${formatCurrency(quotation.overallDiscountAmount, currencySymbol)}</span></div>`
      );
    }
    if (chargesTotal > 0) {
      extraRows.push(
        `<div class="tax-summary-row"><span>Additional Charges</span><span>${formatCurrency(chargesTotal, currencySymbol)}</span></div>`
      );
    }
    if (quotation.taxType === TAX_TYPES.IGST && quotation.igstAmount > 0) {
      extraRows.push(
        `<div class="tax-summary-row"><span>IGST</span><span>${formatCurrency(quotation.igstAmount, currencySymbol)}</span></div>`
      );
    } else if (quotation.cgstAmount > 0 || quotation.sgstAmount > 0) {
      extraRows.push(
        `<div class="tax-summary-row"><span>CGST</span><span>${formatCurrency(quotation.cgstAmount, currencySymbol)}</span></div>`
      );
      extraRows.push(
        `<div class="tax-summary-row"><span>SGST</span><span>${formatCurrency(quotation.sgstAmount, currencySymbol)}</span></div>`
      );
    }
    extraRows.push(
      `<div class="tax-summary-row tax-summary-grand"><span>Grand Total (Incl. Taxes)</span><span>${formatCurrency(quotation.grandTotal, currencySymbol)}</span></div>`
    );
    taxAndChargesBlock = `<div class="tax-summary-box">${extraRows.join('')}</div>`;
  }

  const termLines = [];
  if (quotation.paymentTerms) {
    termLines.push(`Payment: ${quotation.paymentTerms}`);
  }
  if (quotation.deliveryTerms) {
    termLines.push(`Delivery time: ${quotation.deliveryTerms}`);
  }
  if (quotation.termsAndConditions) {
    quotation.termsAndConditions
      .split(/\r?\n/)
      .map((line) => line.replace(/^\d+[.)]\s*/, '').trim())
      .filter(Boolean)
      .forEach((line) => termLines.push(line));
  }

  const formatTermLine = (line) => {
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0 && colonIdx <= 28) {
      const label = line.slice(0, colonIdx + 1);
      const rest = line.slice(colonIdx + 1);
      return `<strong>${escapeHtml(label)}</strong>${escapeHtml(rest)}`;
    }
    return escapeHtml(line);
  };

  const termsSection = termLines.length
    ? `
      <section class="terms-section">
        <div class="terms-heading">Terms &amp; Conditions</div>
        <ol class="terms-list">
          ${termLines.map((line) => `<li>${formatTermLine(line)}</li>`).join('')}
        </ol>
      </section>
    `
    : '';

  const signatoryName =
    settings.contactPerson || quotation.assignedTo?.name || settings.companyName || '';

  const replacements = {
    '{{PDF_STYLES}}': templateCss,
    '{{IMAGE_HEADER_CELL}}': hasAnyImage ? '<th style="width: 112px">Image</th>' : '',
    '{{IMAGE_TOTAL_CELL}}': hasAnyImage ? '<td></td>' : '',
    '{{QUOTATION_NUMBER}}': escapeHtml(quotation.quotationNumber),
    '{{CUSTOMER_COMPANY}}': escapeHtml(cust.companyName),
    '{{CUSTOMER_ADDRESS_BLOCK}}': addressLines,
    '{{CUSTOMER_PHONE_LINE}}': cust.mobile
      ? `<div class="customer-line">Mo. No. ${escapeHtml(cust.mobile)}</div>`
      : '',
    '{{CUSTOMER_GSTIN_LINE}}': cust.gstin
      ? `<div class="customer-line">GSTIN: ${escapeHtml(cust.gstin)}</div>`
      : '',
    '{{QUOTATION_DATE}}': formatDate(quotation.quotationDate),
    '{{REVISION_LINE}}': revisionLine,
    '{{QUOTATION_SUBJECT}}': escapeHtml(subjectText),
    '{{CUSTOMER_CONTACT}}': escapeHtml(cust.contactPersonName || 'Sir'),
    '{{ITEMS_ROWS}}': itemsRowsHtml,
    '{{ITEMS_TOTAL_DISPLAY}}': formatNumberIn(itemsTotalBase),
    '{{TAX_AND_CHARGES_BLOCK}}': taxAndChargesBlock,
    '{{TERMS_SECTION}}': termsSection,
    '{{SIGNATORY_NAME}}': escapeHtml(signatoryName),
  };

  let html = templateHtml;
  for (const [token, value] of Object.entries(replacements)) {
    html = html.split(token).join(value);
  }
  return html;
};

const getBrowserInstance = async () => {
  if (browserInstance && browserInstance.connected) {
    return browserInstance;
  }

  if (!browserLaunchPromise) {
    browserLaunchPromise = puppeteer
      .launch({
        headless: true,
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
      })
      .then((browser) => {
        browserInstance = browser;
        browserInstance.on('disconnected', () => {
          browserInstance = null;
        });
        return browser;
      })
      .finally(() => {
        browserLaunchPromise = null;
      });
  }

  return browserLaunchPromise;
};

/**
 * Closes any cached Puppeteer browser instance cleanly during server shutdown or tests.
 */
const closePdfBrowser = async () => {
  if (browserLaunchPromise) {
    await browserLaunchPromise.catch(() => {});
  }
  if (browserInstance) {
    await browserInstance.close().catch((err) => {
      logger.warn('Failed to close Puppeteer browser cleanly', { error: err.message });
    });
    browserInstance = null;
  }
};

/**
 * Generates an A4 PDF Buffer for a quotation and logs the PDF download event.
 */
const generateQuotationPdf = async ({ quotationId, user, reqMeta }) => {
  const quotation = await Quotation.findById(quotationId)
    .populate('assignedTo', 'name email phone')
    .lean();

  assertRecordAccess(user, 'quotations', quotation, ['assignedTo', 'createdBy']);

  const versionTs = new Date(quotation.updatedAt || quotation.createdAt || Date.now()).getTime();
  const cacheKey = `pdf:v9:${quotation._id}:${versionTs}`;

  const pdfBuffer = await cacheService.getOrSet(cacheKey, PDF_CACHE_TTL_MS, async () => {
    const settings = await getCompanySettings();
    const logoDataUri = await loadLocalUploadAsDataUri(settings.logoUrl);
    const html = await renderQuotationHtml({ quotation, settings });
    const headerTemplate = buildLetterheadHeader({ settings, logoDataUri });
    const footerTemplate = buildLetterheadFooter({ settings });

    await acquirePdfSlot();
    try {
      const browser = await getBrowserInstance();
      const page = await browser.newPage();

      try {
        await page.setContent(html, { waitUntil: 'load' });
        const rawPdf = await page.pdf({
          format: 'A4',
          printBackground: true,
          displayHeaderFooter: true,
          headerTemplate,
          footerTemplate,
          margin: {
            top: '34mm',
            right: '13mm',
            bottom: '23mm',
            left: '13mm',
          },
        });
        return Buffer.from(rawPdf);
      } finally {
        await page.close().catch(() => {});
      }
    } finally {
      releasePdfSlot();
    }
  });

  await recordActivity({
    actor: user,
    module: ACTIVITY_MODULES.QUOTATION,
    action: ACTIVITY_ACTIONS.PDF_DOWNLOAD,
    entityId: quotation._id,
    entityRef: quotation.quotationNumber,
    description: `Generated PDF for quotation ${quotation.quotationNumber}`,
    reqMeta,
  });

  const safeFilename = `${quotation.quotationNumber.replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`;

  return {
    buffer: pdfBuffer,
    filename: safeFilename,
    quotationNumber: quotation.quotationNumber,
  };
};

module.exports = {
  renderQuotationHtml,
  generateQuotationPdf,
  closePdfBrowser,
  acquirePdfSlot,
  releasePdfSlot,
  getPdfRenderStats,
};

