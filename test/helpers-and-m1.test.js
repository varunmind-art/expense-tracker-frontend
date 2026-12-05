import test from 'node:test';
import assert from 'node:assert/strict';
import { formatIndianCurrency } from '../src/utils/helpers.js';

test('formatIndianCurrency formats positive Indian currency values accurately', () => {
  assert.equal(formatIndianCurrency(0), '₹0.00');
  assert.equal(formatIndianCurrency(50), '₹50.00');
  assert.equal(formatIndianCurrency(500), '₹500.00');
  assert.equal(formatIndianCurrency(16739), '₹16,739.00');
  assert.equal(formatIndianCurrency(1106739), '₹11,06,739.00');
  assert.equal(formatIndianCurrency(12345678.9), '₹1,23,45,678.90');
  assert.equal(formatIndianCurrency('2500.5'), '₹2,500.50');
});

test('formatIndianCurrency formats negative values cleanly without a stray comma', () => {
  assert.equal(formatIndianCurrency(-5), '-₹5.00');
  assert.equal(formatIndianCurrency(-50), '-₹50.00');
  assert.equal(formatIndianCurrency(-500), '-₹500.00');
  assert.equal(formatIndianCurrency(-1000), '-₹1,000.00');
  assert.equal(formatIndianCurrency(-16739.45), '-₹16,739.45');
  assert.equal(formatIndianCurrency(-1106739), '-₹11,06,739.00');
  assert.equal(formatIndianCurrency(-0), '₹0.00');
});

test('formatIndianCurrency degrades safely for empty, null, undefined, and non-numeric inputs', () => {
  assert.equal(formatIndianCurrency(''), '₹0.00');
  assert.equal(formatIndianCurrency(null), '₹0.00');
  assert.equal(formatIndianCurrency(undefined), '₹0.00');
  assert.equal(formatIndianCurrency(NaN), '₹0.00');
  assert.equal(formatIndianCurrency(Infinity), '₹0.00');
  assert.equal(formatIndianCurrency('abc'), '₹0.00');
});
