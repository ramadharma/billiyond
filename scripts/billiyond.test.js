import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../server/worker.js';
import { emptyBook, find, ledger, mutate, balance, bills, budgetDay, budgetOverage, budgetWeek, position, debtSummary, goalStatement, goalSummary, projectSummary, shiftDay, today, weekStart } from '../public/model.js';
import { report, exportSheets, goalSheets } from '../public/report.js';
import { localDB } from './local-db.js';

const day = '2026-01-31';
const second = '2026-02-01';
const wallet = (book, id, opening = '1000000', currency = 'IDR', kind = 'Spending') =>
  mutate(book, 'wallet.save', { id, name: id, opening, currency, kind, date: day });
const usdFor = date => ({ ['IDR:USD:' + date]: { rate: '0.0000625', date } });
const canaryPin = String(100_000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900_000);
const origin = 'https://billiyond.example';
async function fixture(book = emptyBook()) {
  const uploads = new Map();
  const env = {
    DB: await localDB(':memory:', book), BILLIYOND_PIN: canaryPin, SESSION_KEY: crypto.randomUUID() + crypto.randomUUID(),
    RECEIPTS: {
      async put(key, data) { uploads.set(key, await new Response(data).arrayBuffer()); },
      async get(key) { return uploads.get(key); },
      async delete(key) { uploads.delete(key); }
    }
  };
  const send = (path, values, session = '') => worker.fetch(new Request(origin + '/api/' + path, {
    method: values ? 'POST' : 'GET', headers: { Origin: origin, Cookie: session, ...((values && !(values instanceof FormData)) ? { 'Content-Type': 'application/json' } : {}) },
    body: values ? (values instanceof FormData ? values : JSON.stringify(values)) : undefined
  }), env);
  const unlock = async () => {
    const res = await send('unlock', { pin: env.BILLIYOND_PIN });
    assert.equal(res.status, 200);
    const set = res.headers.get('Set-Cookie');
    assert.match(set, /Secure; HttpOnly; SameSite=Strict/);
    return set.split(';')[0];
  };
  return { send, unlock, env, uploads };
}

test('PIN checks direct API access, rate limits invalid PINs, rotates and locks device sessions', async () => {
  const { send, unlock, env } = await fixture();
  for (const path of ['book', 'export', 'receipts/test']) assert.equal((await send(path)).status, 401);
  const first = await unlock();
  const second = await unlock();
  assert.equal((await send('book', undefined, first)).status, 200);
  await send('lock', {}, first);
  assert.equal((await send('book', undefined, first)).status, 401);
  assert.equal((await send('book', undefined, second)).status, 200);
  assert.match(second, /^moony_session=/);
  env.MOONY_PIN = env.BILLIYOND_PIN;
  delete env.BILLIYOND_PIN;
  assert.equal((await send('book', undefined, second)).status, 200);
  const wrong = canaryPin === '000000' ? '111111' : '000000';
  env.MOONY_PIN = wrong;
  assert.equal((await send('book', undefined, second)).status, 401);
  for (let i = 0; i < 5; i++) assert.equal((await send('unlock', { pin: canaryPin })).status, 401);
  assert.equal((await send('unlock', { pin: wrong })).status, 429);
});

test('reset clears ledger records and receipts, restores defaults, and preserves preferences and session', async () => {
  const book = emptyBook();
  wallet(book, 'bca');
  book.settings.currency = 'USD';
  book.categories.find(item => item.id === 'food').name = 'Food & drink';
  book.categories.find(item => item.id === 'other-income').name = 'My other income';
  book.categories.find(item => item.id === 'shopping').tone = 'blue';
  book.categories.push({ id: 'custom', name: 'Custom category', type: 'expense' });
  book.transactions.push({ id: 'old-rent', wallet: 'bca', type: 'expense', category: 'housing', date: day, amount: 10000, receipt: { key: 'old-file' } });
  const { send, unlock, env, uploads } = await fixture(book);
  uploads.set('old-file', new ArrayBuffer(1));
  const reset = { action: 'book.reset', values: {} };
  assert.equal((await send('book', reset)).status, 401);
  const session = await unlock();
  const before = (await (await send('book', undefined, session)).json()).book;
  assert.equal(before.categories.find(item => item.id === 'food').name, 'Food & Drink');
  assert.equal(before.categories.find(item => item.id === 'other-income').name, 'My other income');
  assert.equal(before.categories.find(item => item.id === 'shopping').tone, 'pink');
  assert.equal(before.categories.find(item => item.id === 'housing').archived, true);
  assert.equal((await send('book', { action: 'category.save', values: {
    id: 'shopping', name: 'Shopping', type: 'expense', tone: 'blue'
  } }, session)).status, 200);
  const edited = (await (await send('book', undefined, session)).json()).book;
  assert.equal(edited.categories.find(item => item.id === 'shopping').tone, 'blue');
  assert.equal((await send('book', { action: 'category.delete', values: { id: 'transport' } }, session)).status, 200);
  assert.equal((await worker.fetch(new Request(origin + '/api/book', {
    method: 'POST', headers: { Cookie: session, Origin: 'https://unrelated.example' }, body: JSON.stringify(reset)
  }), env)).status, 403);
  assert.equal(uploads.has('old-file'), true);

  const res = await send('book', reset, session);
  assert.equal(res.status, 200);
  const { book: after, message } = await res.json();
  assert.equal(message, 'Data reset');
  assert.deepEqual(after, { ...emptyBook(), settings: { currency: 'USD' } });
  assert.deepEqual(after.categories.filter(item => item.type === 'income').map(item => item.name), [
    'Salary', 'Freelance', 'Microstock', 'Investment Income', 'Others Income'
  ]);
  assert.deepEqual(after.categories.filter(item => item.type === 'expense').map(item => item.name), [
    'Food & Drink', 'Shopping', 'Transport', 'Needs', 'Bills & Utilities', 'Subscriptions',
    'Brain Investment', 'Cat Needs', 'Alms', 'Fees', 'Others Expenses'
  ]);
  assert.equal(new Set(after.categories.map(item => item.tone)).size, after.categories.length);
  assert.equal(uploads.size, 0);
  assert.deepEqual((await (await send('book', undefined, session)).json()).book, after);
});

