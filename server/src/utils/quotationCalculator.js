const { DISCOUNT_TYPES, TAX_TYPES } = require('../config/constants');
const { convertNumberToWords } = require('./numberToWords');

const round2 = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

const computeDiscountAmount = (baseAmount, discountType, discountValue) => {
  const safeBase = Math.max(0, Number(baseAmount) || 0);
  const safeVal = Math.max(0, Number(discountValue) || 0);

  if (discountType === DISCOUNT_TYPES.PERCENT) {
    const cappedPct = Math.min(safeVal, 100);
    return round2((safeBase * cappedPct) / 100);
  }
  if (discountType === DISCOUNT_TYPES.FLAT) {
    return round2(Math.min(safeVal, safeBase));
  }
  return 0;
};

/**
 * Authoritatively calculates quotation line items, discounts, GST breakup, additional charges, and grand total.
 */
const calculateQuotationTotals = ({
  items = [],
  overallDiscountType = DISCOUNT_TYPES.NONE,
  overallDiscountValue = 0,
  additionalCharges = [],
  taxType = TAX_TYPES.CGST_SGST,
  roundToNearestRupee = false,
}) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('At least one quotation line item is required for calculation');
  }

  const normalizedItems = items.map((item) => {
    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unitPrice);
    const gstRate = Number(item.gstRate ?? 18);
    const discountType = item.discountType || DISCOUNT_TYPES.NONE;
    const discountValue = Number(item.discountValue || 0);

    const grossAmount = round2(quantity * unitPrice);
    const discountAmount = computeDiscountAmount(grossAmount, discountType, discountValue);
    const itemNetAmount = round2(grossAmount - discountAmount);

    return {
      ...item,
      quantity,
      unitPrice,
      discountType,
      discountValue,
      discountAmount,
      taxableAmount: itemNetAmount,
      gstRate,
      gstAmount: 0,
      lineTotal: 0,
    };
  });

  const subtotal = round2(normalizedItems.reduce((sum, item) => sum + item.taxableAmount, 0));

  const overallDiscountAmount = computeDiscountAmount(
    subtotal,
    overallDiscountType,
    overallDiscountValue
  );

  const afterOverallSubtotal = round2(subtotal - overallDiscountAmount);
  const overallFactor = subtotal > 0 ? afterOverallSubtotal / subtotal : 1;

  let itemsGstSum = 0;
  const calculatedItems = normalizedItems.map((item) => {
    const effectiveTaxable = round2(item.taxableAmount * overallFactor);
    const gstAmount = round2((effectiveTaxable * item.gstRate) / 100);
    const lineTotal = round2(item.taxableAmount + gstAmount);
    itemsGstSum += gstAmount;

    return {
      ...item,
      gstAmount,
      lineTotal,
    };
  });

  itemsGstSum = round2(itemsGstSum);

  let totalAdditionalCharges = 0;
  let additionalChargesGst = 0;

  const calculatedAdditionalCharges = (additionalCharges || []).map((charge) => {
    const amount = round2(Math.max(0, Number(charge.amount) || 0));
    const gstRate = Math.max(0, Math.min(100, Number(charge.gstRate) || 0));
    const gstAmount = round2((amount * gstRate) / 100);

    totalAdditionalCharges += amount;
    additionalChargesGst += gstAmount;

    return {
      label: String(charge.label || '').trim(),
      amount,
      gstRate,
      gstAmount,
    };
  });

  totalAdditionalCharges = round2(totalAdditionalCharges);
  additionalChargesGst = round2(additionalChargesGst);

  const taxableAmount = round2(afterOverallSubtotal + totalAdditionalCharges);
  const totalGst = round2(itemsGstSum + additionalChargesGst);

  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  if (taxType === TAX_TYPES.IGST) {
    igstAmount = totalGst;
  } else {
    cgstAmount = round2(totalGst / 2);
    sgstAmount = round2(totalGst - cgstAmount);
  }

  const exactGrandTotal = round2(taxableAmount + totalGst);
  const roundOff = roundToNearestRupee
    ? round2(Math.round(exactGrandTotal) - exactGrandTotal)
    : 0;
  const grandTotal = round2(exactGrandTotal + roundOff);
  const amountInWords = convertNumberToWords(grandTotal);

  return {
    items: calculatedItems,
    additionalCharges: calculatedAdditionalCharges,
    taxType,
    subtotal,
    overallDiscountType,
    overallDiscountValue: overallDiscountType === DISCOUNT_TYPES.NONE ? 0 : round2(overallDiscountValue),
    overallDiscountAmount,
    totalAdditionalCharges,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalGst,
    roundOff,
    grandTotal,
    amountInWords,
  };
};

module.exports = {
  round2,
  computeDiscountAmount,
  calculateQuotationTotals,
};

