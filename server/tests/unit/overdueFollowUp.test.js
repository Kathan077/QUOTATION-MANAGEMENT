const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  startOfDay,
  endOfDay,
  addDays,
  getFinancialYear,
} = require('../../src/utils/dateHelper');

describe('Unit: Date Boundaries, Financial Year & Overdue Reference Logic', () => {
  it('computes startOfDay, endOfDay, and addDays cleanly without mutating inputs', () => {
    const base = new Date('2026-12-01T14:30:00.000Z');
    const dayStart = startOfDay(base);
    const dayEnd = endOfDay(base);
    const yesterday = addDays(dayStart, -1);

    assert.equal(base.toISOString(), '2026-12-01T14:30:00.000Z');
    assert.equal(dayStart.getHours(), 0);
    assert.equal(dayStart.getMinutes(), 0);
    assert.equal(dayEnd.getHours(), 23);
    assert.equal(dayEnd.getMinutes(), 59);
    assert.ok(yesterday < dayStart);
  });

  it('calculates Indian financial year across March-April boundary accurately', () => {
    assert.equal(getFinancialYear(new Date(2026, 2, 31)), '2025-26'); // March 31, 2026
    assert.equal(getFinancialYear(new Date(2026, 3, 1)), '2026-27'); // April 1, 2026
  });
});