test('Shortcuts can list choices and record income, expenses, and transfers without a browser session', async () => {
  const book = emptyBook();
  wallet(book, 'bca');
  wallet(book, 'second-bca');
  wallet(book, 'pocket');
  wallet(book, 'dollars', '10', 'USD');
  book.wallets[1].name = 'bca';
  book.wallets[0].archived = true;
  const { send, unlock, env } = await fixture(book);
  const key = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
  const request = (values, authorization = 'Bearer ' + key, path = 'shortcut/transaction') =>
    worker.fetch(new Request(origin + '/api/' + path, {
      method: values ? 'POST' : 'GET',
      headers: { Authorization: authorization, 'Content-Type': 'application/json' },
      body: values ? JSON.stringify(values) : undefined
    }), env);

  assert.equal((await request()).status, 503);
  env.BILLIYOND_SHORTCUT_KEY = key;
  assert.equal((await request(undefined, 'Bearer ' + '0'.repeat(64))).status, 401);
  assert.equal((await request(undefined, 'Bearer ' + key, 'book')).status, 401);
  const { wallets, expense, income } = await (await request()).json();
  assert.deepEqual(wallets, ['bca · IDR', 'pocket · IDR', 'dollars · USD']);
  const options = await (await request(undefined, 'Bearer ' + key, 'shortcut/transaction?version=2')).json();
  assert.deepEqual(options.types, ['Expense', 'Income', 'Transfer']);
  assert.equal(options.walletCurrencies['dollars · USD'], 'USD');
  const values = { type: 'expense', name: 'Coffee', wallet: wallets[0], category: expense[0], amount: '25000' };
  assert.equal((await request({ ...values, type: 'transfer' })).status, 400);
  assert.equal((await request({ ...values, amount: '25.000,00' })).status, 400);
  assert.equal((await request(values)).status, 201);
  assert.equal((await request({ ...values, type: 'income', category: income[0], name: 'Freelance', id: book.wallets[0].id })).status, 201);
  const transfer = { type: 'Transfer', name: 'Move cash', wallet: wallets[0], amount: 50000 };
  assert.equal((await request({ ...transfer, to: wallets[0] })).status, 400);
  assert.equal((await request({ ...transfer, to: wallets[1] })).status, 201);
  assert.equal((await request({ ...transfer, to: wallets[1], fee: -1 })).status, 400);
  assert.equal((await request({ ...transfer, to: wallets[2] })).status, 400);
  assert.equal((await request({ ...transfer, to: wallets[2], received: 3.25, fee: 2500 })).status, 201);

  const saved = (await (await send('book', undefined, await unlock())).json()).book.transactions;
  assert.deepEqual(saved.slice(0, 2).map(({ name, type, wallet, date }) => ({ name, type, wallet, date })), [
    { name: 'Coffee', type: 'expense', wallet: 'second-bca', date: today() },
    { name: 'Freelance', type: 'income', wallet: 'second-bca', date: today() }
  ]);
  assert.deepEqual(saved.slice(2).map(({ type, to, amount, received }) => ({ type, to, amount, received })), [
    { type: 'transfer', to: 'pocket', amount: 50000, received: 50000 },
    { type: 'transfer', to: 'dollars', amount: 50000, received: 325 }
  ]);
  assert.deepEqual(saved.slice(2).map(transaction => transaction.fee), [0, 2500]);
});

