import { DatabaseSync } from 'node:sqlite';
import { readFile } from 'node:fs/promises';
import { recordsOf } from '../server/worker.js';

export async function localDB(path = ':memory:', book = null) {
  const sqlite = new DatabaseSync(path);
  sqlite.exec(await readFile(new URL('../migrations/0001_initial.sql', import.meta.url), 'utf8'));
  if (book) {
    const seed = sqlite.prepare('INSERT INTO records (section, id, data) VALUES (?, ?, ?)');
    for (const { section, id, data } of recordsOf(book)) seed.run(section, id, data);
  }
  function statement(sql, params) {
    const query = () => sqlite.prepare(sql);
    const execute = () => /^SELECT/i.test(sql) ? { results: query().all(...params) } : { meta: { changes: query().run(...params).changes } };
    return {
      async first() { return query().get(...params) || null; },
      async run() { return execute(); },
      async all() { return execute(); },
      execute
    };
  }
  return {
    prepare(sql) {
      return { bind: (...params) => statement(sql, params), ...statement(sql, []) };
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const result = statements.map(s => s.execute());
        sqlite.exec('COMMIT');
        return result;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    }
  };
}
