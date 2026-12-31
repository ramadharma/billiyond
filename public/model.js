export const currencies = ['IDR', 'USD', 'SGD', 'EUR', 'GBP', 'AUD', 'JPY', 'MYR', 'HKD', 'CAD', 'CHF', 'CNY', 'KRW', 'THB', 'NZD', 'PHP', 'VND', 'INR', 'TWD', 'SAR', 'AED'];
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' });
export const today = () => dayFormat.format(new Date());
export const dateText = (date, options = { day: 'numeric', month: 'short', year: 'numeric' }) => date ? new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'Asia/Jakarta' }).format(new Date(date.length === 10 ? date + 'T00:00:00+07:00' : date)) : '–';
export const monthName = (month, short = false) => dateText(month + '-01', { month: short ? 'short' : 'long', year: 'numeric' });
export const shiftDay = (day, offset) => {
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
};
export const weekStart = day => shiftDay(day, -((new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7));
export const daysInMonth = month => {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number, 0)).getUTCDate();
};
export const shiftMonth = (month, offset) => {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + offset, 1)).toISOString().slice(0, 7);
};

export function requireRule(condition, message) {
  if (!condition) throw Object.assign(new Error(message), { status: 400 });
}

export function digits(currency) {
  return currency === 'IDR' ? 0 : new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
}

export const major = (amount, currency) => amount / 10 ** digits(currency);
export const inputAmount = (amount, currency) => String(major(amount, currency));
export function money(value, currency = 'IDR', compact = false) {
  if (value == null) return '–';
  const options = { style: 'currency', currency, maximumFractionDigits: digits(currency), minimumFractionDigits: 0 };
  if (compact && Math.abs(major(value, currency)) >= 100_000) Object.assign(options, { notation: 'compact', maximumFractionDigits: 2 });
  return new Intl.NumberFormat(currency === 'IDR' ? 'en-ID' : 'en', options).format(major(value, currency));
}
// The amount without its currency, for tables that name the currency once.
export const plainAmount = (value, currency) =>
  new Intl.NumberFormat(currency === 'IDR' ? 'en-ID' : 'en', { maximumFractionDigits: digits(currency) }).format(major(value, currency));

const scale = 10n ** 16n;
const rounded = (num, den) => {
  const sign = num < 0n ? -1n : 1n;
  return sign * ((num * sign + den / 2n) / den);
};
export function decimal(value) {
  const text = String(value ?? '');
  requireRule(/^-?\d{1,16}(?:\.\d{1,16})?$/.test(text), 'Enter a valid decimal number.');
  const [whole, fraction = ''] = text.replace(/^-/, '').split('.');
  const valueScaled = BigInt(whole) * scale + BigInt(fraction.padEnd(16, '0'));
  return text.startsWith('-') ? -valueScaled : valueScaled;
}
export function decimalText(value) {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const fraction = (absolute % scale).toString().padStart(16, '0').replace(/0+$/, '');
  return (negative ? '-' : '') + String(absolute / scale) + (fraction ? '.' + fraction : '');
}
export function minor(value, currency) {
  const raw = decimal(value);
  const denominator = scale / 10n ** BigInt(digits(currency));
  requireRule(raw % denominator === 0n, `Use up to ${digits(currency)} decimal places for ${currency}.`);
  const amount = Number(raw / denominator);
  requireRule(Number.isSafeInteger(amount), 'This amount is too large.');
  return amount;
}
const mulMinor = (a, b, currency) => {
  const amount = Number(rounded(decimal(a) * decimal(b) * 10n ** BigInt(digits(currency)), scale * scale));
  requireRule(Number.isSafeInteger(amount), 'The resulting amount is too large.');
  return amount;
};
export const divideDecimal = (a, b) => decimalText(rounded(decimal(a) * scale, decimal(b)));
export const convert = (amount, from, to, rate) => Number(rounded(BigInt(amount) * decimal(rate) * 10n ** BigInt(digits(to)), scale * 10n ** BigInt(digits(from))));

