// Storage: two Postgres tables (items, folders), each row = id + a JSON document.
// Uses Neon (Vercel Marketplace → Neon sets DATABASE_URL). Without DATABASE_URL, falls back
// to an in-memory store for local testing only — data disappears when the process restarts.
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { HttpError } from './http.js';

let sqlPromise = null;
let schemaReady = null;

async function getSql() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) return null;
  if (!sqlPromise) sqlPromise = import('@neondatabase/serverless').then((m) => m.neon(url));
  return sqlPromise;
}

const toRow = (r) => (r ? { ...r.data, id: r.id, createdAt: Number(r.created_at) } : null);
export const newId = () => randomUUID();

function pg(sql) {
  // Table names can't be parameters, so each query is written out per table.
  const q = {
    items: {
      list: () => sql`select id, data, created_at from items order by created_at desc limit 5000`,
      get: (id) => sql`select id, data, created_at from items where id = ${id}`,
      insert: (id, d, c) => sql`insert into items (id, data, created_at) values (${id}, ${d}::jsonb, ${c}) on conflict (id) do nothing returning id, data, created_at`,
      patch: (id, d) => sql`update items set data = data || ${d}::jsonb where id = ${id} returning id, data, created_at`,
      del: (id) => sql`delete from items where id = ${id} returning id, data, created_at`,
      count: () => sql`select count(*)::int as n from items`,
    },
    folders: {
      list: () => sql`select id, data, created_at from folders order by created_at asc limit 2000`,
      get: (id) => sql`select id, data, created_at from folders where id = ${id}`,
      insert: (id, d, c) => sql`insert into folders (id, data, created_at) values (${id}, ${d}::jsonb, ${c}) on conflict (id) do nothing returning id, data, created_at`,
      patch: (id, d) => sql`update folders set data = data || ${d}::jsonb where id = ${id} returning id, data, created_at`,
      del: (id) => sql`delete from folders where id = ${id} returning id, data, created_at`,
      count: () => sql`select count(*)::int as n from folders`,
    },
  };
  const t = (name) => {
    if (!q[name]) throw new Error('Unknown table');
    return q[name];
  };
  return {
    async list(name) { return (await t(name).list()).map(toRow).filter((r) => !r.id.startsWith('__')); },
    async get(name, id) { return toRow((await t(name).get(id))[0]); },
    async insert(name, doc) {
      const { id = newId(), createdAt = Date.now(), ...data } = doc;
      const rows = await t(name).insert(id, JSON.stringify(data), createdAt);
      return toRow(rows[0]) || this.get(name, id);
    },
    async patch(name, id, patch) {
      const { id: _i, createdAt: _c, ...data } = patch;
      return toRow((await t(name).patch(id, JSON.stringify(data)))[0]);
    },
    async remove(name, id) { return toRow((await t(name).del(id))[0]); },
    async count(name) { return (await t(name).count())[0].n; },
  };
}

// Local mode (npm run local) keeps the in-memory store in a JSON file so data survives restarts.
function loadLocalFile() {
  const m = { items: new Map(), folders: new Map() };
  const file = process.env.LOCAL_DATA_FILE;
  if (file && existsSync(file)) {
    try {
      const data = JSON.parse(readFileSync(file, 'utf8'));
      for (const name of ['items', 'folders']) for (const row of data[name] || []) m[name].set(row.id, row);
    } catch (e) {
      console.error('Could not read', file, e.message);
    }
  }
  return m;
}
function saveLocalFile(m) {
  const file = process.env.LOCAL_DATA_FILE;
  if (!file) return;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ items: [...m.items.values()], folders: [...m.folders.values()] }, null, 1));
}

function memory() {
  const g = globalThis;
  g.__libraryMem = g.__libraryMem || loadLocalFile();
  const m = g.__libraryMem;
  const clone = (x) => (x ? JSON.parse(JSON.stringify(x)) : null);
  const saved = (x) => { saveLocalFile(m); return x; };
  return {
    async list(name) {
      const all = [...m[name].values()].filter((r) => !String(r.id).startsWith('__')).map(clone);
      return all.sort((a, b) => (name === 'items' ? b.createdAt - a.createdAt : a.createdAt - b.createdAt));
    },
    async get(name, id) { return clone(m[name].get(id)); },
    async insert(name, doc) {
      const row = { ...doc, id: doc.id || newId(), createdAt: doc.createdAt || Date.now() };
      if (!m[name].has(row.id)) m[name].set(row.id, row);
      return saved(clone(m[name].get(row.id)));
    },
    async patch(name, id, patch) {
      const cur = m[name].get(id);
      if (!cur) return null;
      const { id: _i, createdAt: _c, ...data } = patch;
      m[name].set(id, { ...cur, ...data });
      return saved(clone(m[name].get(id)));
    },
    async remove(name, id) {
      const cur = m[name].get(id);
      m[name].delete(id);
      return saved(clone(cur));
    },
    async count(name) { return m[name].size; },
  };
}

export async function store() {
  const sql = await getSql();
  if (!sql) {
    if (process.env.VERCEL_ENV) throw new HttpError('No database connected yet. In Vercel, open Storage → Create → Neon, then redeploy.', 500);
    return memory();
  }
  if (!schemaReady) {
    schemaReady = (async () => {
      await sql`create table if not exists items (id text primary key, data jsonb not null default '{}'::jsonb, created_at bigint not null)`;
      await sql`create table if not exists folders (id text primary key, data jsonb not null default '{}'::jsonb, created_at bigint not null)`;
    })().catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  await schemaReady;
  return pg(sql);
}

export const hasDatabase = () => Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
