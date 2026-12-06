import test from 'node:test';
import assert from 'node:assert/strict';
import { parseQuickAdd, filterCommands } from '../src/utils/quickAddParser.js';

test('parseQuickAdd parses expense with known merchant and note', () => {
  assert.deepEqual(parseQuickAdd('350 coffee swiggy'), {
    amount: '350',
    type: 'EXPENSE',
    merchant: 'Swiggy',
    note: 'coffee',
  });
});

test('parseQuickAdd parses currency symbols, Indian commas, decimals, and @merchant tag', () => {
  assert.deepEqual(parseQuickAdd('₹1,250.50 fresh milk @blinkit'), {
    amount: '1250.5',
    type: 'EXPENSE',
    merchant: 'Blinkit',
    note: 'fresh milk',
  });
});

test('parseQuickAdd parses savings prefix into SAVINGS type', () => {
  assert.deepEqual(parseQuickAdd('save 15000 nifty sip'), {
    amount: '15000',
    type: 'SAVINGS',
    merchant: '',
    note: 'nifty sip',
  });
});

test('parseQuickAdd parses "at/from" merchant phrasing and returns null without positive amount', () => {
  assert.deepEqual(parseQuickAdd('480 dinner at Meghana Foods'), {
    amount: '480',
    type: 'EXPENSE',
    merchant: 'Meghana Foods',
    note: 'dinner',
  });

  assert.equal(parseQuickAdd('dashboard'), null);
  assert.equal(parseQuickAdd('0 free sample'), null);
  assert.equal(parseQuickAdd(''), null);
});

test('filterCommands ranks exact/prefix label matches ahead of keyword matches', () => {
  const cmds = [
    { id: '1', label: 'Settings', keywords: 'theme glass', subtitle: 'App settings' },
    { id: '2', label: 'Loans', keywords: 'emi mortgage', subtitle: 'Track loans' },
    { id: '3', label: 'Switch to Glass · Fintech', keywords: 'theme fintech', subtitle: 'Emerald glass' },
  ];

  const byLoans = filterCommands('loan', cmds);
  assert.equal(byLoans.length, 1);
  assert.equal(byLoans[0].id, '2');

  const byGlass = filterCommands('glass', cmds);
  assert.equal(byGlass[0].id, '3');
  assert.equal(byGlass[1].id, '1');
});