const systemCategories = ['fees', 'other-income', 'investment-income'];
const categories = [
  ['salary', 'Salary', 'income', 'green', 'briefcase'],
  ['freelance', 'Freelance', 'income', 'purple', 'briefcase'],
  ['microstock', 'Microstock', 'income', 'cyan', 'cash'],
  ['investment-income', 'Investment Income', 'income', 'teal', 'investments'],
  ['other-income', 'Others Income', 'income', 'slate', 'income'],
  ['food', 'Food & Drink', 'expense', 'orange', 'coffee'],
  ['shopping', 'Shopping', 'expense', 'pink', 'bag'],
  ['transport', 'Transport', 'expense', 'blue', 'card'],
  ['needs', 'Needs', 'expense', 'olive', 'bag'],
  ['bills', 'Bills & Utilities', 'expense', 'amber', 'bolt'],
  ['subscriptions', 'Subscriptions', 'expense', 'indigo', 'subscriptions'],
  ['brain-investment', 'Brain Investment', 'expense', 'plum', 'brain'],
  ['cat-needs', 'Cat Needs', 'expense', 'coral', 'paw'],
  ['alms', 'Alms', 'expense', 'magenta', 'alms'],
  ['fees', 'Fees', 'expense', 'bronze', 'reports'],
  ['other-expense', 'Others Expenses', 'expense', 'taupe', 'expense']
].map(([id, name, type, tone, icon]) => ({ id, name, type, tone, icon }));
export const categoryTones = ['neutral', ...new Set(categories.map(category => category.tone))];
export const emptyBook = () => ({ wallets: [], categories: structuredClone(categories), transactions: [], debts: [], goals: [], assets: [], projects: [], subscriptions: [], budgets: [], spins: [], prices: {}, settings: { currency: 'IDR' } });
export const find = (list, id) => list.find(item => item.id === id);
export const active = list => list.filter(item => !item.archived && !item.closed && !item.ended);
export const sortNew = (a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0);
export const assetKey = asset => [asset.type, asset.symbol, asset.currency].join(':');
export const walletName = w => w ? w.name : '–';
export function position(asset, prices = {}) {
  let quantity = decimal(asset.quantity || '0');
  let cost = asset.cost || 0;
  let proceeds = 0;
  let realized = 0;
  let soldCost = 0;
  const trades = [...asset.trades].sort((a, b) => a.date.localeCompare(b.date));
  for (const trade of trades) {
    requireRule(trade.date >= asset.date, 'Trade date must be on or after the position start.');
    const units = decimal(trade.quantity);
    const gross = mulMinor(trade.quantity, trade.price, asset.currency);
    if (trade.kind === 'buy') {
      quantity += units;
      cost += gross + trade.fee;
      requireRule(Number.isSafeInteger(cost), 'The open cost is too large.');
    } else {
      requireRule(units <= quantity, 'Units sold exceed the position on this date.');
      const basis = Number(rounded(BigInt(cost) * units, quantity));
      const net = gross - trade.fee;
      proceeds += net;
      realized += net - basis;
      soldCost += basis;
      quantity -= units;
      cost -= basis;
    }
  }
  const price = prices[assetKey(asset)];
  const value = !quantity ? 0 : price ? mulMinor(decimalText(quantity), price.price, asset.currency) : null;
  const profit = value == null ? null : value - cost;
  return {
    quantity: decimalText(quantity), cost, value, proceeds, profit, realized, price,
    profitPct: cost > 0 && profit != null ? profit / cost * 100 : null,
    realizedPct: soldCost > 0 ? realized / soldCost * 100 : null
  };
}

export function debtSummary(debt) {
  const paid = debt.amount - debt.remaining + debt.payments.reduce((total, payment) => total + payment.amount, 0);
  return { paid, remaining: debt.amount - paid };
}
export function projectSummary(project) {
  const capital = project.deposits.reduce((sum, entry) => sum + entry.amount, 0);
  const principal = project.payouts.reduce((sum, entry) => sum + entry.principal, 0);
  const earnings = project.payouts.reduce((sum, entry) => sum + entry.earnings, 0);
  return { capital, principal, earnings, remaining: capital - principal, profit: principal + earnings - capital };
}

export function bills(book, through = shiftDay(today(), 7)) {
  return book.subscriptions.flatMap(subscription => {
    const entries = [];
    const firstMonth = subscription.date.slice(0, 7);
    const end = (subscription.ended && subscription.ended < through) ? subscription.ended : through;
    const step = subscription.cadence === 'annual' ? 12 : 1;
    const firstDay = Number(subscription.date.slice(8));
    const payments = new Map(subscription.payments.map(payment => [payment.due, payment]));
    for (let month = firstMonth; month <= end.slice(0, 7); month = shiftMonth(month, step)) {
      const date = month + '-' + String(Math.min(firstDay, daysInMonth(month))).padStart(2, '0');
      if (date > end) break;
      const payment = payments.get(date);
      if (payment) payments.delete(date);
      entries.push({ date, subscription, payment, status: payment ? 'Paid' : date < today() ? 'Overdue' : date === today() ? 'Due' : 'Upcoming' });
    }
    for (const [date, payment] of payments) {
      if (date <= through) entries.push({ date, subscription, payment, status: 'Paid' });
    }
    return entries;
  }).sort((a, b) => a.date.localeCompare(b.date));
}

