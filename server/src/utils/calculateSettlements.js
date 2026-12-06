/**
 * Calculate the minimum set of transfers needed to settle a group's expenses.
 * Pure by design: it has no database, HTTP, or environment dependencies.
 */
export function calculateSettlements(members, expenses) {
  const names = members.map((member) => typeof member === 'string' ? member : member.name);
  const paidCents = new Map(names.map((name) => [name, 0]));

  for (const expense of expenses) {
    const amount = Number(expense.amount);
    if (!Number.isFinite(amount) || amount <= 0 || !paidCents.has(expense.paidBy)) continue;
    paidCents.set(expense.paidBy, paidCents.get(expense.paidBy) + Math.round(amount * 100));
  }

  const totalCents = [...paidCents.values()].reduce((sum, amount) => sum + amount, 0);
  const shareCents = names.length ? Math.floor(totalCents / names.length) : 0;
  let extraShareCents = names.length ? totalCents % names.length : 0;
  const balances = names.map((name) => {
    const share = shareCents + (extraShareCents-- > 0 ? 1 : 0);
    return { name, paid: paidCents.get(name), share, balance: paidCents.get(name) - share };
  });
  const debtors = balances.filter((row) => row.balance < 0).map((row) => ({ name: row.name, cents: -row.balance })).sort((a, b) => b.cents - a.cents);
  const creditors = balances.filter((row) => row.balance > 0).map((row) => ({ name: row.name, cents: row.balance })).sort((a, b) => b.cents - a.cents);
  const payments = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const cents = Math.min(debtors[debtorIndex].cents, creditors[creditorIndex].cents);
    if (cents >= 1) payments.push({ from: debtors[debtorIndex].name, to: creditors[creditorIndex].name, amount: cents / 100 });
    debtors[debtorIndex].cents -= cents;
    creditors[creditorIndex].cents -= cents;
    if (debtors[debtorIndex].cents === 0) debtorIndex += 1;
    if (creditors[creditorIndex].cents === 0) creditorIndex += 1;
  }

  return {
    total: totalCents / 100,
    share: names.length ? Math.round((totalCents / names.length)) / 100 : 0,
    balances: balances.map((row) => ({
      name: row.name,
      paid: row.paid / 100,
      share: row.share / 100,
      balance: row.balance / 100,
    })),
    payments,
  };
}
