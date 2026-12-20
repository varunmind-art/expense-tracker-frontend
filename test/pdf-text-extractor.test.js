import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { groupPdfItemsIntoLines, isPdfFile } from '../src/utils/pdfTextExtractor.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('groupPdfItemsIntoLines groups PDF text tokens sharing a visual baseline into single rows', () => {
  const items = [
    { str: '10/12/2026', transform: [1, 0, 0, 1, 20, 500] },
    { str: '10/12/2026', transform: [1, 0, 0, 1, 90, 500] },
    { str: 'PART PERIOD INTEREST', transform: [1, 0, 0, 1, 160, 501] },
    { str: '-', transform: [1, 0, 0, 1, 310, 500] },
    { str: '28,498.00', transform: [1, 0, 0, 1, 360, 500] },
    { str: '-', transform: [1, 0, 0, 1, 420, 500] },
    { str: '44,96,448.00', transform: [1, 0, 0, 1, 480, 500] },
    { str: 'DR', transform: [1, 0, 0, 1, 540, 500] },
    { str: '10/11/2026', transform: [1, 0, 0, 1, 20, 480] },
    { str: '20,000.00', transform: [1, 0, 0, 1, 420, 480] },
  ];

  const lines = groupPdfItemsIntoLines(items);
  assert.deepEqual(lines, [
    '10/12/2026 10/12/2026 PART PERIOD INTEREST - 28,498.00 - 44,96,448.00 DR',
    '10/11/2026 20,000.00',
  ]);
});

test('groupPdfItemsIntoLines re-orders out-of-order CAMS table cells by Y descending then X ascending', () => {
  const items = [
    { str: '10293847/89', transform: [1, 0, 0, 1, 20, 600] },
    { str: 'INF179K01UT0', transform: [1, 0, 0, 1, 90, 600] },
    { str: 'Growth', transform: [1, 0, 0, 1, 170, 588] },
    { str: '90,123.73', transform: [1, 0, 0, 1, 480, 600] },
    { str: 'HDFC Flexi Cap -', transform: [1, 0, 0, 1, 170, 600] },
    { str: '412.560', transform: [1, 0, 0, 1, 350, 600] },
  ];

  const lines = groupPdfItemsIntoLines(items);
  assert.deepEqual(lines, [
    '10293847/89 INF179K01UT0 HDFC Flexi Cap - 412.560 90,123.73',
    'Growth',
  ]);
});

test('isPdfFile detects PDF by MIME type or filename extension', () => {
  assert.equal(isPdfFile({ name: 'statement.pdf', type: '' }), true);
  assert.equal(isPdfFile({ name: 'STATEMENT.PDF', type: 'application/octet-stream' }), true);
  assert.equal(isPdfFile({ name: 'file', type: 'application/pdf' }), true);
  assert.equal(isPdfFile({ name: 'statement.csv', type: 'text/csv' }), false);
  assert.equal(isPdfFile(null), false);
});

test('NetWorthPage CAS import unlocks password-protected PDFs locally via pdfTextExtractor', () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, '../src/components/NetWorth/NetWorthPage.jsx'),
    'utf8'
  );
  assert.match(src, /extractPdfText/);
  assert.match(src, /id="cas-pdf-password"/);
  assert.match(src, /PDF_PASSWORD_REQUIRED/);
  assert.match(src, /PDF_PASSWORD_INCORRECT/);
  assert.equal(src.includes('pdfBase64'), false);
});
