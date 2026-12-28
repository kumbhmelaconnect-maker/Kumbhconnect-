/* Volunteer status for the applicant, and review list for admins. Uses the existing kc_volunteers Rules. */
(function () {
  const anchor = document.getElementById('kc-more');
  if (!anchor || typeof db === 'undefined') return;
  const STATUS = { pending: 'तपासणी बाकी', documents: 'कागदपत्रे हवीत', approved: 'मंजूर', training: 'प्रशिक्षण बाकी', duty: 'ड्युटी दिली', completed: 'पूर्ण', rejected: 'नाकारले' };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const btn = (text, fn) => { const b = el('button', 'kc-art-btn', text); b.type = 'button'; b.onclick = fn; return b; };
  let panel, list, rows = [];

  const cell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  async function copyCsv() {
    const keys = ['regNo', 'name', 'mobile', 'city', 'age', 'skills', 'langs', 'avail', 'status'];
    const csv = [keys.join(',')].concat(rows.map(r => keys.map(k => cell(r[k])).join(','))).join('\n');
    try { await navigator.clipboard.writeText(csv); alert('CSV copy झाले. यात वैयक्तिक माहिती आहे; सुरक्षित ठेवा.'); } catch (_) { alert('Copy करता आले नाही.'); }
  }

  function card(r, admin) {
    const c = el('div', 'kc-art');
    c.append(el('h3', '', `${r.name} · ${r.regNo || ''}`), el('p', '', `स्थिती: ${STATUS[r.status] || r.status}`));
    if (!admin) { c.append(el('small', '', 'ही KumbhConnect नोंदणी आहे; सरकारी नियुक्ती नाही.')); return c; }
    c.append(el('p', '', `📞 ${r.mobile}\n${r.city || ''} · वय ${r.age}\n${r.skills || ''}\n${r.langs || ''}`));
    const pick = el('select');
    Object.entries(STATUS).forEach(([v, n]) => pick.add(new Option(n, v)));
    pick.value = r.status;
    const save = btn('स्थिती जतन करा', async () => {
      save.disabled = true;
      try {
        if (!r._id) throw { code: 'no-id' };
        await db.collection('kc_volunteers').doc(r._id).update({ status: pick.value });
        const after = await db.collection('kc_volunteers').doc(r._id).get({ source: 'server' });
        if (after.data().status !== pick.value) throw { code: 'not-saved' };
        alert('स्थिती जतन झाली.'); load();
      } catch (e) { save.disabled = false; alert('बदल झाला नाही [' + ((e && e.code) || 'unknown') + ']'); }
    });
    c.append(pick, save);
    return c;
  }

  async function load() {
    list.textContent = 'लोड होत आहे…'; rows = [];
    const u = auth.currentUser;
    if (!u) { list.textContent = 'स्थिती पाहण्यासाठी Login करा.'; return; }
    try {
      let admin = false;
      try { const r = (await db.collection('mc_roles').doc(u.uid).get()).data(); admin = !!r && r.role === 'admin' && r.active === true; } catch (_) {}
      if (admin) {
        (await db.collection('kc_volunteers').limit(200).get()).forEach(d => rows.push(Object.assign(d.data(), { _id: d.id })));
      } else {
        const d = await db.collection('kc_volunteers').doc(u.uid).get();
        if (d.exists) rows.push(d.data());
      }
      list.textContent = rows.length ? '' : 'अर्ज सापडला नाही.';
      if (admin && rows.length) {
        const count = {};
        rows.forEach(r => { count[r.status] = (count[r.status] || 0) + 1; });
        list.append(el('p', '', `दाखवलेले अर्ज: ${rows.length}\n` + Object.entries(count).map(([k, n]) => `${STATUS[k] || k}: ${n}`).join(' · ')), btn('CSV copy करा', copyCsv));
      }
      rows.forEach(r => list.appendChild(card(r, admin)));
    } catch (_) { list.textContent = 'अर्ज सापडला नाही किंवा लोड झाला नाही.'; }
  }

  function open() {
    if (!panel) {
      panel = el('div', 'kc-art-panel'); list = el('div');
      panel.append(btn('← मागे', () => { panel.hidden = true; }), el('h2', '', 'स्वयंसेवक अर्ज'), list);
      document.body.appendChild(panel);
    }
    panel.hidden = false; load();
  }
  const entry = btn('🙋 माझा स्वयंसेवक अर्ज', open);
  entry.className = 'btn-outline';
  anchor.appendChild(entry);
})();
