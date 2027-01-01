/* Department view (NMC / Police / Kumbh Mela Authority). Each dept account only sees what their deptId grants. */
(function () {
  const box = document.getElementById('kc-more');
  if (!box || typeof db === 'undefined') return;
  const DEPTS = { nmc: 'नाशिक महानगरपालिका', police: 'पोलीस विभाग', kma: 'कुंभमेळा प्राधिकरण' };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const btn = (text, fn, cls) => { const b = el('button', cls || 'kc-art-btn', text); b.type = 'button'; b.onclick = fn; return b; };
  let panel, list, deptId;

  async function load() {
    list.textContent = 'लोड होत आहे…';
    try {
      const sections = [];
      if (deptId === 'police') {
        const sos = await db.collection('kc_sos_log').orderBy('createdAt', 'desc').limit(50).get();
        sections.push(['🆘 SOS नोंदी (गेल्या ५०)', sos.docs.map(d => {
          const r = d.data();
          return `${r.category} · ${r.createdAt ? r.createdAt.toDate().toLocaleString('mr-IN') : ''}${r.hasGps ? ' · GPS उपलब्ध' : ''}`;
        })]);
      }
      const rep = await db.collection('kc_reports').where('status', '==', 'open').limit(30).get();
      sections.push(['🚩 Open Reports', rep.docs.map(d => { const r = d.data(); return `${r.type} · ${r.reason}\n${r.excerpt || ''}`; })]);
      list.textContent = '';
      sections.forEach(([title, rows]) => {
        list.append(el('h3', '', title));
        list.append(el('p', 'kc-art', rows.length ? rows.join('\n\n') : 'सध्या काही नाही.'));
      });
    } catch (_) { list.textContent = 'माहिती लोड झाली नाही. विभागाचे role तपासा.'; }
  }

  function open() {
    if (!panel) {
      panel = el('div', 'kc-art-panel'); list = el('div');
      panel.append(btn('← मागे', () => { panel.hidden = true; }), el('h2', '', DEPTS[deptId] || 'विभाग'), list);
      document.body.appendChild(panel);
    }
    panel.hidden = false; load();
  }

  const entry = btn('🏛️ विभागीय माहिती (Dept)', open, 'btn-outline');
  entry.hidden = true; box.append(entry);
  auth.onAuthStateChanged(async u => {
    entry.hidden = true; deptId = null;
    if (!u) return;
    try {
      const r = (await db.collection('mc_roles').doc(u.uid).get()).data();
      if (r && r.role === 'dept' && r.active === true && DEPTS[r.deptId]) { deptId = r.deptId; entry.hidden = false; }
    } catch (_) {}
  });
})();
