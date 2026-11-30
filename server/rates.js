import { assetKey, dateText, find, ledger, shiftDay, today } from '../public/model.js';

function currentPairs(book) {
  const target = book.settings.currency;
  return [
    ...book.wallets.map(w => [w.currency, target]),
    ...book.assets.flatMap(a => [[a.currency, target], [a.currency, find(book.wallets, a.wallet).currency]]),
    ...book.projects.map(p => [p.currency, target]),
    ...book.debts.map(d => [d.currency, target])
  ];
}

export async function getRates(env, db, book, filters) {
  const requests = new Map();
  const add = (from, to, day = 'latest') => {
    if (from === to) return;
    const key = from + ':' + to;
    if (!requests.has(key)) requests.set(key, new Set());
    requests.get(key).add(day);
  };
  for (const [from, to] of currentPairs(book)) add(from, to);
  if (filters.historical || filters.start || filters.end) {
    const currency = book.settings.currency;
    for (const entry of ledger(book)) {
      if (entry.date < (filters.start || '') || entry.date > (filters.end || '9999') || (filters.wallet && entry.wallet !== filters.wallet && entry.to !== filters.wallet) || (filters.category && entry.category !== filters.category)) continue;
      add(find(book.wallets, entry.wallet).currency, currency, entry.date);
    }
    for (const wallet of book.wallets) {
      if (!filters.wallet || wallet.id === filters.wallet) add(wallet.currency, currency, filters.end || today());
    }
  }
  const result = {};
  const jobs = [];
  for (const [pair, dates] of requests) {
    const [from, to] = pair.split(':');
    if (env.LOCAL_DEMO) {
      const idr = { IDR: 1, USD: 15850, EUR: 17150, SGD: 11900, JPY: 104, GBP: 20100, MYR: 3620 };
      for (const day of dates) if (idr[from] && idr[to]) result[pair + ':' + day] = { rate: (idr[from] / idr[to]).toFixed(12), date: day === 'latest' ? today() : day };
      continue;
    }
    if (dates.has('latest')) jobs.push({ pair, key: pair + ':latest', days: ['latest'], query: '' });
    const days = [...dates].filter(day => day !== 'latest').sort();
    if (days.length) {
      const end = days.at(-1) > today() ? today() : days.at(-1);
      const start = shiftDay(days[0] > end ? end : days[0], -45);
      jobs.push({ pair, key: [pair, start, end].join(':'), days, query: '&from=' + start + '&to=' + end });
    }
  }
  const cached = new Map();
  for (let i = 0; i < jobs.length; i += 90) {
    const keys = jobs.slice(i, i + 90).map(job => job.key);
    const { results } = await db.prepare('SELECT key, data, checked FROM rates WHERE key IN (' + keys.map(() => '?').join(',') + ')').bind(...keys).all();
    for (const row of results) cached.set(row.key, row);
  }
  let calls = 0;
  const writes = [];
  const now = Date.now();
  await Promise.all(jobs.map(async job => {
    const saved = cached.get(job.key);
    let series = saved ? JSON.parse(saved.data) : [];
    const needsRefresh = !saved || now - saved.checked >= (job.query ? 24 : 6) * 60 * 60 * 1000;
    if (needsRefresh && calls < 32) {
      calls++;
      const [from, to] = job.pair.split(':');
      try {
        const res = await fetch('https://api.frankfurter.dev/v2/rates?base=' + from + '&quotes=' + to + job.query, { signal: AbortSignal.timeout(3500) });
        if (!res.ok) throw new Error('Rate provider unavailable');
        const fresh = await res.json();
        if (!Array.isArray(fresh)) throw new Error('Rates unavailable');
        const quotes = fresh.filter(row => Number.isFinite(row.rate) && row.rate > 0)
          .map(row => ({ rate: String(row.rate), date: row.date })).sort((a, b) => a.date.localeCompare(b.date));
        if (quotes.length) {
          series = quotes;
          writes.push([job.key, JSON.stringify(series), now]);
        }
      } catch {
        // Use the saved publication if the provider is temporarily unavailable.
      }
    }
    for (const day of job.days) {
      const row = day === 'latest' ? series.at(-1) : series.findLast(row => row.date <= day);
      if (row) result[job.pair + ':' + day] = row;
    }
  }));
  for (let i = 0; i < writes.length; i += 20) {
    const group = writes.slice(i, i + 20);
    await db.prepare('INSERT INTO rates (key, data, checked) VALUES ' + group.map(() => '(?, ?, ?)').join(',') + ' ON CONFLICT(key) DO UPDATE SET data = excluded.data, checked = excluded.checked')
      .bind(...group.flat()).run().catch(() => {});
  }
  return result;
}

export async function bitcoin(env, db, book, force = false) {
  const holdings = book.assets.filter(a => a.type === 'btc');
  const codes = [...new Set(holdings.map(a => a.currency.toLowerCase()))];
  let message = '';
  if (codes.length && !env.LOCAL_DEMO) {
    const now = Date.now();
    const reserved = env.COINGECKO_KEY && await db.prepare('INSERT INTO gate (name, until, count) VALUES (?, ?, 1) ON CONFLICT(name) DO UPDATE SET until = excluded.until WHERE gate.until <= ? RETURNING until')
      .bind('btc', now + 15 * 60 * 1000, now).first();
    if (reserved) {
      try {
        const endpoint = 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&include_last_updated_at=true&vs_currencies=' + codes.join(',');
        const res = await fetch(endpoint, { headers: { 'x-cg-demo-api-key': env.COINGECKO_KEY }, signal: AbortSignal.timeout(4500) });
        if (!res.ok) throw new Error();
        const { bitcoin: data } = await res.json();
        if (!data?.last_updated_at) throw new Error();
        const quoted = new Date(data.last_updated_at * 1000).toISOString();
        const statement = db.prepare('INSERT INTO rates (key, data, checked) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET data = excluded.data, checked = excluded.checked');
        const writes = codes.filter(code => Number.isFinite(data[code]) && data[code] > 0).map(code => statement.bind('btc:' + code, JSON.stringify({ price: String(data[code]), date: quoted, currency: code.toUpperCase(), source: 'CoinGecko' }), now));
        if (!writes.length) throw new Error();
        await db.batch(writes);
        message = 'Bitcoin price updated · ' + dateText(quoted, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' Jakarta';
      } catch {
        message = 'CoinGecko is unavailable. Showing any saved prices.';
      }
    } else if (force) message = env.COINGECKO_KEY ? 'Bitcoin price was checked recently. Try again in 15 minutes.' : 'CoinGecko is unconfigured.';
    for (const asset of holdings) {
      const cached = await db.prepare('SELECT data FROM rates WHERE key = ?').bind('btc:' + asset.currency.toLowerCase()).first();
      if (cached) book.prices[assetKey(asset)] = JSON.parse(cached.data);
    }
  } else if (force) message = codes.length ? 'Demo Bitcoin price is already loaded.' : 'Add a Bitcoin position to track its price.';
  return message;
}
