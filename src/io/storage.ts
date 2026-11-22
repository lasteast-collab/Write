import type { LWDocument } from '../state/types'

/** Local document library in IndexedDB: documents, version snapshots and session recovery. */
const DB = 'lasteast-write'
let dbp: Promise<IDBDatabase> | null = null

function db(): Promise<IDBDatabase> {
  if (dbp) return dbp
  dbp = new Promise((res, rej) => {
    try {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => {
        const d = r.result
        d.createObjectStore('docs', { keyPath: 'id' })
        const v = d.createObjectStore('versions', { keyPath: 'vid', autoIncrement: true })
        v.createIndex('docId', 'docId')
        d.createObjectStore('meta')
      }
      r.onsuccess = () => res(r.result)
      r.onerror = () => rej(r.error)
    } catch (e) { rej(e) }
  })
  return dbp
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
}
async function store(name: string, mode: IDBTransactionMode = 'readonly') {
  return (await db()).transaction(name, mode).objectStore(name)
}

export interface DocMeta { id: string; title: string; modified: number; created: number; dir: string }

export const library = {
  async save(doc: LWDocument) { await req((await store('docs', 'readwrite')).put(doc)) },
  async get(id: string): Promise<LWDocument | undefined> { return req((await store('docs')).get(id)) },
  async remove(id: string) {
    await req((await store('docs', 'readwrite')).delete(id))
    const vs = await library.versions(id)
    const s = await store('versions', 'readwrite')
    for (const v of vs) s.delete(v.vid)
  },
  async list(): Promise<DocMeta[]> {
    const all = (await req((await store('docs')).getAll())) as LWDocument[]
    return all.map((d) => ({ id: d.id, title: d.title, modified: d.modified, created: d.created, dir: d.settings.defaultDir }))
      .sort((a, b) => b.modified - a.modified)
  },
  async addVersion(doc: LWDocument) {
    await req((await store('versions', 'readwrite')).add({ docId: doc.id, at: Date.now(), doc }))
    const vs = await library.versions(doc.id)
    if (vs.length > 20) {
      const s = await store('versions', 'readwrite')
      vs.slice(20).forEach((v) => s.delete(v.vid))
    }
  },
  async versions(docId: string): Promise<{ vid: number; at: number; doc: LWDocument }[]> {
    const s = await store('versions')
    const all = await req(s.index('docId').getAll(docId))
    return (all as any[]).sort((a, b) => b.at - a.at)
  },
  async setMeta(key: string, value: any) { await req((await store('meta', 'readwrite')).put(value, key)) },
  async getMeta<T = any>(key: string): Promise<T | undefined> { return req((await store('meta')).get(key)) },
}
