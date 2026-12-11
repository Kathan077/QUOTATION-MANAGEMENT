const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { renderQuotationHtml } = require('../../src/services/pdf.service');
const { TAX_TYPES } = require('../../src/config/constants');

describe('Unit: Quotation PDF Template & Revision Rendering', () => {
  it('renders revision badge for R1+, escapes unsafe HTML, and switches IGST vs CGST/SGST rows', async () => {
    const settings = {
      companyName: 'MechTech Engineers',
      tagline: 'Industrial Machinery',
      address: { city: 'Ahmedabad', state: 'Gujarat', country: 'India' },
      bankDetails: { bankName: 'HDFC Bank', accountNumber: '123456', ifscCode: 'HDFC0000123' },
      quotationConfig: { currencySymbol: '₹', footerNote: 'Computer generated' },
    };

    const revisedQuotation = {
      quotationNumber: 'MTE/QTN/2026-27/0001-R1',
      revisionNumber: 1,
      quotationDate: new Date('2026-12-01'),
      validityDate: new Date('2026-12-31'),
      status: 'Sent',
      assignedTo: { name: 'Mr. Hashmukh' },
      customerSnapshot: {
        companyName: '<script>alert("xss")</script>Apex Corp',
        contactPersonName: 'Ramesh',
        mobile: '9876543210',
      },
      items: [
        {
          productName: 'CNC Lathe',
          productCode: 'CNC-100',
          quantity: 1,
          unit: 'Nos',
          unitPrice: 100000,
          discountAmount: 0,
          gstRate: 18,
          gstAmount: 18000,
          lineTotal: 118000,
          technicalSpecs: [{ label: 'Power', value: '10', unit: 'HP' }],
        },
      ],
      taxType: TAX_TYPES.IGST,
      subtotal: 100000,
      overallDiscountAmount: 0,
      additionalCharges: [],
      taxableAmount: 100000,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 18000,
      totalGst: 18000,
      roundOff: 0,
      grandTotal: 118000,
      amountInWords: 'Rupees One Lakh Eighteen Thousand Only',
      paymentTerms: '50% Advance',
    };

    const html = await renderQuotationHtml({ quotation: revisedQuotation, settings });

    assert.ok(html.includes('<strong>Revision:</strong> R1'));
    assert.ok(!html.includes('<script>alert("xss")</script>'));
    assert.ok(html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;Apex Corp'));
    assert.ok(html.includes('<span>IGST</span>'));
    assert.ok(!html.includes('<span>CGST</span>'));
    assert.ok(html.includes('Power'));
  });
});

