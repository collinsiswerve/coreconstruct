const databaseName = 'coreconstruct-pages-demo-files';

type StoredFile = { id: string; file: File; projectId?: string; category?: string; contentType?: string };

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function openDemoFiles(suffix = '') {
  let database: IDBDatabase | undefined;
  const files = new Map<string, string>();
  const records = new Map<string, StoredFile>();

  try {
    const request = indexedDB.open(databaseName + suffix, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('files', { keyPath: 'id' });
    database = await requestResult(request);
    const saved = await requestResult<StoredFile[]>(database.transaction('files').objectStore('files').getAll());
    for (const record of saved) { files.set(record.id, URL.createObjectURL(record.file)); records.set(record.id, record); }
  } catch {
    database = undefined;
  }

  return {
    href: (id: string) => files.get(id),
    get: (id: string) => records.get(id),
    async add(id: string, file: File, metadata: Omit<StoredFile, 'id' | 'file'> = {}) {
      if (!database) throw new Error('File storage is unavailable in this browser.');
      const record = { id, file, ...metadata };
      await requestResult(database.transaction('files', 'readwrite').objectStore('files').put(record));
      records.set(id, record);
      files.set(id, URL.createObjectURL(file));
    },
    async clear() {
      if (database) {
        await requestResult(database.transaction('files', 'readwrite').objectStore('files').clear());
      }
      for (const href of files.values()) URL.revokeObjectURL(href);
      files.clear();
      records.clear();
    },
  };
}
