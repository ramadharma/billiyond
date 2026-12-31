import { active, budgetDay, budgetOverage, emptyBook, find, money, mutate, requireRule, today } from '../public/model.js';
import { exportSheets, goalSheets, sharedGoal } from '../public/report.js';
import { bitcoin, getRates } from './rates.js';
import { xlsx } from './xlsx.js';

const age = 60 * 60 * 24 * 7;
const cookieName = 'moony_session';
const accessPin = env => env.BILLIYOND_PIN ?? env.MOONY_PIN;
const encoder = new TextEncoder();
const noStore = { 'Cache-Control': 'private, no-store' };
const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { ...noStore, ...headers } });
const fail = (error, status = 400) => json({ error }, status);
const cookie = (token, duration) => `${cookieName}=${token}; Max-Age=${duration}; Path=/; Secure; HttpOnly; SameSite=Strict`;
const tokenText = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
const receiptLimit = 5 * 1024 * 1024;

async function limitedBody(req, limit) {
  const tooLarge = () => Object.assign(new Error('This request is too large.'), { status: 413 });
  if (Number(req.headers.get('Content-Length')) > limit) throw tooLarge();
  const reader = req.body?.getReader();
  if (!reader) return new Response(null, { headers: req.headers });
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(value);
  }
  const headers = { 'Content-Type': req.headers.get('Content-Type') || 'application/octet-stream' };
  return new Response(new Blob(chunks), { headers });
}

