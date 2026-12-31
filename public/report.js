import { balance, bills, debtSummary, digits, exchange, find, goalStatement, goalSummary, ledger, major, position, projectSummary, totalMoney, today } from './model.js';

export function selectEntries(entries, all = {}) {
  const { start, end, query, kind, wallet, category } = all;
  return entries.filter(t => (!start || t.date >= start) && (!end || t.date <= end) &&
    (!query || t.name.toLowerCase().includes(query.toLowerCase().trim())) &&
    (!kind || t.type === kind) && (!wallet || t.wallet === wallet || t.to === wallet) && (!category || t.category === category));
}

export function report(book, filters, rates) {
  const all = ledger(book);
  const entries = selectEntries(all, filters);
  const asOf = filters.end || today();
  const selectedWallets = filters.wallet ? book.wallets.filter(w => w.id === filters.wallet) : book.wallets;
  const currency = book.settings.currency;
  const byDate = entry => ({ amount: entry.amount, currency: find(book.wallets, entry.wallet).currency, date: entry.date });
  const incomeEntries = entries.filter(e => e.type === 'income' || e.type === 'dividend');
  const expenseEntries = entries.filter(e => e.type === 'expense');
  const income = totalMoney(incomeEntries.map(byDate), currency, rates);
  const expense = totalMoney(expenseEntries.map(byDate), currency, rates);
  const net = { total: income.total == null || expense.total == null ? null : income.total - expense.total, partial: income.partial || expense.partial };
  const categories = book.categories.flatMap(category => {
    const selected = expenseEntries.filter(entry => entry.category === category.id);
    return selected.length ? [{ category, ...totalMoney(selected.map(byDate), currency, rates) }] : [];
  }).sort((a, b) => (b.total || 0) - (a.total || 0));
  const wallets = selectedWallets.filter(w => w.date <= asOf || all.some(entry => entry.date <= asOf && (entry.wallet === w.id || entry.to === w.id))).map(w => ({ ...w, balance: balance(w, all, asOf) }));
  const cash = totalMoney(wallets.map(w => ({ amount: w.balance, currency: w.currency, date: asOf })), currency, rates);
  const valuation = book.assets.map(asset => ({ asset, ...position(asset, book.prices) }));
  return { entries, income, expense, net, categories, wallets, cash, asOf, valuation };
}

// What a shared link shows. Wallet names, notes, receipts, and record ids stay private.
export function sharedGoal(goal, book, rates) {
  const { wallet, rows, in: incoming, out, balance, assets, total, partial, percent, through } = goalStatement(goal, book, ledger(book), rates);
  return {
    name: goal.name, target: goal.target, due: goal.due, closed: Boolean(goal.closed), currency: wallet.currency,
    through, total, percent, partial, in: incoming, out, balance, assets,
    rows: rows.map(({ date, entry, other, ...amounts }) => ({ date, name: entry?.name, type: entry?.type, category: find(book.categories, entry?.category)?.name, ...amounts }))
  };
}

export function goalSheets(goal, book, rates) {
  const statement = goalStatement(goal, book, ledger(book), rates);
  const { currency, name } = statement.wallet;
  const bold = value => ({ value, bold: true });
  const cash = (n, strong) => n == null ? null : { value: major(n, currency), digits: digits(currency), bold: strong };
  const closing = (label, n) => [null, bold(label), null, null, null, null, null, cash(n, true)];
  return {
    'Cash ledger': [
      [bold(goal.name)],
      ['Wallet', name], ['Currency', currency], ['Target', cash(goal.target)], ['Target date', goal.due], ['As of', statement.through], [],
      ['Date', 'Description', 'Type', 'Category', 'From / to wallet', 'Money in', 'Money out', 'Balance'].map(bold),
      ...statement.rows.map(({ date, entry, other, balance, ...row }) => [
        date, entry?.name || 'Opening balance', entry?.type || 'opening balance', find(book.categories, entry?.category)?.name, other?.name, cash(row.in), cash(row.out), cash(balance)
      ]),
      [null, bold('Total'), null, null, null, cash(statement.in, true), cash(statement.out, true)],
      closing('Closing balance', statement.balance),
      ...(statement.assets ? [closing(statement.partial ? 'Assets held (some prices missing)' : 'Assets held', statement.assets), closing('Goal value', statement.total)] : [])
    ]
  };
}

