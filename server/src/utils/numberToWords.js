const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seven' + 'ty',
  'Eighty',
  'Ninety',
];

const twoDigitsToWords = (num) => {
  if (num === 0) return '';
  if (num < 20) return ONES[num];
  const ten = Math.floor(num / 10);
  const one = num % 10;
  return one > 0 ? `${TENS[ten]} ${ONES[one]}` : TENS[ten];
};

const threeDigitsToWords = (num) => {
  const hundred = Math.floor(num / 100);
  const remainder = num % 100;
  const parts = [];
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (remainder > 0) parts.push(twoDigitsToWords(remainder));
  return parts.join(' ');
};

const integerToIndianWords = (integerAmount) => {
  if (integerAmount === 0) return 'Zero';

  const parts = [];
  let remaining = integerAmount;

  const crore = Math.floor(remaining / 10000000);
  remaining %= 10000000;
  if (crore > 0) {
    parts.push(`${integerToIndianWords(crore)} Crore`);
  }

  const lakh = Math.floor(remaining / 100000);
  remaining %= 100000;
  if (lakh > 0) {
    parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  }

  const thousand = Math.floor(remaining / 1000);
  remaining %= 1000;
  if (thousand > 0) {
    parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  }

  if (remaining > 0) {
    parts.push(threeDigitsToWords(remaining));
  }

  return parts.join(' ').trim();
};

/**
 * Converts a numeric currency amount into Indian numbering words (e.g., Rupees ... Only).
 */
const convertNumberToWords = (amount, currencyLabel = 'Rupees', subUnitLabel = 'Paise') => {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return `${currencyLabel} Zero Only`;
  }

  const rounded = Math.round(numeric * 100) / 100;
  const wholePart = Math.floor(rounded);
  const paisePart = Math.round((rounded - wholePart) * 100);

  const wholeWords = integerToIndianWords(wholePart);
  if (paisePart > 0) {
    const paiseWords = twoDigitsToWords(paisePart);
    return `${currencyLabel} ${wholeWords} and ${paiseWords} ${subUnitLabel} Only`;
  }

  return `${currencyLabel} ${wholeWords} Only`;
};

module.exports = {
  convertNumberToWords,
};

