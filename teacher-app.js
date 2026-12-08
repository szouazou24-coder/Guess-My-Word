import { waitForUser, teacherSignIn } from "./firebase-config.js";
import { createSession, loadRoster, getMeta, listen, setState, toMap, releaseSeat, endSession, drawWord, resetDeck } from "./db-service.js";
import { serverNow, runCountdown } from "./timer-sync.js";

const $ = id => document.getElementById(id);
const MAX_AGE = 12 * 3600 * 1000;
let pin = null, uid = null, roster = {}, seats = {}, stop = null;

function drawQR(url) {
  const box = $("qr"); box.innerHTML = "";
  try {
    const q = window.qrcode(0, "M"); q.addData(url); q.make();
    box.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); // trusted, generated locally
  } catch (e) { box.textContent = "QR unavailable. Use the PIN."; console.error(e); }
}

function renderSeats() {
  const g = $("seats"); g.innerHTML = "";
  const nums = Object.keys(roster).sort((a, b) => a - b);
  nums.forEach(n => {
    const d = document.createElement("div");
    d.className = "seat" + (seats[n] ? " in" : "");
    d.textContent = (seats[n] ? "🔒 " : "") + `#${n} ${roster[n].name}`;
    if (seats[n]) {
      d.style.cursor = "pointer"; d.title = "Click to release this seat";
      d.onclick = () => { if (confirm(`Release the seat of #${n} ${roster[n].name}? Their iPad will be sent back to the join screen.`)) releaseSeat(pin, n, seats[n]).catch(e => alert(e.message)); };
    }
    g.appendChild(d);
  });
  $("count").textContent = `${nums.filter(n => seats[n]).length} / ${nums.length} joined (click a 🔒 seat to release it)`;
}

function startSession(p) {
  pin = p; localStorage.setItem("gmw_pin", p);
  $("login").classList.add("hidden"); $("session").classList.remove("hidden");
  $("pin").textContent = p;
  const url = new URL("student.html?pin=" + p, location.href).href;
  $("joinUrl").textContent = url; drawQR(url);
  listen(p, "roster", v => { roster = toMap(v); renderSeats(); });
  listen(p, "seats", v => { seats = toMap(v); renderSeats(); });
  listen(p, "state", st => {
    if (stop) stop();
    if (st && st.status === "speaking") stop = runCountdown(st.endsAt, ms => { $("timer").textContent = Math.ceil(ms / 1000); });
    else $("timer").textContent = "—";
  });
}

$("btnSignIn").onclick = async () => {
  try { uid = (await teacherSignIn()).uid; $("btnSignIn").classList.add("hidden"); $("btnCreate").classList.remove("hidden"); }
  catch (e) { $("err").textContent = "Sign-in failed: " + e.message; }
};
$("btnCreate").onclick = async () => {
  $("btnCreate").disabled = true; $("err").textContent = "";
  try { const p = await createSession(uid); await loadRoster(p); startSession(p); }
  catch (e) { $("err").textContent = "Error: " + (e.message || e); console.error(e); }
  $("btnCreate").disabled = false;
};
$("btnTimer").onclick = () => setState(pin, { status: "speaking", roundId: "test", endsAt: serverNow() + 10000 });
$("btnReset").onclick = () => setState(pin, { status: "idle" });
$("btnNew").onclick = async () => {
  if (!confirm("End this session? All student iPads will be released.")) return;
  try { await endSession(pin); } catch (e) { console.error(e); }
  localStorage.removeItem("gmw_pin"); location.reload();
};
$("btnDraw").onclick = async () => {
  try {
    const r = await drawWord(uid);
    const L = "ABCD";
    $("drawOut").textContent = `${r.entry.word} [${r.entry.cat}] | ${r.options.map((o, i) => L[i] + ": " + o).join("  ")} | correct: ${L[r.correctIndex]} | used ${r.usedCount}/${r.total}` + (r.reset ? " | DECK RESTARTED" : "");
  } catch (e) { $("drawOut").textContent = "Error: " + e.message; }
};
$("btnDeckReset").onclick = async () => { if (confirm("Reset the used-word list?")) { await resetDeck(uid); $("drawOut").textContent = "Word deck reset."; } };

(async () => {
  const u = await waitForUser();
  if (u && !u.isAnonymous) {
    uid = u.uid; $("btnSignIn").classList.add("hidden"); $("btnCreate").classList.remove("hidden");
    const old = localStorage.getItem("gmw_pin");
    if (old) {
      const m = await getMeta(old).catch(() => null);
      if (m && m.teacherUid === uid && !m.endedAt && Date.now() - m.createdAt < MAX_AGE) startSession(old);
    }
  }
})();