const defaultBudget = { limit: 350_000, wheel: [50_000, 60_000, 75_000, 90_000, 100_000] };
// A saved budget applies from its week onward, so past weeks keep the limit they had.
export const budgetFor = (book, week) =>
  book.budgets.filter(item => item.id <= week).sort((a, b) => b.id.localeCompare(a.id))[0] || defaultBudget;

// Each day uses its spin or its spending, whichever is larger. All amounts are in IDR.
export function budgetWeek(book, day = today()) {
  const start = weekStart(day);
  const { limit, wheel } = budgetFor(book, start);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = shiftDay(start, index);
    const spin = book.spins.find(item => item.id === date && !item.cancelled)?.amount ?? null;
    const entries = book.transactions.filter(entry => entry.budget && entry.date === date).sort(sortNew);
    const spent = entries.reduce((sum, entry) => sum + entry.amount, 0);
    return { date, spin, spent, entries, used: Math.max(spin || 0, spent) };
  });
  const sum = key => days.reduce((total, item) => total + (item[key] || 0), 0);
  const spent = sum('spent');
  return { start, end: shiftDay(start, 6), limit, wheel, days, spun: sum('spin'), spent, remaining: limit - sum('used'), savings: Math.max(0, limit - spent) };
}
export function budgetDay(book, date = today()) {
  const week = budgetWeek(book, date);
  const day = week.days.find(item => item.date === date);
  const available = Math.max(0, week.remaining + day.used);
  return { ...day, week, available, options: week.wheel.filter(option => option <= available) };
}
export function budgetOverage(book, date) {
  const { spin, spent, week } = budgetDay(book, date);
  if (week.remaining < 0) return { period: 'week', amount: -week.remaining };
  if (spin != null && spent > spin) return { period: 'day', amount: spent - spin };
  return null;
}