async function signature(env, value) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(env.SESSION_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return tokenText(await crypto.subtle.sign('HMAC', key, encoder.encode(value + ':' + accessPin(env))));
}
function matches(a, b) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}
async function session(req, env, db) {
  const raw = req.headers.get('Cookie')?.split(';').map(item => item.trim()).find(item => item.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  const token = /^([a-f0-9-]{36})\.([a-f0-9]{64})$/.exec(raw || '');
  if (!token || !env.SESSION_KEY || !accessPin(env) || !matches(token[2], await signature(env, token[1]))) return null;
  const row = await db.prepare('SELECT id, expires FROM sessions WHERE id = ? AND expires > ?').bind(token[1], Date.now()).first();
  return row || null;
}
async function unlock(req, env, db) {
  const configuredPin = accessPin(env);
  if (!/^\d{6}$/.test(configuredPin || '') || (env.SESSION_KEY || '').length < 32) return fail('Billiyond needs a PIN and session key on the server.', 503);
  const now = Date.now();
  const limit = await db.prepare('INSERT INTO gate (name, until, count) VALUES (?, ?, 1) ON CONFLICT(name) DO UPDATE SET count = CASE WHEN gate.until <= ? THEN 1 ELSE gate.count + 1 END, until = CASE WHEN gate.until <= ? THEN excluded.until ELSE gate.until END WHERE gate.until <= ? OR gate.count < 6 RETURNING count, until')
    .bind('pin', now + 15 * 60 * 1000, now, now, now).first();
  if (!limit || limit.count > 5) {
    const gate = limit || await db.prepare('SELECT until FROM gate WHERE name = ?').bind('pin').first();
    return fail(`Too many attempts. Try again in ${Math.max(1, Math.ceil((gate.until - now) / 60000))} minutes.`, 429);
  }
  const { pin } = await (await limitedBody(req, 512)).json();
  if (typeof pin !== 'string' || !matches(pin, configuredPin)) return fail('That PIN does not match. Try again.', 401);
  const id = crypto.randomUUID();
  await db.batch([
    db.prepare('DELETE FROM gate WHERE name = ?').bind('pin'),
    db.prepare('DELETE FROM sessions WHERE expires <= ?').bind(now),
    db.prepare('INSERT INTO sessions (id, expires) VALUES (?, ?)').bind(id, now + age * 1000)
  ]);
  return json({ ok: true }, 200, { 'Set-Cookie': cookie(id + '.' + await signature(env, id), age) });
}

export function recordsOf(book) {
  return Object.entries(book).flatMap(([section, items]) =>
    (Array.isArray(items) ? items.map(item => [item.id, item]) : Object.entries(items)).map(([id, item]) =>
      ({ section, id, data: JSON.stringify(item) })
    )
  );
}
const recordKey = record => record.section + ':' + record.id;
const defaultCategories = new Set(emptyBook().categories.map(c => c.id));
const previousCategoryNames = {
  food: 'Food & drink', bills: 'Bills & utilities', 'investment-income': 'Investment income',
  'other-income': 'Other income', 'other-expense': 'Other expense'
};
const previousCategoryTones = {
  microstock: 'blue', 'investment-income': 'green', 'other-income': 'neutral', shopping: 'blue',
  needs: 'purple', bills: 'purple', subscriptions: 'purple', 'brain-investment': 'purple',
  'cat-needs': 'orange', fees: 'neutral', 'other-expense': 'neutral'
};
const retiredHousing = { id: 'housing', name: 'Housing', type: 'expense', tone: 'purple', icon: 'bank', archived: true };

async function readBook(db) {
  const [revision, records] = await db.batch([
    db.prepare('SELECT version FROM book WHERE id = 1'),
    db.prepare('SELECT section, id, data FROM records ORDER BY rowid')
  ]);
  const book = emptyBook();
  for (const { section, id, data } of records.results) {
    const item = JSON.parse(data);
    const target = book[section];
    if (section === 'categories') {
      const index = target.findIndex(record => record.id === id);
      if (index === -1 && item) {
        if (id === retiredHousing.id && item.name === retiredHousing.name) item.archived ??= true;
        target.push(item);
      } else if (!item && index !== -1) target.splice(index, 1);
      else if (index !== -1) {
        if (item.name === previousCategoryNames[id]) item.name = target[index].name;
        if (!item.customTone && item.tone === previousCategoryTones[id]) item.tone = target[index].tone;
        target[index] = item;
      }
    } else if (Array.isArray(target)) {
      target.push(item);
    } else {
      target[id] = item;
    }
  }
  if (!find(book.categories, retiredHousing.id) && (
    book.transactions.some(t => t.category === retiredHousing.id) ||
    book.subscriptions.some(s => s.category === retiredHousing.id || s.payments.some(p => p.category === retiredHousing.id))
  )) book.categories.push({ ...retiredHousing });
  return { version: revision.results[0].version, book };
}

async function resetBook(db, receipts) {
  const [files] = await db.batch([
    db.prepare("SELECT json_extract(data, '$.receipt.key') AS key FROM records WHERE section = 'transactions' AND json_extract(data, '$.receipt.key') IS NOT NULL"),
    db.prepare("DELETE FROM records WHERE section <> 'settings'"),
    db.prepare('UPDATE book SET version = version + 1 WHERE id = 1')
  ]);
  const deletions = await Promise.allSettled(files.results.map(async ({ key }) => receipts.delete(key)));
  const { book } = await readBook(db);
  const message = deletions.some(result => result.status === 'rejected')
    ? 'Data reset. Some receipt files could not be deleted.'
    : 'Data reset';
  return json({ book, message });
}

async function updateBook(db, apply) {
  const upsert = db.prepare('INSERT INTO records (section, id, data) SELECT ?, ?, ? WHERE (SELECT version FROM book WHERE id = 1) = ? ON CONFLICT(section, id) DO UPDATE SET data = excluded.data');
  const remove = db.prepare('DELETE FROM records WHERE section = ? AND id = ? AND (SELECT version FROM book WHERE id = 1) = ?');
  for (let attempt = 0; attempt < 8; attempt++) {
    const { version, book } = await readBook(db);
    const before = new Map(recordsOf(book).map(record => [recordKey(record), record]));
    const result = apply(book);
    const writes = [];
    for (const record of recordsOf(book)) {
      const key = recordKey(record);
      if (before.get(key)?.data !== record.data) writes.push(upsert.bind(record.section, record.id, record.data, version));
      before.delete(key);
    }
    for (const record of before.values()) {
      const tombstone = record.section === 'categories' && defaultCategories.has(record.id);
      writes.push(tombstone ? upsert.bind(record.section, record.id, 'null', version) : remove.bind(record.section, record.id, version));
    }
    if (!writes.length) return { book, result };
    const revision = db.prepare('UPDATE book SET version = version + 1 WHERE id = 1 AND version = ?').bind(version);
    if ((await db.batch([...writes, revision])).at(-1).meta.changes) return { book, result };
  }
  throw Object.assign(new Error('Billiyond changed on another device. Try again.'), { status: 409 });
}

function reportFilters(params) {
  const filters = {};
  for (const key of ['start', 'end', 'wallet', 'category', 'kind', 'query', 'historical']) {
    const value = params.get(key);
    if (!value) continue;
    if (key === 'start' || key === 'end') requireRule(/^20\d\d-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value, 'Choose a valid date range.');
    filters[key] = value.slice(0, 100);
  }
  requireRule(!filters.start || !filters.end || filters.start <= filters.end, 'The start date must be on or before the end date.');
  return filters;
}

async function saveReceipt(req, env, db, id) {
  if (!env.RECEIPTS) return fail('Receipt storage is unavailable.');
  let upload;
  try {
    upload = await limitedBody(req, receiptLimit + 4096);
  } catch (error) {
    if (error.status === 413) return fail('The receipt exceeds the 5 MB limit.', 413);
    throw error;
  }
  const file = (await upload.formData().catch(() => new FormData())).get('receipt');
  const types = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif', 'image/avif', 'application/pdf'];
  if (!(file instanceof File) || !types.includes(file.type) || !file.size) return fail('Choose a supported photo or PDF.');
  if (file.size > receiptLimit) return fail('The receipt exceeds the 5 MB limit.', 413);
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const chars = (offset, end) => String.fromCharCode(...head.slice(offset, end));
  const signatures = {
    'application/pdf': chars(0, 5) === '%PDF-', 'image/jpeg': head[0] === 255 && head[1] === 216 && head[2] === 255,
    'image/png': head[0] === 137 && chars(1, 4) === 'PNG', 'image/gif': chars(0, 4) === 'GIF8',
    'image/webp': chars(0, 4) === 'RIFF' && chars(8, 12) === 'WEBP',
    'image/heic': chars(4, 8) === 'ftyp' && /he(ic|ix|vc|vx)|mif1/.test(chars(8, 12)),
    'image/heif': chars(4, 8) === 'ftyp' && /he(ic|ix|vc|vx)|mif1/.test(chars(8, 12)),
    'image/avif': chars(4, 8) === 'ftyp' && /avi[fs]/.test(chars(8, 12))
  };
  if (!signatures[file.type]) return fail('The file contents do not match its type.');
  if (!find((await readBook(db)).book.transactions, id)) return fail('Save the transaction first.', 404);
  const key = crypto.randomUUID();
  const receipt = { key, name: 'Receipt.' + (file.type === 'application/pdf' ? 'pdf' : file.type.split('/')[1]), type: file.type };
  try {
    await env.RECEIPTS.put(key, file.stream());
  } catch {
    return fail('Receipt storage is unavailable or full. The transaction was saved.', 503);
  }
  try {
    const { result, book } = await updateBook(db, book => {
      const entry = find(book.transactions, id);
      requireRule(entry, 'This transaction no longer exists.');
      const previous = entry.receipt;
      entry.receipt = receipt;
      return previous;
    });
    if (result) await env.RECEIPTS.delete(result.key).catch(() => {});
    return json({ book });
  } catch (error) {
    await env.RECEIPTS.delete(key).catch(() => {});
    return fail(error.status ? error.message : 'Billiyond could not link the receipt. The transaction was saved.', error.status || 503);
  }
}

function shortcutChoices(items, label) {
  const choices = new Map();
  for (const item of items) {
    let title = label(item);
    while (choices.has(title)) title += ' · ' + item.id;
    choices.set(title, item.id);
  }
  return choices;
}

const shortcutWallets = book => shortcutChoices(active(book.wallets), wallet => wallet.name + ' · ' + wallet.currency);
const shortcutCategories = (book, type) =>
  shortcutChoices(active(book.categories).filter(category => category.type === type), category => category.name);

function shortcutAmount(value) {
  const text = typeof value === 'number' || typeof value === 'string' ? String(value) : '';
  requireRule(/^\d+(?:[.,]\d+)?$/.test(text), 'Enter an amount without thousands separators.');
  return text.replace(',', '.');
}

async function shortcutTransaction(req, db, key) {
  if (!/^[a-f0-9]{64}$/.test(key || '')) return fail('The Billiyond shortcut is not enabled.', 503);
  const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('Authorization') || '');
  if (!token || !matches(token[1], key)) return fail('Check the access key in your shortcut.', 401);
  if (req.method === 'GET') {
    const { book } = await readBook(db);
    const wallets = shortcutWallets(book);
    const expense = [...shortcutCategories(book, 'expense').keys()];
    const income = [...shortcutCategories(book, 'income').keys()];
    if (new URL(req.url).searchParams.get('version') === '2') {
      return json({
        types: ['Expense', 'Income', 'Transfer'],
        wallets: [...wallets.keys()],
        walletCurrencies: Object.fromEntries([...wallets].map(([label, id]) => [label, find(book.wallets, id).currency])),
        Expense: expense,
        Income: income,
        budgetQuestion: { Expense: budgetDay(book).spin == null ? 'no' : 'yes', Income: 'no' },
        budgetChoices: ['Tidak', 'Ya']
      });
    }
    return json({
      types: ['expense', 'income'],
      wallets: [...wallets.keys()],
      expense,
      income
    });
  }
  if (req.method !== 'POST') return fail('Use GET or POST.', 405);
  const { type: choice, name, wallet, category, amount, to, received, fee, budget } = (await (await limitedBody(req, 4096)).json()) || {};
  const type = typeof choice === 'string' ? choice.toLowerCase() : '';
  requireRule(['expense', 'income', 'transfer'].includes(type), 'Choose expense, income, or transfer.');
  const id = crypto.randomUUID();
  const date = today();
  const { book: saved } = await updateBook(db, book => {
    const wallets = shortcutWallets(book);
    const source = find(book.wallets, wallets.get(wallet));
    requireRule(source, 'Choose an available wallet.');
    const values = { id, type, name, date, amount: shortcutAmount(amount), wallet: source.id };
    if (type === 'transfer') {
      const destination = find(book.wallets, wallets.get(to));
      requireRule(destination && destination.id !== source.id, 'Choose a different destination wallet.');
      values.to = destination.id;
      if (fee != null && fee !== '') values.fee = shortcutAmount(fee);
      if (source.currency !== destination.currency) values.received = shortcutAmount(received);
    } else {
      values.category = shortcutCategories(book, type).get(category);
      if (budget === 'Ya') values.budget = 'on';
    }
    mutate(book, 'transaction.save', values);
  });
  const over = find(saved.transactions, id).budget && budgetOverage(saved, date);
  const warning = over ? ` Date budget lewat ${money(over.amount)} dari batas ${over.period === 'day' ? 'hari' : 'minggu'} ini.` : '';
  return json({ message: 'Transaksi tersimpan di Billiyond.' + warning }, 201);
}

