import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PAYMENT_MODES,
  PAYMENT_MODE_COLORS,
  PAYMENT_MODE_ICONS,
  buildPaymentModeMap,
  formatPaymentModeCode,
  resolveModeDisplay,
} from '../src/utils/paymentModes.js';
import { computePaymentBreakdown } from '../src/utils/paymentBreakdown.js';

test('default payment modes, icons, and color swatches are well-formed', () => {
  assert.equal(DEFAULT_PAYMENT_MODES.length, 7);
  assert.ok(PAYMENT_MODE_ICONS.length >= 12);
  assert.ok(PAYMENT_MODE_COLORS.length >= 8);
  for (const swatch of PAYMENT_MODE_COLORS) {
    assert.match(swatch.hex, /^#[0-9a-f]{6}$/i);
    assert.match(swatch.classic, /^#[0-9a-f]{6}$/i);
  }
});

test('formatPaymentModeCode humanizes custom and deleted payment mode codes', () => {
  assert.equal(formatPaymentModeCode('UPI'), 'UPI');
  assert.equal(formatPaymentModeCode('PLUXEE_MEAL_CARD'), 'Pluxee Meal Card');
  assert.equal(formatPaymentModeCode('auto-pay'), 'Auto Pay');
  assert.equal(formatPaymentModeCode(''), 'Unspecified');
  assert.equal(formatPaymentModeCode(null), 'Unspecified');
});

test('resolveModeDisplay applies custom user overrides and degrades cleanly for deleted modes', () => {
  const userModes = [
    ...DEFAULT_PAYMENT_MODES.filter((m) => m.code !== 'UPI'),
    { code: 'UPI', label: 'GPay / UPI', icon: '📱', color: '#34d399', isDigital: true },
    { code: 'PLUXEE_MEAL_CARD', label: 'Pluxee Meal Card', icon: '🍱', color: '#fbbf24', isDigital: true },
  ];
  const map = buildPaymentModeMap(userModes);

  const upi = resolveModeDisplay('UPI', map);
  assert.equal(upi.label, 'GPay / UPI');
  assert.equal(upi.icon, '📱');
  assert.equal(upi.color, '#34d399');

  const pluxee = resolveModeDisplay('pluxee_meal_card', map);
  assert.equal(pluxee.label, 'Pluxee Meal Card');
  assert.equal(pluxee.icon, '🍱');
  assert.equal(pluxee.isDigital, true);

  const deletedCustom = resolveModeDisplay('OLD_SODEXO_CARD', map);
  assert.equal(deletedCustom.label, 'Old Sodexo Card');
  assert.equal(deletedCustom.icon, '🏷️');

  const empty = resolveModeDisplay('', map);
  assert.equal(empty.code, 'UNSPECIFIED');
  assert.equal(empty.label, 'Unspecified');
});

test('computePaymentBreakdown respects custom payment modes and digital/cash classification', () => {
  const customModes = [
    { code: 'UPI', label: 'UPI (BHIM)', icon: '⚡', color: '#38bdf8', isDigital: true },
    { code: 'PLUXEE', label: 'Pluxee Meal', icon: '🍱', color: '#fb923c', isDigital: true },
    { code: 'PETTY_VOUCHER', label: 'Paper Voucher', icon: '🎟️', color: '#fbbf24', isDigital: false },
  ];
  const expenses = [
    { id: '1', amount: 600, paymentChannel: 'PLUXEE' },
    { id: '2', amount: 200, paymentChannel: 'UPI' },
    { id: '3', amount: 200, paymentChannel: 'PETTY_VOUCHER' },
  ];

  const breakdown = computePaymentBreakdown(expenses, [], 'channel', customModes);
  assert.equal(breakdown.totalAmount, 1000);
  assert.equal(breakdown.topMethod.label, 'Pluxee Meal');
  assert.equal(breakdown.topMethod.icon, '🍱');
  assert.equal(breakdown.topMethod.color, '#fb923c');
  assert.equal(breakdown.items.find((i) => i.key === 'UPI').label, 'UPI (BHIM)');
  // 800 digital (PLUXEE + UPI) vs 200 non-digital (PETTY_VOUCHER) => 80%
  assert.equal(Math.round(breakdown.digitalSharePct), 80);
});
