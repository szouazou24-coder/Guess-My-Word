import { db } from "./firebase-config.js";
import { ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

let offset = 0, resolveReady;
const ready = new Promise(r => { resolveReady = r; });
onValue(ref(db, ".info/serverTimeOffset"), s => { offset = s.val() || 0; resolveReady(); });
const readyOrTimeout = Promise.race([ready, new Promise(r => setTimeout(r, 2000))]);
export const serverNow = () => Date.now() + offset;

// Counts down to a server timestamp. onDone fires only if the countdown actually
// ran down in front of the user (not when joining after it already expired).
export function runCountdown(endsAt, onTick, onDone) {
  let id = null, dead = false;
  readyOrTimeout.then(() => {
    if (dead) return;
    const startLeft = endsAt - serverNow();
    const tick = () => {
      const left = Math.max(0, endsAt - serverNow());
      onTick(left);
      if (left <= 0) { clearInterval(id); if (startLeft > 0 && !dead && onDone) onDone(); }
    };
    id = setInterval(tick, 100); tick();
  });
  return () => { dead = true; clearInterval(id); };
}