export function ledger(book) {
  const special = (group, item, entry, type, amount, wallet = entry.wallet) => ({ ...entry, id: entry.id, group, source: item.id, name: item.name || item.symbol, type, amount, wallet, locked: true });
  const direct = book.transactions.flatMap(entry => [
    entry,
    ...(entry.fee ? [{ ...entry, id: entry.id + '-fee', name: entry.name + ' fee', type: 'expense', amount: entry.fee, category: 'fees', locked: true, group: 'transaction', source: entry.id, receipt: null }] : [])
  ]);
  const debtEntries = book.debts.flatMap(debt => [
    ...(!debt.existing ? [special('debt', debt, debt, debt.kind === 'owed' ? 'debt received' : 'loan given', debt.amount)] : []),
    ...debt.payments.flatMap(payment => [
      special('debt', debt, payment, debt.kind === 'owed' ? 'debt repayment' : 'loan repayment', payment.amount),
      ...(payment.fee ? [{ ...special('debt', debt, { ...payment, id: payment.id + '-fee' }, debt.kind === 'owed' ? 'expense' : 'income', payment.fee), category: debt.kind === 'owed' ? 'fees' : 'other-income' }] : [])
    ])
  ]);
  const assetEntries = book.assets.flatMap(asset => asset.trades.map(trade =>
    special('asset', asset, trade, trade.kind === 'buy' ? 'asset purchase' : 'asset sale', trade.actual)));
  const projectEntries = book.projects.flatMap(project => [
    ...project.deposits.map(entry => special('project', project, entry, 'project contribution', entry.amount)),
    ...project.payouts.map(entry => special('project', project, entry, 'project payout', entry.principal + entry.earnings))
  ]);
  const paidBills = book.subscriptions.flatMap(subscription => subscription.payments.map(payment => ({
    ...special('subscription', subscription, payment, 'expense', payment.amount), category: payment.category || subscription.category, due: payment.due
  })));
  return [...direct, ...debtEntries, ...assetEntries, ...projectEntries, ...paidBills].sort(sortNew);
}
export const incomingTypes = ['income', 'dividend', 'debt received', 'loan repayment', 'asset sale', 'project payout'];
export function balance(wallet, entries, through = today()) {
  let total = wallet.date <= through ? wallet.opening : 0;
  for (const entry of entries) {
    if (entry.date > through) continue;
    if (entry.wallet === wallet.id) {
      total += incomingTypes.includes(entry.type) ? entry.amount : -entry.amount;
    }
    if (entry.type === 'transfer' && entry.to === wallet.id) total += entry.received;
  }
  return total;
}
export function exchange(amount, from, to, rates, date = 'latest') {
  if (from === to || amount === 0) return { value: amount, rate: '1', date: date === 'latest' ? today() : date };
  const record = rates?.[[from, to, date].join(':')];
  return record ? { ...record, value: convert(amount, from, to, record.rate) } : { value: null };
}
export function totalMoney(items, currency, rates) {
  let total = 0;
  let partial = false;
  let known = 0;
  for (const item of items) {
    const result = item.amount == null ? { value: null } : exchange(item.amount, item.currency, currency, rates, item.date);
    if (result.value == null) partial = true;
    else {
      total += result.value;
      known++;
    }
  }
  return { total: partial && !known ? null : total, partial };
}
export function goalSummary(goal, book, entries, rates) {
  const wallet = find(book.wallets, goal.wallet);
  const held = book.assets.filter(asset => asset.wallet === goal.wallet).map(asset => ({ asset, ...position(asset, book.prices) })).filter(pos => pos.quantity !== '0');
  const sum = totalMoney([{ amount: balance(wallet, entries), currency: wallet.currency }, ...held.map(pos => ({ amount: pos.value, currency: pos.asset.currency }))], wallet.currency, rates);
  const dates = held.flatMap(pos => pos.price ? [pos.price.date] : []).sort();
  const stale = held.some(pos => pos.price && pos.price.date.slice(0, 10) < shiftDay(today(), pos.asset.type === 'btc' ? -1 : -7));
  return { wallet, ...sum, percent: Math.floor((sum.total || 0) / goal.target * 100), date: dates[0], stale };
}
// A goal's cash ledger, oldest first: money in, money out, and the balance after each movement.
// Assets in the same wallet are added after the closing balance. A closed goal stops at its closing date.
export function goalStatement(goal, book, entries, rates) {
  const wallet = find(book.wallets, goal.wallet);
  const through = goal.closed || today();
  // A transfer fee also names the receiving wallet, but only the transfer itself moves money there.
  const received = entry => entry.type === 'transfer' && entry.to === wallet.id;
  const moves = entries.filter(entry => entry.wallet === wallet.id || received(entry))
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
    .map(entry => ({
      date: entry.date, entry, other: entry.type === 'transfer' ? find(book.wallets, received(entry) ? entry.wallet : entry.to) : undefined,
      change: received(entry) ? entry.received : incomingTypes.includes(entry.type) ? entry.amount : -entry.amount
    }));
  if (wallet.opening) moves.unshift({ date: wallet.date, change: wallet.opening });
  const total = { in: 0, out: 0 };
  const rows = moves.filter(move => move.date <= through).sort((a, b) => a.date.localeCompare(b.date)).map(({ change, ...move }) => {
    const side = change > 0 ? 'in' : 'out';
    total[side] += Math.abs(change);
    return { ...move, [side]: Math.abs(change), balance: total.in - total.out };
  });
  const balance = total.in - total.out;
  const summary = goalSummary(goal, book, entries, rates);
  return { ...summary, rows, in: total.in, out: total.out, balance, through, assets: goal.closed ? 0 : summary.total - balance };
}

