/**
 * Returns the start of the UTC/local day for date-boundary comparisons.
 */
const startOfDay = (dateInput = new Date()) => {
  const date = new Date(dateInput);
  date.setHours(0, 0, 0, 0);
  return date;
};

/**
 * Returns the end of the day (23:59:59.999) for inclusive date filtering.
 */
const endOfDay = (dateInput = new Date()) => {
  const date = new Date(dateInput);
  date.setHours(23, 59, 59, 999);
  return date;
};

/**
 * Adds a specified number of days to a date without mutating the original input.
 */
const addDays = (dateInput, days) => {
  const date = new Date(dateInput);
  date.setDate(date.getDate() + days);
  return date;
};

/**
 * Computes the Indian financial year string (April to March), e.g., "2026-27".
 */
const getFinancialYear = (dateInput = new Date()) => {
  const date = new Date(dateInput);
  const month = date.getMonth(); // 0 = Jan, 3 = Apr
  const year = date.getFullYear();
  const startYear = month >= 3 ? year : year - 1;
  const endYearShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endYearShort}`;
};

module.exports = {
  startOfDay,
  endOfDay,
  addDays,
  getFinancialYear,
};

