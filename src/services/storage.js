export const DATA_KEY = 'uv_shared_v2';
export function readJSON(storage, key, fallback = null) {
  try { const value = storage.getItem(key); return value === null ? fallback : JSON.parse(value); }
  catch { return fallback; }
}
export function saveJSON(storage, key, value) {
  storage.setItem(key, JSON.stringify(value));
}
export function initialize(storage, seed) {
  const raw = storage.getItem(DATA_KEY);
  if (raw !== null) {
    const stored = readJSON(storage, DATA_KEY);
    if (!stored || stored.version !== 2 || !stored.data) throw new Error('Shared storage needs manual recovery; existing value preserved.');
    return stored.data;
  }
  saveJSON(storage, DATA_KEY, { version: 2, data: seed });
  return seed;
}
