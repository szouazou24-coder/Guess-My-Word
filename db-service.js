import { db } from "./firebase-config.js";
import { ref, get, set, update, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { pickNext, makeChoices } from "./deck-logic.js";

export const sref = (pin, path = "") => ref(db, `sessions/${pin}${path ? "/" + path : ""}`);
export const listen = (pin, path, cb) => onValue(sref(pin, path), s => cb(s.val()));
// Firebase may return sequential numeric keys as an ARRAY (with null holes). Always normalise.
export const toMap = v => Object.fromEntries(Object.entries(v || {}).filter(([, x]) => x != null));

export async function createSession(uid) {
  let last;
  for (let i = 0; i < 5; i++) {
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    try { await set(sref(pin, "meta"), { teacherUid: uid, createdAt: Date.now() }); return pin; }
    catch (e) { last = e; }
  }
  throw last;
}
export async function loadRoster(pin) {
  const data = await (await fetch("data/roster-sample.json")).json();
  const roster = {};
  data.students.forEach(s => { roster[s.studentNumber] = { name: s.name }; });
  await set(sref(pin, "roster"), roster);
}
export async function getMeta(pin) { const s = await get(sref(pin, "meta")); return s.exists() ? s.val() : null; }
export async function getRosterName(pin, n) { const s = await get(sref(pin, `roster/${n}`)); return s.exists() ? s.val().name : null; }
export const setState = (pin, state) => set(sref(pin, "state"), state);
export const endSession = pin => set(sref(pin, "meta/endedAt"), Date.now());

// ---- Locked seats: one iPad = one student number, for the whole session ----
export async function getMySeat(pin, uid) { const s = await get(sref(pin, `players/${uid}`)); return s.exists() ? String(s.val()) : null; }
export const claimSeat = (pin, n, uid) => update(sref(pin), { [`seats/${n}`]: uid, [`players/${uid}`]: String(n) });
export const releaseSeat = (pin, n, uid) => update(sref(pin), { [`seats/${n}`]: null, [`players/${uid}`]: null }); // teacher only

// ---- No-repeat word deck (remembered per teacher, across sessions) ----
export async function drawWord(uid) {
  const entries = (await (await fetch("data/vocabulary.json")).json()).entries;
  const r = ref(db, `teachers/${uid}/deck`);
  const d = (await get(r)).val() || {};
  const { entry, used, reset } = pickNext(entries, Object.keys(d.used || {}), d.lastCat, d.lastId);
  await set(r, { used: Object.fromEntries(used.map(i => [i, true])), lastCat: entry.cat, lastId: entry.id });
  return { entry, ...makeChoices(entry), reset, usedCount: used.length, total: entries.length };
}
export const resetDeck = uid => set(ref(db, `teachers/${uid}/deck`), null);
