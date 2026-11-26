'use strict';
/* Kleine Hülle um IndexedDB (gleiches Muster wie in der Lernapp). Stores:
   workouts  {id, date (ISO), durationMin, title, planId, notes,
              entries[{exerciseId, rpe, sets[{kg, reps}] (Kraft) | minutes, km (Ausdauer/Mobility)}], created, updated}
   plans     {id, name, notes, items[{exerciseId, sets, reps (Text), minutes}], created, updated}
   exercises {id "c-…", name, type, p[], s[], unit, bw, created, updated}   ← nur eigene Übungen, Katalog steht in data.js
   deleted   {id "store:ref", store, ref, deleted}                          ← Löschvermerke für den Abgleich Handy ↔ PC */
const DB = (() => {
  const NAME = 'trainingsapp';
  const VERSION = 1;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const r = indexedDB.open(NAME, VERSION);
      r.onupgradeneeded = () => {
        const d = r.result;
        const has = n => d.objectStoreNames.contains(n);
        if (!has('workouts')) d.createObjectStore('workouts', { keyPath: 'id' });
        if (!has('plans')) d.createObjectStore('plans', { keyPath: 'id' });
        if (!has('exercises')) d.createObjectStore('exercises', { keyPath: 'id' });
        if (!has('deleted')) d.createObjectStore('deleted', { keyPath: 'id' });
      };
      r.onblocked = () => alert('Die Trainingsapp ist noch in einem anderen Tab geöffnet. Bitte den anderen Tab schließen und diese Seite neu laden.');
      r.onsuccess = () => {
        const db = r.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      r.onerror = () => reject(r.error);
    });
    return dbPromise;
  }

  const req = r => new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  const done = tx => new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transaktion abgebrochen'));
  });
  async function store(name, mode = 'readonly') {
    return (await open()).transaction(name, mode).objectStore(name);
  }

  return {
    async all(name) { return req((await store(name)).getAll()); },
    async get(name, id) { return req((await store(name)).get(id)); },
    async put(name, obj) { return req((await store(name, 'readwrite')).put(obj)); },
    async del(name, id) { return req((await store(name, 'readwrite')).delete(id)); },
    async clear(name) { return req((await store(name, 'readwrite')).clear()); },
    async putMany(name, objs) {
      const tx = (await open()).transaction(name, 'readwrite');
      const s = tx.objectStore(name);
      objs.forEach(o => s.put(o));
      return done(tx);
    },
  };
})();