test('date budget reserves the larger of spin and spending, resets on Monday, and keeps past limits', () => {
  const book = emptyBook();
  wallet(book, 'bca');
  wallet(book, 'dollars', '100', 'USD');
  const spend = (id, date, amount, values = {}) =>
    mutate(book, 'transaction.save', { id, type: 'expense', name: id, wallet: 'bca', category: 'food', date, amount, budget: 'on', ...values });
  assert.equal(weekStart('2026-02-01'), '2026-01-26');
  assert.equal(weekStart('2026-02-02'), '2026-02-02');
  book.spins = [{ id: '2026-02-03', amount: 75_000 }, { id: '2026-02-04', amount: 100_000 }];
  assert.equal(budgetWeek(book, '2026-02-08').remaining, 175_000);
  spend('snack', '2026-02-03', '60000');
  assert.equal(budgetWeek(book, '2026-02-03').remaining, 175_000);
  assert.equal(budgetOverage(book, '2026-02-03'), null);
  spend('dinner', '2026-02-03', '40000', { category: 'shopping' });
  assert.equal(budgetWeek(book, '2026-02-03').remaining, 150_000);
  assert.deepEqual(budgetOverage(book, '2026-02-03'), { period: 'day', amount: 25_000 });
  spend('no-spin', '2026-02-05', '120000');
  assert.deepEqual(budgetDay(book, '2026-02-06').options, []);
  assert.equal(budgetDay(book, '2026-02-06').available, 30_000);
  spend('late', '2026-02-07', '50000');
  assert.deepEqual(budgetOverage(book, '2026-02-07'), { period: 'week', amount: 20_000 });
  const week = budgetWeek(book, '2026-02-07');
  assert.deepEqual([week.spun, week.spent, week.savings], [175_000, 270_000, 80_000]);
  assert.equal(budgetWeek(book, '2026-02-09').remaining, 350_000);

  spend('usd', '2026-02-10', '5', { wallet: 'dollars' });
  spend('pay', '2026-02-10', '5000', { type: 'income', category: 'salary' });
  spend('solo', '2026-02-10', '5000', { budget: '' });
  assert.equal(budgetWeek(book, '2026-02-10').spent, 0);
  spend('late', '2026-02-07', '50000', { budget: '' });
  assert.equal(budgetWeek(book, '2026-02-07').spent, 220_000);

  mutate(book, 'budget.save', { limit: '500.000', wheel: '100.000, 50000 80000, 50000' });
  assert.equal(budgetWeek(book).limit, 500_000);
  assert.deepEqual(budgetWeek(book).wheel, [50_000, 80_000, 100_000]);
  assert.equal(budgetWeek(book, shiftDay(today(), -7)).limit, 350_000);
  for (const values of [{ limit: '0', wheel: '1,2' }, { limit: '50000', wheel: '10000, 60000' }, { limit: '50000', wheel: '10000' }])
    assert.throws(() => mutate(book, 'budget.save', values));
  assert.equal(exportSheets(book, { start: '2026-02-03', end: '2026-02-03' }, {}).Transactions[1].at(-1), 'Yes');
});

test('a day has one spin across devices, cancelling allows a new random spin, and shortcuts can join the budget', async t => {
  const book = emptyBook();
  wallet(book, 'bca');
  const { send, unlock, env } = await fixture(book);
  const session = await unlock();
  const act = async action => (await send('book', { action, values: {} }, session)).json();
  assert.equal((await send('book', { action: 'budget.spin', values: {} })).status, 401);
  assert.match((await act('budget.unspin')).error, /no spin/);

  env.BILLIYOND_SHORTCUT_KEY = 'a'.repeat(64);
  const shortcut = values => worker.fetch(new Request(origin + '/api/shortcut/transaction?version=2', {
    method: values ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + env.BILLIYOND_SHORTCUT_KEY },
    body: values && JSON.stringify(values)
  }), env);
  const question = async () => (await (await shortcut()).json()).budgetQuestion;
  assert.deepEqual(await question(), { Expense: 'no', Income: 'no' });

  const results = await Promise.all([act('budget.spin'), act('budget.spin')]);
  const wheel = [50_000, 60_000, 75_000, 90_000, 100_000];
  let { spin } = budgetDay(results[0].book);
  assert.ok(wheel.includes(spin));
  assert.equal(budgetDay(results[1].book).spin, spin);
  assert.deepEqual(await question(), { Expense: 'yes', Income: 'no' });
  const cancelled = (await act('budget.unspin')).book;
  assert.equal(budgetDay(cancelled).spin, null);
  assert.equal(budgetWeek(cancelled).remaining, 350_000);
  const random = t.mock.method(Math, 'random');
  for (const [index, amount] of wheel.entries()) {
    if (index) await act('budget.unspin');
    random.mock.mockImplementation(() => (index + 0.5) / wheel.length);
    spin = budgetDay((await act('budget.spin')).book).spin;
    assert.equal(spin, amount);
  }
  random.mock.restore();

  const values = { type: 'Expense', name: 'Dinner', wallet: 'bca · IDR', category: 'Food & Drink' };
  const over = await shortcut({ ...values, amount: spin + 5000, budget: 'Ya' });
  assert.equal(over.status, 201);
  assert.match((await over.json()).message, /lewat Rp\s5\.000 dari batas hari ini/);
  const solo = await shortcut({ ...values, amount: 10_000, budget: 'Tidak' });
  assert.equal((await solo.json()).message, 'Transaksi tersimpan di Billiyond.');
  const saved = (await (await send('book', undefined, session)).json()).book;
  assert.equal(budgetWeek(saved).spent, spin + 5000);
  assert.equal(budgetWeek(saved).remaining, 350_000 - spin - 5000);
});

