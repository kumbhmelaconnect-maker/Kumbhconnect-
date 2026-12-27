/* Admin review of content reports (kc_reports). Access is enforced by the existing Firestore Rules. */
(function () {
  const anchor = document.querySelector('[data-i18n="nearby_places_title"]');
  if (!anchor || typeof db === 'undefined') return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const btn = (text, fn) => { const b = el('button', 'kc-art-btn', text); b.type = 'button'; b.onclick = fn; return b; };
  const fail = () => alert('बदल झाला नाही.');
  let panel, list;

  function card(id, r) {
    const c = el('div', 'kc-art');
    c.append(el('h3', '', `${r.type} · ${r.reason}`), el('p', '', `${r.excerpt || ''}${r.note ? '\nटीप: ' + r.note : ''}`), el('small', '', `पान: ${r.page || '-'} · ID: ${r.targetId}`));
    const resolve = () => db.collection('kc_reports').doc(id).update({ status: 'resolved' }).then(load).catch(fail);
    c.append(el('div'), btn('निकाली काढा', resolve));
    if (r.type === 'article') c.append(btn('लेख लपवा', () => db.collection('kc_articles').doc(r.targetId).update({ status: 'rejected' }).then(resolve).catch(fail)));
    return c;
  }

  async function load() {
    list.textContent = 'लोड होत आहे…';
    try {
      const snap = await db.collection('kc_reports').where('status', '==', 'open').limit(50).get();
      list.textContent = snap.size ? '' : 'एकही नवीन report नाही.';
      snap.forEach(d => list.appendChild(card(d.id, d.data())));
    } catch (_) { list.textContent = 'Reports लोड झाले नाहीत.'; }
  }

  const entry = el('button', 'btn-outline', '🚩 Reports (Admin)');
  entry.type = 'button'; entry.hidden = true;
  entry.onclick = () => {
    if (!panel) {
      panel = el('div', 'kc-art-panel'); list = el('div');
      panel.append(btn('← मागे', () => { panel.hidden = true; }), el('h2', '', 'Content Reports'), list);
      document.body.appendChild(panel);
    }
    panel.hidden = false; load();
  };
  anchor.parentNode.insertBefore(entry, anchor);
  auth.onAuthStateChanged(async u => {
    entry.hidden = true;
    if (panel) panel.hidden = true;
    if (!u) return;
    try {
      const r = (await db.collection('mc_roles').doc(u.uid).get()).data();
      entry.hidden = !(auth.currentUser && auth.currentUser.uid === u.uid && r && r.role === 'admin' && r.active === true);
    } catch (_) {}
  });
})();
