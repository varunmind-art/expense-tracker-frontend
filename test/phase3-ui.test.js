import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ASSET_TYPE_META,
  formatCompactInr,
  renderMarkdownBoldSegments,
} from '../src/utils/phase3.js';

test('formatCompactInr formats crore, lakh, and smaller rupee values in Indian units', () => {
  assert.equal(formatCompactInr(12500000), '₹1.25Cr');
  assert.equal(formatCompactInr(450000), '₹4.50L');
  assert.equal(formatCompactInr(45000), '₹45,000');
  assert.equal(formatCompactInr(-250000), '-₹2.50L');
  assert.equal(formatCompactInr(null), '₹0');
});

test('renderMarkdownBoldSegments splits bold tokens cleanly', () => {
  const segs = renderMarkdownBoldSegments('You spent **₹3,000** in **Q3** vs **₹1,500**.');
  assert.deepEqual(segs, [
    { text: 'You spent ', bold: false },
    { text: '₹3,000', bold: true },
    { text: ' in ', bold: false },
    { text: 'Q3', bold: true },
    { text: ' vs ', bold: false },
    { text: '₹1,500', bold: true },
    { text: '.', bold: false },
  ]);
  assert.deepEqual(renderMarkdownBoldSegments(''), []);
});

test('ASSET_TYPE_META includes Mutual Funds, EPF, FD, Bank & Cash', () => {
  assert.equal(ASSET_TYPE_META.MUTUAL_FUND.label, 'Mutual Funds');
  assert.equal(ASSET_TYPE_META.EPF.label, 'EPF / VPF');
  assert.equal(ASSET_TYPE_META.FD.label, 'Fixed Deposits');
  assert.equal(ASSET_TYPE_META.BANK_BALANCE.label, 'Bank & Cash');
});