const name = (value, label = 'Name', optional = false) => {
  const cleaned = typeof value === 'string' ? value.trim() : '';
  requireRule((optional || cleaned.length) && cleaned.length <= 80, `${label} must be ${optional ? 'at most' : '1 to'} 80 characters.`);
  return cleaned;
};
const date = (value, optional = false) => {
  if (optional && !value) return '';
  requireRule(typeof value === 'string' && /^20\d\d-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value, 'Choose a valid date.');
  return value;
};
const option = (value, allowed, message = 'Choose a valid option.') => {
  requireRule(allowed.includes(value), message);
  return value;
};
const amount = (value, currency, minimum = 1) => {
  const parsed = minor(value, currency);
  requireRule(parsed >= minimum, minimum === 0 ? 'Amount cannot be negative.' : 'Amount must be greater than zero.');
  return parsed;
};
const positiveDecimal = value => {
  const parsed = decimal(value);
  requireRule(parsed > 0n, 'Enter a number greater than zero.');
  return decimalText(parsed);
};
const idPattern = /^[a-zA-Z0-9-]{1,80}$/;
const idOf = value => {
  requireRule(typeof value === 'string' && idPattern.test(value), 'Invalid record identifier.');
  return value;
};
const walletFor = (book, id, existing) => {
  const w = find(book.wallets, id);
  requireRule(w && (!w.archived || w.id === existing), 'Choose an available wallet.');
  return w;
};
const categoryFor = (book, id, type, existing) => {
  const category = find(book.categories, id);
  requireRule(category && category.type === type && (!category.archived || category.id === existing), 'Choose a category for this transaction type.');
  return id;
};
const recordFor = (list, id) => {
  const record = find(list, idOf(id));
  requireRule(record, 'This record no longer exists.');
  return record;
};
const replace = (list, record) => {
  const index = list.findIndex(item => item.id === record.id);
  if (index === -1) list.push(record);
  else list[index] = record;
};
const remove = (list, id) => list.splice(list.indexOf(recordFor(list, id)), 1);
const rupiah = value => amount(String(value ?? '').trim().replace(/\.(?=\d{3}(?!\d))/g, ''), 'IDR');
const managedLists = {
  wallet: 'wallets', category: 'categories', transaction: 'transactions',
  debt: 'debts', goal: 'goals', asset: 'assets', project: 'projects', subscription: 'subscriptions'
};

