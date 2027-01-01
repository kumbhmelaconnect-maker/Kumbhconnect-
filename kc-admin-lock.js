/* Admin unlock via phone fingerprint/face, with password fallback. Permission is asked only for the account's owner. */
(function () {
  const C = window.Capacitor, B = C && C.Plugins && C.Plugins.BiometricAuth;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const btn = (text, fn, cls) => { const b = el('button', cls || 'kc-art-btn', text); b.type = 'button'; b.onclick = fn; return b; };
  let locked = false;

  async function isAdmin() { try { const r = (await db.collection('mc_roles').doc(auth.currentUser.uid).get()).data(); return !!r && r.role === 'admin' && r.active === true; } catch (_) { return false; } }

  // Every admin account must unlock with this device's fingerprint/face before it can be used.
  // This is a device check, not an account check: it does not replace the email + password login.
  async function unlockGate() {
    if (!(await isAdmin())) return;
    locked = true;
    const box = el('div', 'kc-up'), card = el('div', 'kc-up-box');
    card.append(el('div', 'kc-up-title', '🔒 Administration Lock'), el('p', '', 'सुरू ठेवण्यासाठी तुमची ओळख पटवा.'),
      btn('🔓 Fingerprint / Face ने उघडा', unlock));
    box.append(card); document.body.appendChild(box);
    async function unlock() {
      try {
        await B.authenticate({ reason: 'KumbhConnect Administration', cancelTitle: 'रद्द करा', allowDeviceCredential: true });
        box.remove(); locked = false;
      } catch (_) { /* stays locked until it succeeds */ }
    }
  }

  function noticeUi() {
    const box = document.getElementById('kc-more');
    if (box) box.append(el('p', 'kc-art', '🔒 हे Administration खाते आहे. प्रत्येक वेळी Fingerprint/Face ने ओळख पटवावी लागेल.'));
  }

  if (C && C.isNativePlatform() && B) {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) unlockGate(); });
    auth.onAuthStateChanged(async u => {
      if (!u) return;
      try { const r = (await db.collection('mc_roles').doc(u.uid).get()).data(); if (r && r.role === 'admin' && r.active === true) { unlockGate(); noticeUi(); } } catch (_) {}
    });
  }
})();
