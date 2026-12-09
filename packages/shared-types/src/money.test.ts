import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatPaise, formatPaiseRange, rupees } from './money';

test('formats whole rupees with Indian grouping', () => {
  assert.equal(formatPaise(125000), '₹1,250');
  assert.equal(formatPaise(12345600), '₹1,23,456');
});

test('keeps paise when present', () => {
  assert.equal(formatPaise(125050), '₹1,250.50');
});

test('rejects non-integer paise', () => {
  assert.throws(() => formatPaise(12.5));
});

test('ranges and rupee helper', () => {
  assert.equal(formatPaiseRange(rupees(299), rupees(599)), '₹299 – ₹599');
  assert.equal(formatPaiseRange(rupees(299), rupees(299)), '₹299');
});
