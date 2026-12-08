import { studentAuth } from "./firebase-config.js";
import { getMeta, getRosterName, getMySeat, claimSeat, listen } from "./db-service.js";
import { runCountdown } from "./timer-sync.js";

const $ = id => document.getElementById(id);
const MAX_AGE = 12 * 3600 * 1000;
let ctx = null, stop = null;

const withTimeout = (p, ms = 10000) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error("Network is slow. Please try again.")), ms))]);
const normNum = v => { const n = parseInt(v, 10); return Number.isInteger(n) && n >= 1 && n <= 99 ? String(n) : null; };
const err = m => { $("err").textContent = m; };
const isFresh = m => m && !m.endedAt && Date.now() - m.createdAt < MAX_AGE;
// Only the TEACHER can end a session or release a seat. The student has no leave button.
function kick(m) { localStorage.removeItem("gmw_student"); sessionStorage.setItem("gmw_msg", m); location.reload(); }

function unlockAudio() { // iPad Safari only allows sound after a tap
  try { const A = window.AudioContext || window.webkitAudioContext; ctx = ctx || new A(); if (ctx.state !== "running") ctx.resume(); }
  catch (e) { console.error(e); }
}
function beep() {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = 880; g.gain.value = 0.2; o.connect(g); g.connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime + 0.4);
}

$("pin").value = new URLSearchParams(location.search).get("pin") || "";
const flash = sessionStorage.getItem("gmw_msg"); if (flash) { err(flash); sessionStorage.removeItem("gmw_msg"); }

$("btnFind").onclick = async () => {
  err("");
  const pin = $("pin").value.trim(), typed = normNum($("num").value.trim());
  if (!/^\d{6}$/.test(pin) || !typed) return err("Check your PIN (6 digits) and student number.");
  try {
    await withTimeout((async () => {
      const user = await studentAuth();
      const m = await getMeta(pin);
      if (!m) throw new Error("Game not found. Check the PIN.");
      if (m.endedAt) throw new Error("This game has ended.");
      const mine = await getMySeat(pin, user.uid); // this iPad may already own a seat
      const n = mine || typed;
      const name = await getRosterName(pin, n);
      if (!name) throw new Error("Student number not found.");
      $("note").textContent = mine && mine !== typed ? `This iPad is already registered as #${mine}.` : "";
      $("who").textContent = `#${n} ${name}`; $("who").dataset.pin = pin; $("who").dataset.n = n;
      $("confirm").classList.remove("hidden");
    })());
  } catch (e) { err(e.message); }
};

async function join(pin, n) {
  const user = await studentAuth();
  try { await withTimeout(claimSeat(pin, n, user.uid)); }
  catch (e) { throw new Error(/permission/i.test(e.message) ? "SEAT_TAKEN" : e.message); }
  const name = await getRosterName(pin, n);
  localStorage.setItem("gmw_student", JSON.stringify({ pin, n }));
  $("joinForm").classList.add("hidden"); $("game").classList.remove("hidden");
  $("me").textContent = `#${n} ${name}`;
  listen(pin, `seats/${n}`, v => { if (v !== user.uid) kick("Your seat was released by the teacher. Please join again."); });
  listen(pin, "meta/endedAt", v => { if (v) kick("The teacher ended this game."); });
  listen(pin, "state", st => {
    if (stop) stop();
    if (st && st.status === "speaking") {
      stop = runCountdown(st.endsAt, ms => { $("status").textContent = ms > 0 ? "GO!" : "Time's up!"; $("timer").textContent = Math.ceil(ms / 1000); }, beep);
    } else { $("status").textContent = "Waiting for the teacher…"; $("timer").textContent = "—"; }
  });
}

$("btnJoin").onclick = async () => {
  unlockAudio(); beep(); err("");
  try { await join($("who").dataset.pin, $("who").dataset.n); }
  catch (e) { err(e.message === "SEAT_TAKEN" ? "That number is already taken by another iPad. Ask your teacher." : "Join failed: " + e.message); }
};
$("btnSound").onclick = () => { unlockAudio(); beep(); };

(async () => { // automatic rejoin after refresh / Safari reload
  const saved = JSON.parse(localStorage.getItem("gmw_student") || "null");
  if (!saved) return;
  try {
    await studentAuth();
    const m = await withTimeout(getMeta(saved.pin));
    if (!isFresh(m)) { localStorage.removeItem("gmw_student"); return; }
    await join(saved.pin, saved.n);
  } catch (e) {
    if (e.message === "SEAT_TAKEN") { localStorage.removeItem("gmw_student"); err("Your seat is no longer yours. Ask your teacher."); }
    else err("Could not rejoin: " + e.message + " Enter your PIN again.");
  }
})();
