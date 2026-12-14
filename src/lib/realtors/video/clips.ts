// Shutap for Realtors, the video product (Dec 5 2026, slice 3): the shots an
// agent has filmed are kept on their own phone as they are filmed, so a
// phone call, a closed tab or a dead battery does not lose a tour that is
// seven shots in. Browser only. Nothing here leaves the phone; the shots are
// removed when the video is done, and anything older than a week is cleared.
//
// Every function fails soft: a phone that will not keep them (private
// browsing, no room left) still films, it just cannot bring shots back.
const DB = 'shutap_rv_clips'
const STORE = 'clips'
const KEEP_MS = 7 * 24 * 60 * 60 * 1000

type Row = { id: string; key: string; i: number; type: string; bytes: ArrayBuffer; at: number }

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const idb = (globalThis as any).indexedDB as IDBFactory | undefined
    if (!idb) { reject(new Error('no storage')); return }
    const req = idb.open(DB, 1)
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' }) }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('storage would not open'))
  })
}

function run<T>(db: IDBDatabase, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    let req: IDBRequest<T> | void
    try { req = work(tx.objectStore(STORE)) } catch (e) { reject(e); return }
    tx.oncomplete = () => resolve(req ? req.result : undefined)
    tx.onerror = () => reject(tx.error ?? new Error('storage failed'))
    tx.onabort = () => reject(tx.error ?? new Error('storage stopped'))
  })
}

/** Keep shot `i` of the script named `key`. False when the phone would not. */
export async function keepClip(key: string, i: number, blob: Blob): Promise<boolean> {
  try {
    // kept as plain bytes: older iPhones lose a Blob put into storage
    const bytes = await blob.arrayBuffer()
    const db = await open()
    try { await run(db, 'readwrite', (s) => s.put({ id: `${key}:${i}`, key, i, type: blob.type, bytes, at: Date.now() } satisfies Row)) } finally { db.close() }
    return true
  } catch { return false }
}

/** The kept shots of the script named `key`, by shot number (null where
 *  there is none). Also clears anything older than a week. */
export async function keptClips(key: string, shots: number): Promise<(Blob | null)[]> {
  const out: (Blob | null)[] = Array.from({ length: shots }, () => null)
  try {
    const db = await open()
    try {
      const rows = ((await run(db, 'readonly', (s) => s.getAll() as IDBRequest<Row[]>)) ?? []) as Row[]
      const old = rows.filter((r) => Date.now() - r.at > KEEP_MS).map((r) => r.id)
      for (const r of rows) if (r.key === key && r.i >= 0 && r.i < shots && r.bytes?.byteLength) out[r.i] = new Blob([r.bytes], { type: r.type })
      if (old.length) await run(db, 'readwrite', (s) => { for (const id of old) s.delete(id) }).catch(() => {})
    } finally { db.close() }
  } catch { /* nothing kept */ }
  return out
}

/** Forget shot `i` alone (Dec 14 2026: any shot can be deleted or filmed
 *  again; the others stay). */
export async function dropClip(key: string, i: number): Promise<void> {
  try {
    const db = await open()
    try { await run(db, 'readwrite', (s) => s.delete(`${key}:${i}`)) } finally { db.close() }
  } catch { /* nothing to forget */ }
}

/** Forget shot `i` and every shot after it, or all of them. */
export async function dropClips(key: string, from = 0): Promise<void> {
  try {
    const db = await open()
    try {
      const rows = ((await run(db, 'readonly', (s) => s.getAll() as IDBRequest<Row[]>)) ?? []) as Row[]
      const gone = rows.filter((r) => r.key === key && r.i >= from).map((r) => r.id)
      if (gone.length) await run(db, 'readwrite', (s) => { for (const id of gone) s.delete(id) })
    } finally { db.close() }
  } catch { /* nothing to forget */ }
}
