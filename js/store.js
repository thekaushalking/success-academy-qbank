// js/store.js — Independent Document Storage (Zero Overwrite Architecture)

const DB_NAME = 'SuccessAcademyQBankDB';
const DB_VERSION = 1;

const STORES = {
  SYLLABUS: 'syllabus',     // Classes, Subjects, Chapters
  QUESTIONS: 'questions',   // Independent question records
  TEMPLATES: 'templates',   // Custom reusable paper structures
  PAPERS: 'papers',         // Saved paper drafts
  SETTINGS: 'settings'      // Parser profiles & app preferences
};

class HybridStore {
  constructor() {
    this.db = null;
    this.listeners = new Set();
  }

  async init() {
    if (this.db) return this.db;
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORES.SYLLABUS)) {
          db.createObjectStore(STORES.SYLLABUS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORES.QUESTIONS)) {
          const qStore = db.createObjectStore(STORES.QUESTIONS, { keyPath: 'id' });
          qStore.createIndex('chapterId', 'chapterId', { unique: false });
          qStore.createIndex('classId', 'classId', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORES.TEMPLATES)) {
          db.createObjectStore(STORES.TEMPLATES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORES.PAPERS)) {
          db.createObjectStore(STORES.PAPERS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
          db.createObjectStore(STORES.SETTINGS, { keyPath: 'id' });
        }
      };

      req.onsuccess = (e) => {
        this.db = e.target.result;
        resolve(this.db);
      };
      req.onerror = (e) => reject(e.target.error);
    });
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify(storeName, action, payload) {
    this.listeners.forEach(fn => fn({ storeName, action, payload }));
  }

  async getAll(storeName) {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async getById(storeName, id) {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  // Saves ONLY one independent record — never overwrites unrelated records
  async putOne(storeName, record) {
    await this.init();
    const item = {
      ...record,
      id: record.id || `${storeName}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      updatedAt: Date.now()
    };
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).put(item);
      req.onsuccess = () => {
        this.notify(storeName, 'put', item);
        resolve(item);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async putMany(storeName, records) {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const saved = [];
      records.forEach((rec, idx) => {
        const item = {
          ...rec,
          id: rec.id || `${storeName}_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          updatedAt: Date.now()
        };
        store.put(item);
        saved.push(item);
      });
      tx.oncomplete = () => {
        this.notify(storeName, 'bulkPut', saved);
        resolve(saved);
      };
      tx.onerror = () => reject(tx.error);
    });
  }

  async deleteOne(storeName, id) {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).delete(id);
      req.onsuccess = () => {
        this.notify(storeName, 'delete', id);
        resolve(true);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async exportFullJSON() {
    const data = {
      exportedAt: new Date().toISOString(),
      app: 'SuccessAcademyQBank',
      syllabus: await this.getAll(STORES.SYLLABUS),
      questions: await this.getAll(STORES.QUESTIONS),
      templates: await this.getAll(STORES.TEMPLATES),
      papers: await this.getAll(STORES.PAPERS),
      settings: await this.getAll(STORES.SETTINGS)
    };
    return JSON.stringify(data, null, 2);
  }

  // Safe Merge Import: merges by unique ID without wiping existing items
  async importMergeJSON(jsonString) {
    const parsed = JSON.parse(jsonString);
    if (parsed.app !== 'SuccessAcademyQBank') {
      throw new Error('Invalid backup file format.');
    }
    let count = 0;
    for (const key of Object.values(STORES)) {
      if (Array.isArray(parsed[key]) && parsed[key].length > 0) {
        await this.putMany(key, parsed[key]);
        count += parsed[key].length;
      }
    }
    return count;
  }
}

export const db = new HybridStore();
export { STORES };