export function mutate(book, action, values) {
  const [entity, operation] = action.split('.');
  const list = book[managedLists[entity]];
  if (entity === 'settings') {
    requireRule(operation === 'save', 'Unknown action.');
    book.settings.currency = option(values.currency, currencies);
    return;
  }
  if (entity === 'price') {
    requireRule(operation === 'save', 'Unknown action.');
    const asset = recordFor(book.assets, values.id);
    requireRule(asset.type !== 'btc', 'Bitcoin prices come from CoinGecko.');
    const key = assetKey(asset);
    book.prices[key] = { price: positiveDecimal(values.price), date: date(values.date), currency: asset.currency, source: 'Manual' };
    for (const holding of book.assets) if (assetKey(holding) === key) position(holding, book.prices);
    return;
  }
  if (entity === 'budget') {
    const day = today();
    if (operation === 'save') {
      const limit = rupiah(values.limit);
      const wheel = [...new Set(String(values.wheel ?? '').split(/[\s,;]+/).filter(Boolean).map(rupiah))].sort((a, b) => a - b);
      requireRule(wheel.length >= 2 && wheel.length <= 8, 'Enter 2 to 8 different wheel amounts.');
      requireRule(wheel.at(-1) <= limit, 'Wheel amounts must fit within the weekly budget.');
      replace(book.budgets, { id: weekStart(day), limit, wheel });
      return;
    }
    const spin = find(book.spins, day);
    if (operation === 'spin') {
      if (spin && !spin.cancelled) return;
      const { available, options } = budgetDay(book, day);
      requireRule(available > 0, 'This week’s budget is used up. It resets on Monday.');
      const amount = options.length ? options[Math.floor(Math.random() * options.length)] : available;
      replace(book.spins, { id: day, amount });
      return;
    }
    requireRule(operation === 'unspin', 'Unknown action.');
    requireRule(spin && !spin.cancelled, 'There is no spin to cancel today.');
    replace(book.spins, { ...spin, cancelled: true });
    return;
  }
  requireRule(list, 'Unknown action.');
  const id = idOf(values.id);
  const old = find(list, id);
  const entries = () => ledger(book);

  if (operation === 'delete' || operation === 'archive') {
    requireRule(old, 'This record no longer exists.');
    if (entity === 'wallet') {
      const activeGoal = active(book.goals).some(item => item.wallet === id);
      const activeSubscription = active(book.subscriptions).some(item => item.wallet === id);
      requireRule(!activeGoal && !activeSubscription, 'Move or close linked goals and subscriptions first.');
      if (operation === 'delete') {
        const used = old.currencyLocked || !!old.opening || entries().some(item => item.wallet === id || item.to === id) ||
          book.goals.some(item => item.wallet === id) || book.assets.some(item => item.wallet === id) ||
          book.subscriptions.some(item => item.wallet === id) || book.debts.some(item => item.wallet === id);
        requireRule(!used, 'This wallet has history. Archive it instead.');
      }
    } else if (entity === 'category') {
      requireRule(!systemCategories.includes(id), 'This category is used by automatic entries.');
      if (operation === 'delete') requireRule(!old.used && !entries().some(item => item.category === id) && !book.subscriptions.some(item => item.category === id || item.payments.some(payment => payment.category === id)), 'This category has history. Archive it instead.');
    } else {
      requireRule(operation === 'delete' && ['transaction', 'subscription', 'debt'].includes(entity), 'Unknown action.');
    }
    if (entity === 'subscription') {
      // Paid bills become regular expenses, so balances and reports stay the same.
      for (const payment of old.payments) {
        book.transactions.push({ id: payment.id, type: 'expense', wallet: payment.wallet, name: old.name, date: payment.date, amount: payment.amount, notes: '', category: payment.category || old.category });
      }
    }
    if (entity === 'debt') {
      // Principal and repayments keep their types, so balances and reports stay the same.
      for (const { id, type, wallet, name, date, amount, category } of entries().filter(entry => entry.group === 'debt' && entry.source === old.id)) {
        book.transactions.push({ id, type, wallet, name, date, amount, notes: '', category });
      }
    }
    if (operation === 'archive') old.archived = !old.archived;
    else remove(list, id);
    return;
  }

  if (operation === 'close') {
    requireRule(old && ['goal', 'project', 'subscription'].includes(entity), 'Unknown action.');
    if (entity === 'subscription') old.ended ||= today();
    else old.closed ||= today();
    return;
  }

  if (entity === 'wallet' && operation === 'save') {
    const currency = option(values.currency, currencies);
    requireRule(!old || !old.currencyLocked || old.currency === currency, 'This wallet already has a recorded balance or movement.');
    const opening = amount(values.opening || '0', currency, -Number.MAX_SAFE_INTEGER);
    replace(list, { ...old, id, name: name(values.name), provider: name(values.provider, 'Provider', true), kind: option(values.kind, ['Spending', 'Savings', 'Investment']), currency, opening, date: date(values.date), currencyLocked: old?.currencyLocked || opening !== 0 });
    return;
  }
  if (entity === 'category' && operation === 'save') {
    const type = option(values.type, ['income', 'expense']);
    requireRule(!old || old.type === type || (!systemCategories.includes(id) && !old.used && !entries().some(entry => entry.category === id) && !book.subscriptions.some(subscription => subscription.category === id)), 'Keep the type used by existing records.');
    const tone = option(values.tone || 'neutral', categoryTones);
    const category = { ...old, id, name: name(values.name), type, tone };
    if (old && old.tone !== tone) category.customTone = true;
    replace(list, category);
    return;
  }
  if (entity === 'transaction' && operation === 'save') {
    const type = option(values.type, ['expense', 'income', 'transfer', 'dividend']);
    const w = walletFor(book, values.wallet, old?.wallet);
    const record = { id, type, wallet: w.id, name: name(values.name), date: date(values.date), amount: amount(values.amount, w.currency), notes: typeof values.notes === 'string' ? values.notes.trim().slice(0, 2000) : '', receipt: old?.receipt, createdAt: old?.createdAt || Date.now() };
    if (type === 'transfer') {
      const to = walletFor(book, values.to, old?.to);
      requireRule(to.id !== w.id, 'Choose two different wallets.');
      record.to = to.id;
      record.received = to.currency === w.currency ? record.amount : amount(values.received, to.currency);
      record.fee = amount(values.fee || '0', w.currency, 0);
      to.currencyLocked = true;
    } else if (type === 'dividend') {
      record.category = 'investment-income';
    } else {
      record.category = categoryFor(book, values.category, type, old?.category);
      find(book.categories, record.category).used = true;
      if (type === 'expense' && w.currency === 'IDR' && values.budget === 'on') record.budget = true;
    }
    w.currencyLocked = true;
    replace(list, record);
    return;
  }
  if (entity === 'debt' && operation === 'save') {
    const w = walletFor(book, values.wallet, old?.wallet);
    const principal = amount(values.amount, w.currency);
    const existing = values.existing === 'yes';
    const remaining = existing ? amount(values.remaining, w.currency, 0) : principal;
    const record = { ...old, id, kind: option(values.kind, ['owed', 'lent']), name: name(values.name, 'Alias or initials'), amount: principal, remaining, existing, date: date(values.date), due: date(values.due, true), wallet: w.id, currency: w.currency, payments: old?.payments || [] };
    requireRule(!old?.payments.length || (old.currency === record.currency && old.kind === record.kind), 'This record already has payments in its original currency and direction.');
    requireRule(remaining <= principal && debtSummary(record).remaining >= 0, 'Remaining principal must cover payments and stay within the original amount.');
    requireRule(record.payments.every(payment => payment.date >= record.date), 'The start date must be on or before the recorded payments.');
    w.currencyLocked = true;
    replace(list, record);
    return;
  }
  if (entity === 'debt' && ['pay', 'unpay'].includes(operation)) {
    requireRule(old, 'This debt no longer exists.');
    const paymentId = idOf(values.payment);
    if (operation === 'unpay') {
      remove(old.payments, paymentId);
      return;
    }
    const previous = find(old.payments, paymentId);
    const w = walletFor(book, values.wallet, previous?.wallet);
    requireRule(w.currency === old.currency, 'Choose a wallet in the original currency.');
    const payment = { id: paymentId, wallet: w.id, date: date(values.date), amount: amount(values.amount, old.currency), fee: amount(values.fee || '0', old.currency, 0) };
    requireRule(payment.date >= old.date, 'Payment date must be on or after the start date.');
    replace(old.payments, payment);
    requireRule(debtSummary(old).remaining >= 0, 'Payment exceeds the remaining principal.');
    w.currencyLocked = true;
    return;
  }
  if (entity === 'goal' && ['share', 'unshare'].includes(operation)) {
    requireRule(old, 'This goal no longer exists.');
    // Each new link is random, so a link that was turned off never works again.
    if (operation === 'share') old.share ||= Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
    else delete old.share;
    return;
  }
  if (entity === 'goal' && operation === 'save') {
    requireRule(!old?.closed, 'This goal is closed.');
    const w = walletFor(book, values.wallet, old?.wallet);
    requireRule(!book.goals.some(item => item.id !== id && item.wallet === w.id && !item.closed), 'This wallet already has an active goal.');
    w.currencyLocked = true;
    replace(list, { id, name: name(values.name), target: amount(values.target, w.currency), wallet: w.id, due: date(values.due, true), share: old?.share });
    return;
  }
  if (entity === 'asset' && operation === 'save') {
    requireRule(!old, 'This position already exists.');
    const w = walletFor(book, values.wallet);
    requireRule(w.kind === 'Investment', 'Choose an investment wallet.');
    const type = option(values.type, ['stock', 'btc', 'fund']);
    const currency = option(values.currency, currencies);
    const symbol = type === 'btc' ? 'BTC' : name(values.symbol, 'Asset code').toUpperCase();
    const quantity = values.quantity ? decimalText(decimal(values.quantity)) : '0';
    const cost = amount(values.cost || '0', currency, 0);
    requireRule(decimal(quantity) >= 0n && (quantity !== '0' || cost === 0), 'Enter valid opening units and cost.');
    w.currencyLocked = true;
    list.push({ id, type, currency, symbol, name: name(values.name, 'Asset name'), date: date(values.date), wallet: w.id, quantity, cost, trades: [] });
    return;
  }
  if (entity === 'asset' && ['trade', 'untrade'].includes(operation)) {
    requireRule(old, 'This position no longer exists.');
    const tradeId = idOf(values.trade);
    if (operation === 'untrade') remove(old.trades, tradeId);
    else {
      const previous = find(old.trades, tradeId);
      const w = walletFor(book, values.wallet, previous?.wallet);
      const kind = option(values.kind, ['buy', 'sell']);
      const quantity = positiveDecimal(values.quantity);
      const price = positiveDecimal(values.price);
      const fee = amount(values.fee || '0', old.currency, 0);
      const gross = mulMinor(quantity, price, old.currency);
      const net = kind === 'buy' ? gross + fee : gross - fee;
      requireRule(Number.isSafeInteger(net) && net > 0, 'Trade value after fees must be positive and within the supported range.');
      const actual = old.currency === w.currency ? net : amount(values.actual, w.currency);
      const rate = old.currency === w.currency ? '1' : divideDecimal(inputAmount(actual, w.currency), inputAmount(net, old.currency));
      replace(old.trades, { id: tradeId, date: date(values.date), wallet: w.id, kind, quantity, price, fee, actual, rate });
      w.currencyLocked = true;
    }
    position(old, book.prices);
    return;
  }
  if (entity === 'project' && operation === 'save') {
    requireRule(!old?.closed, 'This project is closed.');
    const w = walletFor(book, values.wallet, old?.wallet);
    requireRule(!old || old.currency === w.currency, 'Keep the project’s original currency.');
    const record = { ...old, id, name: name(values.name), wallet: w.id, currency: w.currency, expected: date(values.expected, true), estimate: values.estimate ? decimalText(decimal(values.estimate)) : '', value: values.value ? amount(values.value, w.currency, 0) : null, valueDate: values.value ? date(values.valueDate) : '', deposits: old?.deposits || [], payouts: old?.payouts || [] };
    if (!old) {
      record.deposits.push({ id: id + '-opening', date: date(values.date), wallet: w.id, amount: amount(values.amount, w.currency) });
      w.currencyLocked = true;
    }
    replace(list, record);
    return;
  }
  if (entity === 'project' && ['deposit', 'payout', 'undeposit', 'unpayout'].includes(operation)) {
    requireRule(old && !old.closed, 'This project is closed.');
    const entryId = idOf(values.entry);
    const payouts = operation.endsWith('payout');
    const target = payouts ? old.payouts : old.deposits;
    if (operation.startsWith('un')) remove(target, entryId);
    else {
      const previous = find(target, entryId);
      const w = walletFor(book, values.wallet, previous?.wallet);
      requireRule(w.currency === old.currency, 'Choose a wallet in the project currency.');
      const entry = { id: entryId, wallet: w.id, date: date(values.date) };
      if (payouts) {
        entry.principal = amount(values.principal || '0', old.currency, 0);
        entry.earnings = amount(values.earnings || '0', old.currency, 0);
        requireRule(entry.principal + entry.earnings > 0, 'Enter principal or earnings received.');
      } else {
        entry.amount = amount(values.amount, old.currency);
      }
      w.currencyLocked = true;
      replace(target, entry);
    }
    requireRule(old.deposits.length && projectSummary(old).remaining >= 0, 'Keep at least one contribution and cover the returned principal.');
    let outstanding = 0;
    const timeline = [...old.deposits, ...old.payouts].sort((a, b) => a.date.localeCompare(b.date) || Number(!a.amount) - Number(!b.amount));
    for (const entry of timeline) {
      outstanding += entry.amount || -entry.principal;
      requireRule(outstanding >= 0, 'Returned principal exceeds contributions on that date.');
    }
    return;
  }
  if (entity === 'subscription' && operation === 'save') {
    requireRule(!old?.ended, 'This subscription is inactive.');
    const w = walletFor(book, values.wallet, old?.wallet);
    const category = categoryFor(book, values.category, 'expense', old?.category);
    const first = date(values.date);
    const cadence = option(values.cadence, ['monthly', 'annual']);
    requireRule(!old || (old.date === first && old.cadence === cadence) || first > today() && old.date > today() && !old.payments.length, 'Keep the original schedule once billing has started.');
    replace(list, { ...old, id, name: name(values.name), wallet: w.id, category, date: first, cadence, amount: amount(values.amount, w.currency), payments: old?.payments || [] });
    find(book.categories, category).used = true;
    w.currencyLocked = true;
    return;
  }
  if (entity === 'subscription' && ['pay', 'unpay'].includes(operation)) {
    requireRule(old, 'This subscription no longer exists.');
    const due = date(values.due);
    const previous = old.payments.find(payment => payment.due === due);
    if (operation === 'unpay') {
      requireRule(previous, 'This payment no longer exists.');
      remove(old.payments, previous.id);
      return;
    }
    if (previous && values.payment !== previous.id) return;
    requireRule(previous || bills({ subscriptions: [old] }, due).some(bill => bill.date === due), 'Choose a valid billing period.');
    const defaultWallet = find(book.wallets, old.wallet);
    const w = walletFor(book, values.wallet, previous?.wallet);
    const lastWallet = previous && find(book.wallets, previous.wallet);
    requireRule(w.currency === (lastWallet || defaultWallet).currency, 'Use a wallet in the billing currency.');
    const paidDate = date(values.date);
    requireRule(paidDate <= today(), 'The payment date cannot be in the future.');
    const payment = { id: previous?.id || idOf(values.payment), due, wallet: w.id, date: paidDate, amount: amount(values.amount, w.currency), category: previous?.category || old.category };
    replace(old.payments, payment);
    w.currencyLocked = true;
    return;
  }
  requireRule(false, 'Unknown action.');
}
