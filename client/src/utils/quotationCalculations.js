const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const computeDiscountAmount = (base, type, value) => {
  const numVal = Math.max(0, Number(value) || 0);
  if (type === 'PERCENT') {
    return round2(Math.min(base, (base * Math.min(100, numVal)) / 100));
  }
  if (type === 'FLAT') {
    return round2(Math.min(base, numVal));
  }
  return 0;
};

export function calculateQuotationPreview({
  items = [],
  overallDiscountType = 'NONE',
  overallDiscountValue = 0,
  additionalCharges = [],
  taxType = 'CGST_SGST',
  roundToNearestRupee = false,
}) {
  const computedItems = items.map((item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const rate = Math.max(0, Number(item.unitPrice) || 0);
    const gross = round2(qty * rate);
    const itemDiscount = computeDiscountAmount(gross, item.discountType, item.discountValue);
    const netAfterItemDiscount = round2(Math.max(0, gross - itemDiscount));
    const gstRate = Math.max(0, Number(item.gstRate) || 0);
    return {
      gross,
      itemDiscount,
      netAfterItemDiscount,
      gstRate,
    };
  });

  const itemsSubtotal = round2(
    computedItems.reduce((sum, it) => sum + it.netAfterItemDiscount, 0)
  );

  const overallDiscountAmount = computeDiscountAmount(
    itemsSubtotal,
    overallDiscountType,
    overallDiscountValue
  );

  const taxableItemsTotal = round2(Math.max(0, itemsSubtotal - overallDiscountAmount));

  let totalTax = 0;
  computedItems.forEach((it) => {
    const share = itemsSubtotal > 0 ? it.netAfterItemDiscount / itemsSubtotal : 0;
    const itemTaxable = round2(it.netAfterItemDiscount - overallDiscountAmount * share);
    totalTax += round2((itemTaxable * it.gstRate) / 100);
  });

  let chargesSubtotal = 0;
  let chargesTax = 0;
  additionalCharges.forEach((ch) => {
    const amt = Math.max(0, Number(ch.amount) || 0);
    const rate = Math.max(0, Number(ch.gstRate) || 0);
    chargesSubtotal += amt;
    chargesTax += round2((amt * rate) / 100);
  });

  chargesSubtotal = round2(chargesSubtotal);
  totalTax = round2(totalTax + chargesTax);

  const cgstAmount = taxType === 'CGST_SGST' ? round2(totalTax / 2) : 0;
  const sgstAmount = taxType === 'CGST_SGST' ? round2(totalTax - cgstAmount) : 0;
  const igstAmount = taxType === 'IGST' ? totalTax : 0;

  const rawGrandTotal = round2(taxableItemsTotal + chargesSubtotal + totalTax);
  const grandTotal = roundToNearestRupee ? Math.round(rawGrandTotal) : rawGrandTotal;
  const roundOff = round2(grandTotal - rawGrandTotal);

  return {
    itemsSubtotal,
    overallDiscountAmount,
    chargesSubtotal,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalTax,
    roundOff,
    grandTotal,
  };
}
