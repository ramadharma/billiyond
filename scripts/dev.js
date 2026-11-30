import { Readable } from 'node:stream';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import worker from '../server/worker.js';
import { localDB } from './local-db.js';
import { demoBook } from './demo.js';

export async function localApi() {
  const pin = process.env.BILLIYOND_PIN ?? process.env.MOONY_PIN;
  const demo = !pin;
  const store = resolve(!existsSync('.billiyond') && existsSync('.moony') ? '.moony' : '.billiyond');
  if (!demo) await mkdir(resolve(store, 'receipts'), { recursive: true });
  const DB = await localDB(demo ? ':memory:' : resolve(store, 'local.db'), demo ? demoBook() : null);
  const demoFiles = new Map();
  const env = {
    DB, LOCAL_DEMO: demo, BILLIYOND_PIN: pin, SESSION_KEY: process.env.SESSION_KEY, COINGECKO_KEY: process.env.COINGECKO_KEY,
    BILLIYOND_SHORTCUT_KEY: process.env.BILLIYOND_SHORTCUT_KEY,
    RECEIPTS: {
      async put(key, stream) {
        const bytes = await new Response(stream).arrayBuffer();
        if (demo) demoFiles.set(key, bytes);
        else await writeFile(resolve(store, 'receipts', key), Buffer.from(bytes));
      },
      async get(key) {
        if (demo) return demoFiles.get(key) || null;
        try {
          return await readFile(resolve(store, 'receipts', key));
        } catch {
          return null;
        }
      },
      async delete(key) {
        if (demo) demoFiles.delete(key);
        else await unlink(resolve(store, 'receipts', key));
      }
    }
  };

  return async (req, res, next) => {
    if (!req.url.startsWith('/api/')) return next();
    try {
      const init = { method: req.method, headers: req.headers };
      if (req.method !== 'GET' && req.method !== 'HEAD') Object.assign(init, { body: Readable.toWeb(req), duplex: 'half' });
      const url = new URL(req.url, `http://127.0.0.1:${req.socket.localPort}`);
      const response = await worker.fetch(new Request(url, init), env);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      if (response.body && req.method !== 'HEAD') Readable.fromWeb(response.body).pipe(res);
      else res.end();
    } catch {
      res.writeHead(500);
      res.end('Billiyond could not load.');
    }
  };
}