export function exportSheets(book, filters, rates) {
  const data = report(book, filters, rates);
  const all = ledger(book);
  const cur = book.settings.currency;
  const wname = id => find(book.wallets, id)?.name;
  const original = (n, c) => n == null ? null : major(n, c);
  const filterWallet = record => !filters.wallet || record.wallet === filters.wallet;
  const historyFilters = { start: filters.start, end: filters.end, wallet: filters.wallet };
  const asOf = today();
  const billHistory = [
    ...bills(book, data.asOf).filter(b => !b.payment && b.date >= (filters.start || '')),
    ...book.subscriptions.flatMap(subscription => selectEntries(subscription.payments, historyFilters)
      .map(payment => ({ date: payment.due, subscription, payment, status: 'Paid' })))
  ].sort((a, b) => a.date.localeCompare(b.date));
  return {
    Summary: [
      ['Metric', 'Amount', 'Currency', 'Status'],
      ['Report start', filters.start], ['Report end', data.asOf],
      ...[['Income', data.income], ['Expenses', data.expense], ['Net cash flow', data.net], ['Cash balance at period end', data.cash]].map(([name, n]) => [name, original(n.total, cur), cur, n.partial ? 'Partial' : '']),
      [], ['Expense category', 'Amount', 'Currency', 'Status'],
      ...data.categories.map(n => [n.category.name, original(n.total, cur), cur, n.partial ? 'Partial' : ''])
    ],
    Transactions: [
      ['Date', 'Name', 'Type', 'Category', 'Wallet', 'Amount', 'Currency', 'To wallet', 'Received', 'Received currency', 'Display amount', 'Display currency', 'Rate', 'Rate date', 'Notes', 'Date budget'],
      ...data.entries.map(t => {
        const wallet = find(book.wallets, t.wallet);
        const to = find(book.wallets, t.to);
        const fx = exchange(t.amount, wallet.currency, cur, rates, t.date);
        return [t.date, t.name, t.type, find(book.categories, t.category)?.name, wallet.name, major(t.amount, wallet.currency), wallet.currency, to?.name, to ? major(t.received, to.currency) : null, to?.currency, original(fx.value, cur), cur, fx.rate ? Number(fx.rate) : null, fx.date, t.notes, t.budget ? 'Yes' : ''];
      })
    ],
    Wallets: [
      ['As of', 'Wallet', 'Provider', 'Type', 'Opening date', 'Opening balance', 'Balance', 'Currency', 'Archived', 'Display balance', 'Display currency', 'Rate', 'Rate date'],
      ...data.wallets.map(w => {
        const fx = exchange(w.balance, w.currency, cur, rates, data.asOf);
        return [data.asOf, w.name, w.provider, w.kind, w.date, major(w.opening, w.currency), major(w.balance, w.currency), w.currency, w.archived ? 'Yes' : 'No', original(fx.value, cur), cur, fx.rate ? Number(fx.rate) : null, fx.date];
      })
    ],
    'Debts and receivables': [
      ['As of', 'Alias', 'Direction', 'Wallet', 'Original principal', 'Paid principal', 'Remaining', 'Currency', 'Due date'],
      ...book.debts.filter(filterWallet).map(d => { const s = debtSummary(d); return [asOf, d.name, d.kind === 'owed' ? 'I owe' : 'Owed to me', wname(d.wallet), major(d.amount, d.currency), major(s.paid, d.currency), major(s.remaining, d.currency), d.currency, d.due]; }),
      [], ['Payment date', 'Alias', 'Wallet', 'Principal', 'Interest or fees', 'Currency'],
      ...book.debts.flatMap(d => selectEntries(d.payments, historyFilters).map(p => [p.date, d.name, wname(p.wallet), major(p.amount, d.currency), major(p.fee, d.currency), d.currency]))
    ],
    Goals: [
      ['As of', 'Goal', 'Wallet', 'Target', 'Progress value', 'Currency', 'Progress %', 'Due date', 'Status', 'Price as of'],
      ...book.goals.filter(filterWallet).map(g => { const s = goalSummary(g, book, all, rates); return [asOf, g.name, s.wallet.name, major(g.target, s.wallet.currency), original(s.total, s.wallet.currency), s.wallet.currency, s.percent, g.due, g.closed ? 'Closed' : s.partial ? 'Partial' : s.stale ? 'Estimate' : 'Active', s.date]; })
    ],
    Investments: [
      ['As of', 'Asset', 'Code', 'Wallet', 'Units', 'Open cost', 'Value', 'Open P/L', 'Open P/L %', 'Net sale proceeds', 'Realized P/L', 'Realized P/L %', 'Currency', 'Price', 'Price date', 'Price source'],
      ...data.valuation.filter(p => filterWallet(p.asset)).map(p => { const c = p.asset.currency; return [asOf, p.asset.name, p.asset.symbol, wname(p.asset.wallet), Number(p.quantity), major(p.cost, c), original(p.value, c), original(p.profit, c), p.profitPct, major(p.proceeds, c), major(p.realized, c), p.realizedPct, c, p.price ? Number(p.price.price) : null, p.price?.date, p.price?.source]; }),
      [], ['Trade date', 'Asset', 'Code', 'Direction', 'Quantity', 'Unit price', 'Fee', 'Asset currency', 'Settlement wallet', 'Settlement amount', 'Settlement currency', 'Actual exchange rate'],
      ...book.assets.flatMap(a => selectEntries(a.trades, historyFilters).map(t => { const w = find(book.wallets, t.wallet); return [t.date, a.name, a.symbol, t.kind, Number(t.quantity), Number(t.price), major(t.fee, a.currency), a.currency, w.name, major(t.actual, w.currency), w.currency, Number(t.rate)]; })),
      [], ['As of', 'Project', 'Source wallet', 'Capital', 'Principal returned', 'Capital remaining', 'Earnings', 'Manual value', 'Currency', 'Value date', 'Estimated return %', 'Expected return date', 'Closed date', 'Final P/L', 'Final return %'],
      ...book.projects.filter(filterWallet).map(p => { const s = projectSummary(p); return [asOf, p.name, wname(p.wallet), major(s.capital, p.currency), major(s.principal, p.currency), major(s.remaining, p.currency), major(s.earnings, p.currency), original(p.value, p.currency), p.currency, p.valueDate, p.estimate ? Number(p.estimate) : null, p.expected, p.closed, p.closed ? major(s.profit, p.currency) : null, p.closed && s.capital ? s.profit / s.capital * 100 : null]; })
    ],
    Subscriptions: [
      ['As of', 'Subscription', 'First bill', 'Frequency', 'Default wallet', 'Default amount', 'Currency', 'Inactive from'],
      ...book.subscriptions.filter(s => filterWallet(s) && (!filters.category || s.category === filters.category)).map(s => { const w = find(book.wallets, s.wallet); return [asOf, s.name, s.date, s.cadence, w.name, major(s.amount, w.currency), w.currency, s.ended]; }),
      [], ['Due date', 'Subscription', 'Status', 'Paid date', 'Wallet', 'Amount', 'Currency'],
      ...billHistory.filter(b => (!filters.wallet || (b.payment?.wallet || b.subscription.wallet) === filters.wallet) && (!filters.category || (b.payment?.category || b.subscription.category) === filters.category)).map(b => {
        const w = find(book.wallets, b.payment?.wallet || b.subscription.wallet);
        return [b.date, b.subscription.name, b.status, b.payment?.date, w.name, major(b.payment?.amount ?? b.subscription.amount, w.currency), w.currency];
      })
    ]
  };
}