test('a small remainder becomes the daily limit and an empty budget blocks spinning', () => {
  const book = emptyBook();
  const other = shiftDay(weekStart(today()), weekStart(today()) === today() ? 1 : 0);
  book.spins = [{ id: other, amount: 320_000 }];
  mutate(book, 'budget.spin', {});
  assert.equal(budgetDay(book).spin, 30_000);
  assert.equal(budgetWeek(book).remaining, 0);
  book.spins = [{ id: other, amount: 350_000 }];
  assert.throws(() => mutate(book, 'budget.spin', {}), /used up/);
});

test('editing a transfer replaces both native amounts and leaves cash flow unchanged apart from fees', async () => {
  const book = emptyBook();
  wallet(book, 'bca');
  wallet(book, 'pocket');
  wallet(book, 'dollars', '50', 'USD');
  const { send, unlock } = await fixture(book);
  const phone = await unlock();
  const desktop = await unlock();
  const transfer = { id: 't1', type: 'transfer', name: 'Pocket top-up', date: day, wallet: 'bca', to: 'pocket', amount: '500000' };
  let res = await send('book', { action: 'transaction.save', values: transfer }, phone);
  assert.equal(res.status, 200);
  let current = (await (await send('book', undefined, desktop)).json()).book;
  let entries = ledger(current);
  assert.equal(balance(current.wallets[0], entries), 500_000);
  assert.equal(balance(current.wallets[1], entries), 1_500_000);
  assert.equal(entries.length, 1);
  assert.equal(report(current, { start: day, end: day }, {}).expense.total, 0);
  res = await send('book', { action: 'transaction.save', values: { ...transfer, to: 'dollars', amount: '160000', received: '10.32', fee: '2500' } }, phone);
  assert.equal(res.status, 200);
  current = (await (await send('book', undefined, desktop)).json()).book;
  entries = ledger(current);
  assert.deepEqual(current.wallets.map(w => balance(w, entries)), [837_500, 1_000_000, 6032]);
  assert.equal(entries.filter(e => e.type === 'transfer').length, 1);
  assert.equal(report(current, { start: day, end: day }, {}).expense.total, 2500);
  mutate(current, 'settings.save', { currency: 'USD' });
  const r = report(current, { start: day, end: day }, usdFor(day));
  assert.equal(r.expense.total, 16);
  assert.equal(r.wallets[0].balance, 837_500);
  assert.equal(r.entries[0].received, 1032);
});

test('repayment corrections recalculate progress and wallet movements in both directions', () => {
  const book = emptyBook();
  wallet(book, 'bca');
  for (const [id, kind] of [['d', 'owed'], ['r', 'lent']]) {
    mutate(book, 'debt.save', { id, kind, name: id, date: day, wallet: 'bca', amount: '150000', existing: 'no' });
    mutate(book, 'debt.pay', { id, payment: id + '-1', date: second, wallet: 'bca', amount: kind === 'owed' ? '60000' : '40000', fee: '1000' });
  }
  assert.deepEqual(book.debts.map(debtSummary), [{ paid: 60_000, remaining: 90_000 }, { paid: 40_000, remaining: 110_000 }]);
  assert.equal(balance(book.wallets[0], ledger(book)), 980_000);
  mutate(book, 'debt.pay', { id: 'd', payment: 'd-1', date: second, wallet: 'bca', amount: '50000' });
  assert.equal(debtSummary(book.debts[0]).remaining, 100_000);
  assert.equal(balance(book.wallets[0], ledger(book)), 991_000);
});

