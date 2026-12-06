import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateSettlements } from '../src/utils/calculateSettlements.js';

function balancesAfterPayments(result) {
  const balances = new Map(result.balances.map((row) => [row.name, row.balance]));
  for (const payment of result.payments) {
    balances.set(payment.from, balances.get(payment.from) + payment.amount);
    balances.set(payment.to, balances.get(payment.to) - payment.amount);
  }
  return [...balances.values()];
}

test('settles three people with two payments in the expected order', () => {
  const result = calculateSettlements(['Aman', 'Riya', 'Karan'], [
    { paidBy: 'Aman', amount: 900 },
    { paidBy: 'Riya', amount: 300 },
    { paidBy: 'Karan', amount: 0 },
  ]);
  assert.equal(result.total, 1200);
  assert.equal(result.share, 400);
  assert.deepEqual(result.payments, [
    { from: 'Karan', to: 'Aman', amount: 400 },
    { from: 'Riya', to: 'Aman', amount: 100 },
  ]);
  assert.ok(balancesAfterPayments(result).every((balance) => Math.abs(balance) < 0.01));
});

test('four-member example settles with three transfers and clears every balance', () => {
  const result = calculateSettlements(['A', 'B', 'C', 'D'], [
    { paidBy: 'A', amount: 1000 }, { paidBy: 'B', amount: 600 },
  ]);
  assert.equal(result.total, 1600);
  assert.equal(result.share, 400);
  assert.equal(result.payments.length, 3);
  assert.deepEqual(result.payments, [
    { from: 'C', to: 'A', amount: 400 },
    { from: 'D', to: 'A', amount: 200 },
    { from: 'D', to: 'B', amount: 200 },
  ]);
  assert.ok(balancesAfterPayments(result).every((balance) => Math.abs(balance) < 0.01));
});

test('already even members have no payments', () => {
  const result = calculateSettlements(['A', 'B', 'C'], [
    { paidBy: 'A', amount: 200 }, { paidBy: 'B', amount: 200 }, { paidBy: 'C', amount: 200 },
  ]);
  assert.deepEqual(result.payments, []);
  assert.ok(result.balances.every((row) => row.balance === 0));
});

test('an empty expense list returns zero values without crashing', () => {
  const result = calculateSettlements(['A', 'B'], []);
  assert.equal(result.total, 0);
  assert.equal(result.share, 0);
  assert.deepEqual(result.payments, []);
  assert.ok(result.balances.every((row) => row.balance === 0));
});

test('rounds each amount to cents and never creates a payment below one cent', () => {
  const result = calculateSettlements(['A', 'B', 'C'], [
    { paidBy: 'A', amount: 10 / 3 }, { paidBy: 'B', amount: 10 / 3 }, { paidBy: 'C', amount: 10 / 3 },
  ]);
  assert.equal(result.total, 9.99);
  assert.equal(result.payments.length, 0);
  assert.ok(result.payments.every((payment) => payment.amount >= 0.01));
});
