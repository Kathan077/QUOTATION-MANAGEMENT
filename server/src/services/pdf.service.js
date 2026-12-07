const fs = require('fs');
const path = require('path');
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

const formatDate = (dateInput) => {
  if (!dateInput) return '-';
  return new Date(dateInput).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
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
  if (!publicUrl || typeof publicUrl !== 'string' || !publicUrl.startsWith('/uploads/')) {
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

const buildItemsRowsHtml = async (items = [], currencySymbol = '₹') => {
  const rows = await Promise.all(
    items.map(async (item, index) => {
      let imageHtml = '';
      if (item.includeImage && item.imageUrl) {
        const dataUri = await loadLocalUploadAsDataUri(item.imageUrl);
        if (dataUri) {
          imageHtml = `<img class="item-photo" src="${dataUri}" alt="${escapeHtml(item.productName)}" />`;
        }
      }

      const codeParts = [];
      if (item.productCode) codeParts.push(`Code: ${escapeHtml(item.productCode)}`);
      if (item.hsnCode) codeParts.push(`HSN: ${escapeHtml(item.hsnCode)}`);
      const codesHtml = codeParts.length
        ? `<div class="item-codes">${codeParts.join(' | ')}</div>`
        : '';

      const descHtml = item.description
        ? `<div class="item-desc">${escapeHtml(item.description)}</div>`
        : '';

      let specsHtml = '';
      if (Array.isArray(item.technicalSpecs) && item.technicalSpecs.length > 0) {
        const specRows = item.technicalSpecs
          .map((spec) => {
            const unitText = spec.unit ? ` ${escapeHtml(spec.unit)}` : '';
            return `<tr><td class="spec-key">${escapeHtml(spec.label)}</td><td class="spec-val">${escapeHtml(spec.value)}${unitText}</td></tr>`;
          })
          .join('');
        specsHtml = `<table class="specs-table"><tbody>${specRows}</tbody></table>`;
      }

      const discountText =
        item.discountAmount > 0 ? formatCurrency(item.discountAmount, currencySymbol) : '-';

      return `
        <tr>
          <td class="center">${index + 1}</td>
          <td>
            <div class="item-main">
              ${imageHtml}
              <div style="flex:1">
                <div class="item-name">${escapeHtml(item.productName)}</div>
                ${codesHtml}
                ${descHtml}
                ${specsHtml}
              </div>
            </div>
          </td>
          <td class="center">${escapeHtml(item.quantity)} ${escapeHtml(item.unit || '')}</td>
          <td class="num">${formatCurrency(item.unitPrice, currencySymbol)}</td>
          <td class="num">${discountText}</td>
          <td class="num">${escapeHtml(item.gstRate)}%<br/><small>${formatCurrency(item.gstAmount, currencySymbol)}</small></td>
          <td class="num"><strong>${formatCurrency(item.lineTotal, currencySymbol)}</strong></td>
        </tr>
      `;
    })
  );

  return rows.join('');
};

const renderQuotationHtml = async ({ quotation, settings }) => {
  const [templateHtml, templateCss] = await Promise.all([
    fs.promises.readFile(TEMPLATE_HTML_PATH, 'utf8'),
    fs.promises.readFile(TEMPLATE_CSS_PATH, 'utf8'),
  ]);

  const cfg = settings.quotationConfig || {};
  const currencySymbol = cfg.currencySymbol || '₹';

  const logoDataUri = await loadLocalUploadAsDataUri(settings.logoUrl);
  const logoBlock = logoDataUri
    ? `<img class="company-logo" src="${logoDataUri}" alt="Company Logo" />`
    : '';

  const addressParts = [
    settings.address?.line1,
    settings.address?.line2,
    settings.address?.city,
    settings.address?.state,
    settings.address?.pincode,
    settings.address?.country,
  ].filter(Boolean);

  const contactParts = [];
  if (settings.phone) contactParts.push(`Ph: ${escapeHtml(settings.phone)}`);
  if (settings.email) contactParts.push(`Email: ${escapeHtml(settings.email)}`);
  if (settings.website) contactParts.push(`Web: ${escapeHtml(settings.website)}`);

  const taxParts = [];
  if (settings.gstin) taxParts.push(`GSTIN: ${escapeHtml(settings.gstin)}`);
  if (settings.pan) taxParts.push(`PAN: ${escapeHtml(settings.pan)}`);

  const cust = quotation.customerSnapshot || {};
  const revisionBadge =
    quotation.revisionNumber > 0
      ? `<span class="revision-pill">Revision R${quotation.revisionNumber}</span>`
      : '';

  const itemsRowsHtml = await buildItemsRowsHtml(quotation.items, currencySymbol);

  const overallDiscountRow =
    quotation.overallDiscountAmount > 0
      ? `<tr><td>Overall Discount</td><td class="val">- ${formatCurrency(quotation.overallDiscountAmount, currencySymbol)}</td></tr>`
      : '';

  const additionalChargesRows = (quotation.additionalCharges || [])
    .map(
      (charge) =>
        `<tr><td>${escapeHtml(charge.label)}</td><td class="val">${formatCurrency(charge.amount, currencySymbol)}</td></tr>`
    )
    .join('');

  const taxBreakupRows =
    quotation.taxType === TAX_TYPES.IGST
      ? `<tr><td>IGST</td><td class="val">${formatCurrency(quotation.igstAmount, currencySymbol)}</td></tr>`
      : `<tr><td>CGST</td><td class="val">${formatCurrency(quotation.cgstAmount, currencySymbol)}</td></tr>
         <tr><td>SGST</td><td class="val">${formatCurrency(quotation.sgstAmount, currencySymbol)}</td></tr>`;

  const roundOffRow =
    quotation.roundOff !== 0
      ? `<tr><td>Round Off</td><td class="val">${formatCurrency(quotation.roundOff, currencySymbol)}</td></tr>`
      : '';

  const bank = settings.bankDetails || {};
  const hasBank = bank.bankName || bank.accountNumber || bank.ifscCode;
  const bankBlock = hasBank
    ? `
      <div class="words-box">
        <div class="words-label">Bank Details</div>
        <div class="customer-line">
          ${bank.bankName ? `Bank: <strong>${escapeHtml(bank.bankName)}</strong>` : ''}
          ${bank.branch ? ` (${escapeHtml(bank.branch)})` : ''}
        </div>
        ${bank.accountName ? `<div class="customer-line">A/c Name: ${escapeHtml(bank.accountName)}</div>` : ''}
        ${bank.accountNumber ? `<div class="customer-line">A/c No: ${escapeHtml(bank.accountNumber)}</div>` : ''}
        ${bank.ifscCode ? `<div class="customer-line">IFSC: ${escapeHtml(bank.ifscCode)}</div>` : ''}
      </div>
    `
    : '';

  const termsBlocks = [];
  if (quotation.paymentTerms) {
    termsBlocks.push(
      `<div class="terms-block"><div class="terms-title">Payment Terms</div><div class="terms-body">${escapeHtml(quotation.paymentTerms)}</div></div>`
    );
  }
  if (quotation.deliveryTerms) {
    termsBlocks.push(
      `<div class="terms-block"><div class="terms-title">Delivery Terms</div><div class="terms-body">${escapeHtml(quotation.deliveryTerms)}</div></div>`
    );
  }
  if (quotation.termsAndConditions) {
    termsBlocks.push(
      `<div class="terms-block"><div class="terms-title">Terms &amp; Conditions</div><div class="terms-body">${escapeHtml(quotation.termsAndConditions)}</div></div>`
    );
  }
  const termsSection = termsBlocks.length
    ? `<section class="terms-grid">${termsBlocks.join('')}</section>`
    : '';

  const replacements = {
    '{{PDF_STYLES}}': templateCss,
    '{{QUOTATION_NUMBER}}': escapeHtml(quotation.quotationNumber),
    '{{COMPANY_LOGO_BLOCK}}': logoBlock,
    '{{COMPANY_NAME}}': escapeHtml(settings.companyName),
    '{{COMPANY_TAGLINE_BLOCK}}': settings.tagline
      ? `<div class="company-tagline">${escapeHtml(settings.tagline)}</div>`
      : '',
    '{{COMPANY_ADDRESS_BLOCK}}': addressParts.length
      ? `<div>${escapeHtml(addressParts.join(', '))}</div>`
      : '',
    '{{COMPANY_CONTACT_BLOCK}}': contactParts.length
      ? `<div>${contactParts.join(' | ')}</div>`
      : '',
    '{{COMPANY_TAX_BLOCK}}': taxParts.length ? `<div>${taxParts.join(' | ')}</div>` : '',
    '{{REVISION_BADGE}}': revisionBadge,
    '{{CUSTOMER_COMPANY}}': escapeHtml(cust.companyName),
    '{{CUSTOMER_CONTACT}}': escapeHtml(cust.contactPersonName),
    '{{CUSTOMER_PHONE_LINE}}': cust.mobile
      ? `<div class="customer-line">Mobile: ${escapeHtml(cust.mobile)}</div>`
      : '',
    '{{CUSTOMER_EMAIL_LINE}}': cust.email
      ? `<div class="customer-line">Email: ${escapeHtml(cust.email)}</div>`
      : '',
    '{{CUSTOMER_ADDRESS_LINE}}': cust.address
      ? `<div class="customer-line">${escapeHtml(cust.address)}</div>`
      : '',
    '{{CUSTOMER_GSTIN_LINE}}': cust.gstin
      ? `<div class="customer-line">GSTIN: ${escapeHtml(cust.gstin)}</div>`
      : '',
    '{{QUOTATION_DATE}}': formatDate(quotation.quotationDate),
    '{{VALIDITY_DATE}}': formatDate(quotation.validityDate),
    '{{ASSIGNED_TO}}': escapeHtml(quotation.assignedTo?.name || '-'),
    '{{QUOTATION_STATUS}}': escapeHtml(quotation.status),
    '{{ITEMS_ROWS}}': itemsRowsHtml,
    '{{AMOUNT_IN_WORDS}}': escapeHtml(quotation.amountInWords),
    '{{BANK_DETAILS_BLOCK}}': bankBlock,
    '{{SUBTOTAL}}': formatCurrency(quotation.subtotal, currencySymbol),
    '{{OVERALL_DISCOUNT_ROW}}': overallDiscountRow,
    '{{ADDITIONAL_CHARGES_ROWS}}': additionalChargesRows,
    '{{TAXABLE_AMOUNT}}': formatCurrency(quotation.taxableAmount, currencySymbol),
    '{{TAX_BREAKUP_ROWS}}': taxBreakupRows,
    '{{ROUND_OFF_ROW}}': roundOffRow,
    '{{GRAND_TOTAL}}': formatCurrency(quotation.grandTotal, currencySymbol),
    '{{TERMS_SECTION}}': termsSection,
    '{{FOOTER_NOTE}}': escapeHtml(cfg.footerNote || 'This is a computer-generated quotation.'),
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
  const cacheKey = `pdf:${quotation._id}:${versionTs}`;

  const pdfBuffer = await cacheService.getOrSet(cacheKey, PDF_CACHE_TTL_MS, async () => {
    const settings = await getCompanySettings();
    const html = await renderQuotationHtml({ quotation, settings });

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
          headerTemplate: '<div></div>',
          footerTemplate:
            '<div style="width:100%;font-size:8px;color:#64748b;text-align:right;padding:0 14mm;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
          margin: {
            top: '14mm',
            right: '12mm',
            bottom: '16mm',
            left: '12mm',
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