async function handle(req, env) {
  const url = new URL(req.url);
  const path = url.pathname;
  const method = req.method;
  if (!path.startsWith('/api/')) {
    if (['/reports', '/transactions', '/wallets', '/goals', '/investments', '/debts', '/subscriptions', '/budget', '/settings'].includes(path)) {
      return env.ASSETS.fetch(new Request(new URL('/', url), req));
    }
    if (path.startsWith('/share/')) {
      const page = await env.ASSETS.fetch(new Request(new URL('/', url), req));
      const headers = new Headers(page.headers);
      headers.set('X-Robots-Tag', 'noindex');
      return new Response(page.body, { status: page.status, headers });
    }
    return env.ASSETS.fetch(req);
  }
  const db = env.DB.withSession?.('first-primary') || env.DB;
  if (path === '/api/shortcut/transaction') return shortcutTransaction(req, db, env.BILLIYOND_SHORTCUT_KEY);
  if (method !== 'GET' && method !== 'HEAD' && req.headers.get('Origin') !== url.origin) return fail('Open Billiyond to make changes.', 403);
  if (path === '/api/unlock' && method === 'POST') return unlock(req, env, db);
  const sharePath = /^\/api\/share\/(.*)$/.exec(path);
  if (sharePath && method === 'GET') {
    const { book } = await readBook(db);
    const goal = book.goals.find(item => item.share && matches(item.share, sharePath[1]));
    if (!goal) return fail('This link is no longer active. Ask the owner for a new one.', 404);
    return json({ goal: sharedGoal(goal, book, await getRates(env, db, book, {})) });
  }
  const user = env.LOCAL_DEMO ? { id: 'demo', expires: null } : await session(req, env, db);
  if (path === '/api/session' && method === 'GET') return json({ unlocked: Boolean(user), demo: Boolean(env.LOCAL_DEMO), expires: user?.expires || null });
  if (!user) return fail('Unlock Billiyond to continue.', 401);
  if (path === '/api/lock' && method === 'POST') {
    await db.prepare('DELETE FROM sessions WHERE id = ?').bind(user.id).run();
    return json({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
  }
  if (path === '/api/book' && method === 'GET') {
    const { book } = await readBook(db);
    await bitcoin(env, db, book);
    return json({ book });
  }
  if (path === '/api/book' && method === 'POST') {
    const { action, values } = await (await limitedBody(req, 16_384)).json();
    requireRule(typeof action === 'string' && values && typeof values === 'object', 'Enter valid record data.');
    if (action === 'book.reset') return resetBook(db, env.RECEIPTS);
    const { book, result } = await updateBook(db, current => {
      const previous = action === 'transaction.delete' ? find(current.transactions, values.id)?.receipt : null;
      mutate(current, action, values);
      return previous;
    });
    if (result && env.RECEIPTS) await env.RECEIPTS.delete(result.key).catch(() => {});
    await bitcoin(env, db, book);
    return json({ book });
  }
  if (path === '/api/bitcoin' && method === 'POST') {
    const { book } = await readBook(db);
    const message = await bitcoin(env, db, book, true);
    return json({ book, message });
  }
  if ((path === '/api/rates' || path === '/api/export') && method === 'GET') {
    const { book } = await readBook(db);
    const filters = reportFilters(url.searchParams);
    const goalId = path === '/api/export' && url.searchParams.get('goal');
    const goal = goalId && find(book.goals, goalId);
    requireRule(!goalId || goal, 'This goal no longer exists.');
    const rates = await getRates(env, db, book, { ...filters, historical: (path === '/api/export' && !goal) || filters.historical });
    if (path === '/api/rates') return json({ rates });
    await bitcoin(env, db, book);
    const body = xlsx(goal ? goalSheets(goal, book, rates) : exportSheets(book, filters, rates));
    return new Response(body, {
      headers: { ...noStore, 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="billiyond-${goal ? 'goal' : filters.start || 'all'}-to-${filters.end || today()}.xlsx"` }
    });
  }
  const receiptPath = /^\/api\/receipts\/([a-zA-Z0-9-]{1,80})$/.exec(path);
  if (receiptPath) {
    if (method === 'POST') return saveReceipt(req, env, db, receiptPath[1]);
    const { book } = await readBook(db);
    const receipt = find(book.transactions, receiptPath[1])?.receipt;
    if (method === 'GET' && receipt) {
      const file = await env.RECEIPTS?.get(receipt.key, 'stream');
      if (!file) return new Response('Receipt is not available yet. Retry after it syncs.', { status: 404, headers: { ...noStore, 'Content-Type': 'text/plain' } });
      return new Response(file, { headers: { ...noStore, 'Content-Type': receipt.type, 'Content-Disposition': 'inline; filename="' + receipt.name + '"', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" } });
    }
  }
  return fail('Page not found.', 404);
}

export default {
  async fetch(req, env) {
    let res;
    try {
      res = await handle(req, env);
    } catch (error) {
      if (error.name === 'SyntaxError') res = fail('Enter valid data.');
      else res = fail(error.status ? error.message : 'Billiyond is temporarily unavailable. Try again.', error.status || 500);
    }
    const headers = new Headers(res.headers);
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Referrer-Policy', 'no-referrer');
    headers.set('X-Frame-Options', 'DENY');
    if (!headers.has('Content-Security-Policy')) headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    return new Response(res.body, { status: res.status, headers });
  }
};
