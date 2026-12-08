// 1) PASTE YOUR firebaseConfig VALUES BELOW (Firebase console > Project settings > Your apps)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged, GoogleAuthProvider, signInWithPopup } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

export const firebaseConfig = {
  apiKey: "AIzaSyCNAXIG8vFh6m1TOPOgFo_q7GkjjVsk-uQ",
  authDomain: "mine-63842.firebaseapp.com",
  databaseURL: "https://mine-63842-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "mine-63842",
  appId: "1:435454515414:web:714a375efb21056b431177"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);

export const waitForUser = () => new Promise(res => { const off = onAuthStateChanged(auth, u => { off(); res(u); }); });
export async function studentAuth() { return (await waitForUser()) || (await signInAnonymously(auth)).user; }
export async function teacherSignIn() { return (await signInWithPopup(auth, new GoogleAuthProvider())).user; }

// Visible warning if the config was not edited yet
if (firebaseConfig.apiKey.startsWith("PASTE") || firebaseConfig.databaseURL.includes("PASTE")) {
  addEventListener("DOMContentLoaded", () => {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;top:0;left:0;right:0;background:#ef4444;color:#fff;padding:12px;font:700 16px system-ui;text-align:center;z-index:99";
    d.textContent = "Firebase is not configured yet. Edit js/firebase-config.js and paste your config.";
    document.body.prepend(d);
  });
}
