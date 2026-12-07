const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { calculateQuotationTotals } = require('../../src/utils/quotationCalculator');
const { convertNumberToWords } = require('../../src/utils/numberToWords');
const { DISCOUNT_TYPES, TAX_TYPES } = require('../../src/config/constants');

describe('Unit: quotationCalculator & numberToWords', () => {
  it('calculates item-level percent discount, CGST/SGST split, and additional charges accurately', () => {
    const result = calculateQuotationTotals({
      items: [
        {
          productName: 'Hydraulic Press',
          quantity: 2,
          unitPrice: 100000,
          discountType: DISCOUNT_TYPES.PERCENT,
          discountValue: 10,
          gstRate: 18,
        },
      ],
      overallDiscountType: DISCOUNT_TYPES.NONE,
      overallDiscountValue: 0,
      additionalCharges: [{ label: 'Freight & Packing', amount: 5000, gstRate: 18 }],
      taxType: TAX_TYPES.CGST_SGST,
    });

    // Gross 200,000 - 10% (20,000) = 180,000 + Freight 5,000 = 185,000 taxable
    assert.equal(result.subtotal, 180000);
    assert.equal(result.totalAdditionalCharges, 5000);
    assert.equal(result.taxableAmount, 185000);
    // GST 18% of 180,000 (32,400) + 18% of 5,000 (900) = 33,300
    assert.equal(result.totalGst, 33300);
    assert.equal(result.cgstAmount, 16650);
    assert.equal(result.sgstAmount, 16650);
    assert.equal(result.igstAmount, 0);
    assert.equal(result.grandTotal, 218300);
    assert.equal(
      result.amountInWords,
      'Rupees Two Lakh Eighteen Thousand Three Hundred Only'
    );
  });

  it('applies overall flat discount proportionally across multi-GST items and switches to IGST', () => {
    const result = calculateQuotationTotals({
      items: [
        {
          productName: 'Machine A',
          quantity: 1,
          unitPrice: 10000,
          discountType: DISCOUNT_TYPES.NONE,
          discountValue: 0,
          gstRate: 18,
        },
        {
          productName: 'Spare B',
          quantity: 1,
          unitPrice: 10000,
          discountType: DISCOUNT_TYPES.NONE,
          discountValue: 0,
          gstRate: 12,
        },
      ],
      overallDiscountType: DISCOUNT_TYPES.FLAT,
      overallDiscountValue: 2000,
      additionalCharges: [],
      taxType: TAX_TYPES.IGST,
    });

    // Subtotal 20,000 - 2,000 flat (10% off each item -> 9,000 each)
    // GST = 18% of 9,000 (1,620) + 12% of 9,000 (1,080) = 2,700
    assert.equal(result.subtotal, 20000);
    assert.equal(result.overallDiscountAmount, 2000);
    assert.equal(result.taxableAmount, 18000);
    assert.equal(result.totalGst, 2700);
    assert.equal(result.igstAmount, 2700);
    assert.equal(result.cgstAmount, 0);
    assert.equal(result.sgstAmount, 0);
    assert.equal(result.grandTotal, 20700);
  });

  it('caps flat discounts at item/subtotal gross and handles rupee round-off and paise words', () => {
    const result = calculateQuotationTotals({
      items: [
        {
          productName: 'Bolt Pack',
          quantity: 1,
          unitPrice: 100.5,
          discountType: DISCOUNT_TYPES.FLAT,
          discountValue: 500, // exceeds gross, capped cleanly to 100.5
          gstRate: 18,
        },
      ],
      taxType: TAX_TYPES.CGST_SGST,
      roundToNearestRupee: true,
    });

    assert.equal(result.subtotal, 0);
    assert.equal(result.grandTotal, 0);
    assert.equal(convertNumberToWords(125.45), 'Rupees One Hundred Twenty Five and Forty Five Paise Only');
    assert.equal(convertNumberToWords(0), 'Rupees Zero Only');
  });
});

