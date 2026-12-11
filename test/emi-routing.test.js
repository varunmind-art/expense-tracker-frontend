import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isLikelyEmiText, suggestLoanForTransaction } from '../src/utils/emiDetection.js';

const readSrc = (rel) =>
  readFileSync(new URL(`../src/${rel}`, import.meta.url), 'utf8');

test('isLikelyEmiText flags bank EMIs and loan repayments without flagging normal spends', () => {
  assert.equal(isLikelyEmiText({ merchant: 'SBI Home Loan', note: 'Monthly EMI' }), true);
  assert.equal(
    isLikelyEmiText({ merchant: 'ICICI', note: 'NACH Auto-debit Home Loan' }),
    true
  );
  assert.equal(isLikelyEmiText({ merchant: 'Bajaj Finserv', note: 'EMI' }), true);

  assert.equal(isLikelyEmiText({ merchant: 'Swiggy', note: 'Dinner' }), false);
  assert.equal(isLikelyEmiText({ merchant: 'Spotify Premium', note: 'Music' }), false);
});

test('suggestLoanForTransaction matches best active loan by EMI amount and lender', () => {
  const loans = [
    { id: 'closed-1', name: 'Old Loan', lender: 'HDFC', emiAmount: 38500, isActive: false },
    {
      id: 'loan-sbi',
      name: 'SBI Home Loan',
      lender: 'State Bank of India',
      emiAmount: 38500,
      paymentAccountId: 'acc-1',
      isActive: true,
    },
    {
      id: 'loan-icici',
      name: 'ICICI Car Loan',
      lender: 'ICICI Bank',
      emiAmount: 14500,
      paymentAccountId: 'acc-2',
      isActive: true,
    },
  ];

  const matched = suggestLoanForTransaction({
    amount: 38500,
    merchant: 'SBI EMI Debit',
    note: 'Home loan NACH',
    accountId: 'acc-1',
    loans,
  });

  assert.ok(matched);
  assert.equal(matched.loanId, 'loan-sbi');
  assert.ok(matched.score >= 90);
});

test('PendingList and ExpenseList wire Loan EMI routing and move-to-loan modal', () => {
  const pendingSrc = readSrc('components/Pending/PendingList.jsx');
  const expenseListSrc = readSrc('components/Expenses/ExpenseList.jsx');
  const expenseFormSrc = readSrc('components/Expenses/ExpenseForm.jsx');

  assert.match(pendingSrc, /item\.emiSuggestion/);
  assert.match(pendingSrc, /target:\s*'LOAN'/);
  assert.match(pendingSrc, /Post to Loans/);

  assert.match(expenseListSrc, /\/move-to-loan/);
  assert.match(expenseListSrc, /Move EMI to Loans/);
  assert.match(expenseListSrc, /To Loan/);

  assert.match(expenseFormSrc, /isLikelyEmiText/);
});
