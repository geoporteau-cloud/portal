/*
 * Failed-attempt limiter, kept in memory. Enough for a single Node server (the planned hosting);
 * with several instances or serverless, move the counts to the database.
 */
const WINDOW = 15 * 60 * 1000;
const hits = globalThis._gicHits || (globalThis._gicHits = new Map());

const current = (key) => {
  const h = hits.get(key);
  if (h && h.until < Date.now()) hits.delete(key);
  return hits.get(key);
};

export const tooMany = (key, max = 10) => (current(key)?.count || 0) >= max;
export const hit = (key) => {
  const h = current(key) || { count: 0, until: Date.now() + WINDOW };
  h.count++;
  hits.set(key, h);
};
export const clear = (key) => hits.delete(key);
