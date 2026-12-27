/* Admin announcements shown inside the app. Phone push for a closed app is still sent from Firebase Console. */
(function () {
  const box = document.getElementById('kc-more');
  if (!box || typeof db === 'undefined') return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const btn = (text, fn, cls) => { const b = el('button', cls || 'kc-art-btn', text); b.type = 'button'; b.onclick = fn; return b; };
  const col = db.collection('kc_announcements');
  const list = el('div'), send = btn('📢 आपत्कालीन संदेश पाठवा (Admin)', compose, 'btn-outline');
  let admin = false, docs = [];
  send.hidden = true; box.prepend(list, send);

  function render() {
    list.textContent = '';
    docs.slice(0, 5).forEach(d => {
      const a = d.data(), c = el('div', 'kc-art kc-alert');
      c.append(el('h3', '', '📢 ' + a.title), el('p', '', a.message), el('small', '', a.createdAt ? a.createdAt.toDate().toLocaleString('mr-IN') : ''));
      if (admin) c.append(btn('हटवा', () => col.doc(d.id).delete().catch(() => alert('हटवता आले नाही.'))));
      list.appendChild(c);
    });
  }
  function compose() {
    const title = (prompt('संदेशाचे शीर्षक') || '').trim(); if (!title) return;
    const message = (prompt('संदेश') || '').trim(); if (!message) return;
    if (!confirm('हा संदेश सर्व users ना app मध्ये दिसेल:\n\n' + title + '\n' + message)) return;
    col.add({ title: title.slice(0, 100), message: message.slice(0, 500), createdAt: firebase.firestore.FieldValue.serverTimestamp() })
      .then(() => alert('संदेश app मध्ये प्रसिद्ध झाला. बंद app वर सूचना पाठवण्यासाठी Firebase Messaging वापरा.'))
      .catch(() => alert('पाठवता आले नाही. Rules आणि Admin खाते तपासा.'));
  }
  col.orderBy('createdAt', 'desc').limit(5).onSnapshot(s => { docs = s.docs; render(); }, () => {});
  auth.onAuthStateChanged(async u => {
    admin = false;
    if (u) { try { const r = (await db.collection('mc_roles').doc(u.uid).get()).data(); admin = !!r && r.role === 'admin' && r.active === true; } catch (_) {} }
    send.hidden = !admin; render();
  });
})();
