/* Profile editor + public mini profiles. kc_users stays private (email/phone);
   only name, photo and bio are copied to kc_public_profiles for other users. */
(function () {
  if (typeof db === 'undefined') return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const btn = (text, fn, cls) => { const b = el('button', cls || 'kc-art-btn', text); b.type = 'button'; b.onclick = fn; return b; };
  const pub = () => db.collection('kc_public_profiles'), cache = new Map();
  const get = uid => { if (!cache.has(uid)) cache.set(uid, pub().doc(uid).get().then(d => d.data() || {}).catch(() => { cache.delete(uid); return {}; })); return cache.get(uid); };
  function paint(box, url, name) {
    box.textContent = (name || '?').trim().charAt(0).toUpperCase();
    if (!url) return;
    const i = el('img'); i.src = url; i.alt = ''; i.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:50%';
    i.onload = () => box.replaceChildren(i);
  }
  function avatar(uid, name) {
    const s = el('span', 'kc-mini'); paint(s, '', name);
    get(uid).then(p => paint(s, p.photoURL, name));
    return s;
  }
  window.KCProfiles = { get: get, avatar: avatar };

  const card = document.querySelector('.profile-card'), av = document.getElementById('prof-avatar');
  if (!card || !av) return;
  let data = {}, panel = null, stop = null;
  const editBtn = btn('✏️ प्रोफाईल संपादन करा', openEditor, 'kc-art-btn kc-prof-edit');
  const publish = (uid, d) => pub().doc(uid).set({ name: (d.name || 'नागरिक').slice(0, 100), photoURL: d.photoURL || '', bio: (d.bio || '').slice(0, 300), updatedAt: firebase.firestore.FieldValue.serverTimestamp() }).then(() => cache.delete(uid));
  const close = () => { if (panel) panel.remove(); panel = null; };

  function openEditor() {
    close();
    const u = auth.currentUser; if (!u) return;
    panel = el('div', 'kc-art');
    const name = el('input'), city = el('input'), bio = el('textarea'), pick = el('input'), prev = el('div', 'profile-avatar'), count = el('small'), note = el('p');
    let file = null, removed = false;
    name.value = data.name || u.displayName || ''; name.maxLength = 100; city.value = data.city || ''; city.maxLength = 60;
    bio.value = data.bio || ''; bio.maxLength = 300; (bio.oninput = () => { count.textContent = bio.value.length + '/300'; })();
    pick.type = 'file'; pick.accept = 'image/jpeg,image/png,image/webp';
    paint(prev, data.photoURL, name.value);
    pick.onchange = async () => {
      const f = pick.files[0]; pick.value = ''; if (!f) return;
      try { const c = await KCCrop(f); if (c) { file = c; removed = false; paint(prev, URL.createObjectURL(c), name.value); } }
      catch (_) { note.textContent = 'हा फोटो उघडता आला नाही. दुसरा निवडा.'; }
    };
    const save = btn('जतन करा', async () => {
      const n = name.value.trim(); if (n.length < 2) { note.textContent = 'पूर्ण नाव टाका.'; return; }
      save.disabled = true; note.textContent = 'जतन होत आहे…';
      try {
        const upd = { name: n, city: city.value.trim(), bio: bio.value.trim() };
        if (file) upd.photoURL = await uploadToCloudinary(file); else if (removed) upd.photoURL = '';
        await db.collection('kc_users').doc(u.uid).set(upd, { merge: true });
        u.updateProfile({ displayName: n }).catch(() => {});
        try { await publish(u.uid, Object.assign({}, data, upd)); }
        catch (_) { note.textContent = 'जतन झाले, पण इतरांना दिसण्यासाठी Firestore Rules publish करा.'; save.disabled = false; return; }
        const t = document.getElementById('prof-name'); if (t) t.textContent = n;
        close();
      } catch (_) { save.disabled = false; note.textContent = 'जतन झाले नाही. इंटरनेट तपासा आणि पुन्हा प्रयत्न करा.'; }
    });
    panel.append(prev, el('label', '', 'प्रोफाईल फोटो'), pick, btn('फोटो काढा', () => { file = null; removed = true; paint(prev, '', name.value); }),
      el('label', '', 'नाव'), name, el('label', '', 'शहर'), city, el('label', '', 'परिचय'), bio, count, note, save, btn('रद्द करा', close));
    card.appendChild(panel);
  }

  auth.onAuthStateChanged(u => {
    close(); editBtn.remove(); data = {};
    if (stop) { stop(); stop = null; }
    delete av.dataset.photo; av.textContent = '👤';
    if (!u) return;
    let synced = false;
    stop = db.collection('kc_users').doc(u.uid).onSnapshot(d => {
      data = (d && d.data()) || {};
      const nm = data.name || u.displayName || u.email;
      if (data.photoURL) av.dataset.photo = '1'; else delete av.dataset.photo;
      paint(av, data.photoURL, nm);
      card.appendChild(editBtn);
      if (!synced && d.exists) { synced = true; publish(u.uid, Object.assign({}, data, { name: nm })).catch(() => {}); }
    }, () => {});
  });
})();
