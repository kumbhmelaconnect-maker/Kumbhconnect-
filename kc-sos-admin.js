/* Read-only SOS log for admins. This app does not dispatch alerts to any authority; it only records that the SOS screen was used, for the Administration's own awareness. */
(function () {
  const box = document.getElementById('kc-more');
  if (!box || typeof db === 'undefined') return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const btn = (text, fn, cls) => { const b = el('button', cls || 'kc-art-btn', text); b.type = 'button'; b.onclick = fn; return b; };
  let panel, list;

  async function load() {
    list.textContent = 'लोड होत आहे…';
    try {
      const snap = await db.collection('kc_sos_log').orderBy('createdAt', 'desc').limit(100).get();
      list.textContent = snap.size ? '' : 'अजून SOS नोंद नाही.';
      const count = {};
      snap.forEach(d => { count[d.data().category] = (count[d.data().category] || 0) + 1; });
      list.append(el('p', 'kc-art', 'शेवटच्या १०० मधील श्रेणीनुसार संख्या:\n' + Object.entries(count).map(([k, n]) => `${k}: ${n}`).join(' · ')));
      snap.forEach(d => {
        const r = d.data(), c = el('div', 'kc-art');
        const loc = r.hasGps ? `https://maps.google.com/?q=${r.lat},${r.lng}` : 'GPS उपलब्ध नव्हते';
        c.append(el('p', '', `${r.category}\n${r.createdAt ? r.createdAt.toDate().toLocaleString('mr-IN') : ''}`));
        if (r.hasGps) { const a = el('a', '', 'नकाशावर पाहा'); a.href = loc; a.target = '_blank'; c.append(a); } else c.append(el('p', '', loc));
        list.append(c);
      });
    } catch (_) { list.textContent = 'SOS नोंदी लोड झाल्या नाहीत.'; }
  }

  const entry = btn('🆘 SOS नोंदी (Admin)', () => {
    if (!panel) {
      panel = el('div', 'kc-art-panel'); list = el('div');
      panel.append(btn('← मागे', () => { panel.hidden = true; }), el('h2', '', 'SOS नोंदी'),
        el('p', '', 'ही फक्त app मधली नोंद आहे. कोणालाही आपोआप सूचना पाठवली जात नाही.'), list);
      document.body.appendChild(panel);
    }
    panel.hidden = false; load();
  }, 'btn-outline');
  entry.hidden = true; box.append(entry);
  auth.onAuthStateChanged(async u => {
    entry.hidden = true;
    if (!u) return;
    try { const r = (await db.collection('mc_roles').doc(u.uid).get()).data(); entry.hidden = !(r && r.role === 'admin' && r.active === true); } catch (_) {}
  });
})();
