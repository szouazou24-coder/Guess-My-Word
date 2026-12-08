// Pure logic (no Firebase) so it can be tested on its own.
export function shuffle(a) {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

// Picks a word that has NOT been used yet. When every word has been used, the deck restarts,
// but the first word of the new cycle is never the same as the last word of the old one.
// It also avoids the same category twice in a row when possible.
export function pickNext(entries, usedIds, lastCat, lastId) {
  let used = usedIds, reset = false;
  let pool = entries.filter(e => !used.includes(e.id));
  if (!pool.length) { used = []; reset = true; pool = entries.filter(e => e.id !== lastId); if (!pool.length) pool = entries.slice(); }
  let cand = pool.filter(e => e.cat !== lastCat);
  if (!cand.length) cand = pool;
  const entry = cand[Math.floor(Math.random() * cand.length)];
  return { entry, used: [...used, entry.id], reset };
}

export function makeChoices(entry) {
  const options = shuffle([entry.word, ...entry.wrong]);
  return { options, correctIndex: options.indexOf(entry.word) };
}