test('deleting a debt or receivable keeps its wallet movements and their types', async () => {
  const book = emptyBook();
  wallet(book, 'bca');
  for (const [id, kind, existing] of [['d', 'owed', 'no'], ['r', 'lent', 'no'], ['old', 'owed', 'yes']]) {
    mutate(book, 'debt.save', { id, kind, name: id, date: day, wallet: 'bca', amount: '150000', remaining: '100000', existing });
    mutate(book, 'debt.pay', { id, payment: id + '-1', date: second, wallet: 'bca', amount: '40000', fee: '1000' });
  }
  const movements = item => ledger(item).map(({ id, name, type, amount, date, wallet, category }) => ({ id, name, type, amount, date, wallet, category }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const before = movements(book);
  assert.equal(before.length, 8);
  const { send, unlock } = await fixture(book);
  const session = await unlock();
  for (const id of ['d', 'r', 'old']) assert.equal((await send('book', { values: { id }, action: 'debt.delete' }, session)).status, 200);
  const { book: saved } = await (await send('book', undefined, session)).json();
  assert.equal(saved.debts.length, 0);
  assert.deepEqual(movements(saved), before);
  assert.equal(balance(saved.wallets[0], ledger(saved)), balance(book.wallets[0], ledger(book)));
  assert.deepEqual(report(saved, {}, {}).net, report(book, {}, {}).net);
  const total = balance(saved.wallets[0], ledger(saved));
  mutate(saved, 'transaction.delete', { id: 'r' });
  assert.equal(balance(saved.wallets[0], ledger(saved)), total + 150_000);
});

test('a goal ledger lists money in and out with a running balance and exports to a spreadsheet', async () => {
  const book = emptyBook();
  wallet(book, 'main', '9000000');
  wallet(book, 'pocket', '500000', 'IDR', 'Investment');
  wallet(book, 'usd', '100', 'USD');
  mutate(book, 'goal.save', { id: 'goal', name: 'Trip', wallet: 'pocket', target: '5000000' });
  const add = (id, date, values) => mutate(book, 'transaction.save', { id, name: id, date, wallet: 'main', ...values });
  add('top-up', '2026-02-03', { type: 'transfer', to: 'pocket', amount: '200000', fee: '2500' });
  add('exchange', '2026-02-05', { type: 'transfer', wallet: 'usd', to: 'pocket', amount: '10', received: '160000' });
  add('gift', '2026-02-04', { type: 'income', wallet: 'pocket', category: 'other-income', amount: '50000' });
  add('withdrawal', '2026-02-06', { type: 'transfer', wallet: 'pocket', to: 'main', amount: '10000', fee: '1000' });
  add('snack', '2026-02-06', { type: 'expense', wallet: 'pocket', category: 'food', amount: '5000' });
  add('salary', '2026-02-06', { type: 'income', category: 'salary', amount: '70000' });
  add('scheduled', shiftDay(today(), 1), { type: 'transfer', to: 'pocket', amount: '1000' });
  mutate(book, 'asset.save', { id: 'fund', type: 'fund', name: 'Fund', symbol: 'FUND', wallet: 'pocket', currency: 'IDR', date: day, quantity: '0', cost: '0' });
  mutate(book, 'asset.trade', { id: 'fund', trade: 'buy', kind: 'buy', quantity: '10', price: '30000', date: '2026-02-07', wallet: 'pocket' });
  mutate(book, 'price.save', { id: 'fund', price: '35000', date: '2026-02-08' });
  const statement = () => goalStatement(book.goals[0], book, ledger(book), {});
  const rows = () => statement().rows.map(row => [row.date, row.entry?.id, row.in, row.out, row.balance]);
  const expected = [
    [day, undefined, 500_000, undefined, 500_000],
    ['2026-02-03', 'top-up', 200_000, undefined, 700_000],
    ['2026-02-04', 'gift', 50_000, undefined, 750_000],
    ['2026-02-05', 'exchange', 160_000, undefined, 910_000],
    ['2026-02-06', 'withdrawal', undefined, 10_000, 900_000],
    ['2026-02-06', 'withdrawal-fee', undefined, 1_000, 899_000],
    ['2026-02-06', 'snack', undefined, 5_000, 894_000],
    ['2026-02-07', 'buy', undefined, 300_000, 594_000]
  ];
  assert.deepEqual(rows(), expected);
  const { in: incoming, out, balance: closing, assets, total } = statement();
  assert.deepEqual([incoming, out, closing, assets, total], [910_000, 316_000, 594_000, 350_000, 944_000]);
  assert.equal(closing, balance(find(book.wallets, 'pocket'), ledger(book)));

  const sheet = goalSheets(book.goals[0], book, {})['Cash ledger'].map(row => row.map(cell => cell?.value ?? cell));
  const top = sheet.findIndex(row => row[0] === 'Date');
  assert.deepEqual(sheet[top + 2], ['2026-02-03', 'top-up', 'transfer', undefined, 'main', 200_000, null, 700_000]);
  assert.deepEqual(sheet.slice(-4).map(row => [row[1], ...row.slice(5)]), [
    ['Total', 910_000, 316_000], ['Closing balance', null, null, 594_000], ['Assets held', null, null, 350_000], ['Goal value', null, null, 944_000]
  ]);
  const { send, unlock } = await fixture(book);
  const session = await unlock();
  const file = new TextDecoder().decode(await (await send('export?goal=goal', undefined, session)).arrayBuffer());
  assert.match(file, /<sheet name="Cash ledger"/);
  assert.match(file, /s="4"><v>594000<\/v>/);
  assert.equal((await send('export?goal=missing', undefined, session)).status, 400);

  book.goals[0].closed = '2026-02-04';
  assert.deepEqual(rows(), expected.slice(0, 3));
  assert.equal(statement().assets, 0);
});

test('a shared goal link shows one goal without a PIN and stops working when turned off', async () => {
  const book = emptyBook();
  wallet(book, 'secret-bank', '900000');
  wallet(book, 'pocket', '100000');
  wallet(book, 'other-pocket', '5000');
  mutate(book, 'goal.save', { id: 'goal-1', name: 'Wedding', wallet: 'pocket', target: '1000000' });
  mutate(book, 'goal.save', { id: 'goal-2', name: 'Hidden goal', wallet: 'other-pocket', target: '1000000' });
  mutate(book, 'transaction.save', { id: 'tx-1', type: 'transfer', name: 'December savings', wallet: 'secret-bank', to: 'pocket', amount: '150000', date: second, notes: 'private note' });
  mutate(book, 'transaction.save', { id: 'tx-2', type: 'expense', name: 'Venue', wallet: 'pocket', category: 'needs', amount: '50000', date: second });
  const { send, unlock, env } = await fixture(book);
  const session = await unlock();
  const act = async (action, values = { id: 'goal-1' }) => (await (await send('book', { action, values }, session)).json()).book.goals[0].share;
  assert.equal((await send('book', { action: 'goal.share', values: { id: 'goal-1' } })).status, 401);
  assert.equal((await send('share/' + 'a'.repeat(64))).status, 404);
  for (const bad of ['undefined', '', 'a']) assert.equal((await send('share/' + bad)).status, 404);

  const token = await act('goal.share');
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.equal(await act('goal.share'), token);
  assert.equal(await act('goal.save', { id: 'goal-1', name: 'Wedding day', wallet: 'pocket', target: '1000000' }), token);
  const res = await send('share/' + token);
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.doesNotMatch(text, /secret-bank|pocket|private note|Hidden|tx-1|goal-1/);
  const { goal } = JSON.parse(text);
  assert.deepEqual([goal.name, goal.total, goal.percent, goal.in, goal.out, goal.balance], ['Wedding day', 200_000, 20, 250_000, 50_000, 200_000]);
  assert.deepEqual(goal.rows.map(row => [row.date, row.name, row.category, row.in, row.out, row.balance]), [
    [day, undefined, undefined, 100_000, undefined, 100_000],
    [second, 'December savings', undefined, 150_000, undefined, 250_000],
    [second, 'Venue', 'Needs', undefined, 50_000, 200_000]
  ]);
  assert.equal((await send('book')).status, 401);
  assert.equal((await send('share/' + token, {})).status, 401);

  env.ASSETS = { fetch: async req => new Response(new URL(req.url).pathname) };
  const page = await worker.fetch(new Request(origin + '/share/' + token), env);
  assert.deepEqual([await page.text(), page.headers.get('X-Robots-Tag'), page.headers.get('Referrer-Policy')], ['/', 'noindex', 'no-referrer']);

  assert.equal(await act('goal.unshare'), undefined);
  assert.equal((await send('share/' + token)).status, 404);
  assert.notEqual(await act('goal.share'), token);
  assert.equal((await send('share/' + token)).status, 404);
});

test('investment goal uses its linked pocket and weighted-average cost survives a partial sale', () => {
  const book = emptyBook();
  wallet(book, 'invest', '2000000', 'IDR', 'Investment');
  wallet(book, 'savings', '900000');
  mutate(book, 'goal.save', { id: 'one', name: 'Investing', wallet: 'invest', target: '5000000' });
  mutate(book, 'goal.save', { id: 'two', name: 'Savings', wallet: 'savings', target: '1000000' });
  mutate(book, 'asset.save', { id: 'asset', type: 'stock', name: 'Bank', symbol: 'BANK', wallet: 'invest', currency: 'IDR', date: day, quantity: '1', cost: '100000' });
  mutate(book, 'asset.trade', { id: 'asset', trade: 'a', kind: 'buy', quantity: '2', price: '110000', fee: '10000', date: day, wallet: 'invest' });
  mutate(book, 'price.save', { id: 'asset', date: day, price: '150000' });
  assert.deepEqual(book.goals.map(g => goalSummary(g, book, ledger(book), {}).total), [2_220_000, 900_000]);
  mutate(book, 'asset.trade', { id: 'asset', trade: 'b', kind: 'sell', quantity: '1', price: '140000', fee: '5000', date: second, wallet: 'invest' });
  const pos = position(book.assets[0], book.prices);
  assert.equal(pos.quantity, '2');
  assert.equal(pos.cost, 220_000);
  assert.equal(pos.realized, 25_000);
  assert.equal(pos.profit, 80_000);
  assert.equal(pos.proceeds, 135_000);
});

test('project payout and closure use actual principal returned and earnings', () => {
  const book = emptyBook();
  wallet(book, 'bca');
  mutate(book, 'project.save', { id: 'proj', name: 'Studio', wallet: 'bca', amount: '1000000', date: day });
  mutate(book, 'project.payout', { id: 'proj', entry: 'one', wallet: 'bca', principal: '850000', earnings: '250000', date: second });
  mutate(book, 'project.close', { id: 'proj' });
  const result = projectSummary(book.projects[0]);
  assert.equal(result.remaining, 150_000);
  assert.equal(result.profit / result.capital, .1);
  assert.equal(balance(book.wallets[0], ledger(book)), 1_100_000);
});

test('monthly end-of-month recurrence restores the first due day and concurrent confirmations are atomic', async () => {
  const book = emptyBook();
  wallet(book, 'bca');
  mutate(book, 'subscription.save', { id: 'sub', name: 'Membership', wallet: 'bca', amount: '275000', category: 'subscriptions', cadence: 'monthly', date: day });
  assert.deepEqual(bills(book, '2026-03-31').map(b => b.date), [day, '2026-02-28', '2026-03-31']);
  const { send, unlock } = await fixture(book);
  const first = await unlock();
  const second = await unlock();
  const values = { id: 'sub', wallet: 'bca', amount: '275000', due: day, date: day };
  const paid = await Promise.all([
    send('book', { values: { ...values, payment: 'pay-1' }, action: 'subscription.pay' }, first),
    send('book', { values: { ...values, payment: 'pay-2' }, action: 'subscription.pay' }, second)
  ]);
  assert.deepEqual(paid.map(r => r.status), [200, 200]);
  let current = (await (await send('book', undefined, first)).json()).book;
  assert.equal(ledger(current).length, 1);
  assert.equal(balance(current.wallets[0], ledger(current)), 725_000);
  await send('book', { values: { id: 'sub', due: day }, action: 'subscription.unpay' }, first);
  current = (await (await send('book', undefined, second)).json()).book;
  assert.equal(ledger(current).length, 0);
  assert.equal(balance(current.wallets[0], ledger(current)), 1_000_000);
});

test('deleting a subscription removes its bills and keeps past payments as regular expenses', async () => {
  const book = emptyBook();
  wallet(book, 'bca');
  const values = { name: 'Membership', wallet: 'bca', amount: '275000', category: 'subscriptions', cadence: 'monthly', date: day };
  mutate(book, 'subscription.save', { ...values, id: 'sub' });
  mutate(book, 'subscription.save', { ...values, id: 'other', name: 'Other' });
  mutate(book, 'subscription.pay', { id: 'sub', payment: 'pay-1', wallet: 'bca', amount: '280000', due: day, date: second });
  mutate(book, 'subscription.close', { id: 'sub' });
  const { send, unlock } = await fixture(book);
  const session = await unlock();
  const remove = () => send('book', { values: { id: 'sub' }, action: 'subscription.delete' }, session);
  assert.equal((await remove()).status, 200);
  assert.match((await (await remove()).json()).error, /no longer exists/);
  const { book: saved } = await (await send('book', undefined, session)).json();
  assert.deepEqual(saved.subscriptions.map(item => item.id), ['other']);
  assert.ok(bills(saved).every(bill => bill.subscription.id === 'other'));
  const [entry, ...rest] = ledger(saved);
  assert.equal(rest.length, 0);
  assert.deepEqual([entry.name, entry.type, entry.amount, entry.date, entry.category, entry.locked], ['Membership', 'expense', 280_000, second, 'subscriptions', undefined]);
  assert.equal(balance(saved.wallets[0], ledger(saved)), 720_000);
  mutate(saved, 'transaction.delete', { id: 'pay-1' });
  assert.equal(balance(saved.wallets[0], ledger(saved)), 1_000_000);
});

test('receipt limits and failed replacements preserve the posted expense and previous receipt', async () => {
  const book = emptyBook();
  wallet(book, 'bca');
  mutate(book, 'transaction.save', { id: 'receipt-demo', type: 'expense', name: 'Coffee', wallet: 'bca', amount: '25000', category: 'food', date: day });
  const { send, unlock, env } = await fixture(book);
  const session = await unlock();
  const data = new FormData();
  const original = '%PDF-1.7\n%%EOF';
  data.set('receipt', new Blob([original], { type: 'application/pdf' }), 'copy.pdf');
  assert.equal((await send('receipts/receipt-demo', data, session)).status, 200);
  const large = new FormData();
  large.set('receipt', new Blob([original, new Uint8Array(5 * 1024 * 1024)], { type: 'application/pdf' }), 'large.pdf');
  assert.equal((await send('receipts/receipt-demo', large, session)).status, 413);
  env.RECEIPTS.put = () => Promise.reject(new Error('quota'));
  assert.equal((await send('receipts/receipt-demo', data, session)).status, 503);
  assert.equal(await (await send('receipts/receipt-demo', undefined, session)).text(), original);
  const updated = (await (await send('book', undefined, session)).json()).book;
  assert.equal(ledger(updated).length, 1);
});

test('CoinGecko throttles failures globally and falls back to its last provider timestamp', async () => {
  const book = emptyBook();
  wallet(book, 'invest', '0', 'USD', 'Investment');
  mutate(book, 'asset.save', { id: 'btc', type: 'btc', currency: 'USD', wallet: 'invest', date: day, name: 'Bitcoin', quantity: '0.05', cost: '1000' });
  const { send, unlock, env } = await fixture(book);
  env.COINGECKO_KEY = crypto.randomUUID();
  const before = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return calls > 1 ? new Response('', { status: 503 }) : Response.json({ bitcoin: { usd: 90_000, last_updated_at: 1790000000 } });
  };
  try {
    const session = await unlock();
    let data = await (await send('book', undefined, session)).json();
    assert.equal(data.book.prices['btc:BTC:USD'].date, new Date(1790000000 * 1000).toISOString());
    await env.DB.prepare('UPDATE gate SET until = 0 WHERE name = ?').bind('btc').run();
    data = await (await send('bitcoin', {}, session)).json();
    assert.match(data.message, /unavailable/);
    assert.equal(data.book.prices['btc:BTC:USD'].price, '90000');
    await send('bitcoin', {}, session);
    assert.equal(calls, 2);
  } finally { globalThis.fetch = before; }
});

test('report date filters preserve original amounts and exports seven worksheet sections', async () => {
  const book = emptyBook();
  wallet(book, 'bca');
  for (const [id, date] of [['first', day], ['second', second]]) mutate(book, 'transaction.save', { id, type: 'expense', name: id, wallet: 'bca', amount: '53000', date, category: 'food' });
  const filters = { start: second, end: second, wallet: 'bca' };
  const sheets = exportSheets(book, filters, {});
  assert.equal(Object.keys(sheets).length, 7);
  assert.equal(sheets.Transactions.length, 2);
  assert.equal(sheets.Transactions[1][1], 'second');
  assert.equal(sheets.Transactions[1][5], 53_000);
  assert.equal(sheets.Wallets[1][6], 894_000);
  const { send, unlock } = await fixture(book);
  const first = await unlock();
  const res = await send('export?start=' + second + '&end=' + second, undefined, first);
  assert.match(res.headers.get('Content-Type'), /spreadsheet/);
  const zip = new Uint8Array(await res.arrayBuffer());
  assert.deepEqual([...zip.slice(0, 4)], [80, 75, 3, 4]);
});

test('historical FX uses the closest preceding publication and caches the series', async () => {
  const book = emptyBook();
  wallet(book, 'bca');
  mutate(book, 'settings.save', { currency: 'USD' });
  mutate(book, 'transaction.save', { id: 'coffee', type: 'expense', name: 'Coffee', wallet: 'bca', amount: '25000', category: 'food', date: second });
  const { send, unlock } = await fixture(book);
  const before = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async url => {
    calls++;
    const historical = new URL(url).searchParams.has('from');
    return Response.json(historical ? [
      { date: '2026-01-30', base: 'IDR', quote: 'USD', rate: 0.0000625 },
      { date: '2026-02-02', base: 'IDR', quote: 'USD', rate: 0.000061 }
    ] : [{ date: '2026-11-25', base: 'IDR', quote: 'USD', rate: 0.000063 }]);
  };
  try {
    const session = await unlock();
    const path = 'rates?start=' + second + '&end=' + second;
    const r = await (await send(path, undefined, session)).json();
    assert.deepEqual(r.rates['IDR:USD:' + second], { date: '2026-01-30', rate: '0.0000625' });
    assert.equal(report(book, { start: second, end: second }, r.rates).expense.total, 156);
    assert.deepEqual(await (await send(path, undefined, session)).json(), r);
    assert.equal(calls, 2);
  } finally { globalThis.fetch = before; }
});
