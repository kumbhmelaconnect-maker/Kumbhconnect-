/* Art gallery. Original stays private in the artist's Drive (drive.file scope); a small preview goes to Cloudinary. */
(function () {
  const anchor = document.getElementById('kc-more');
  if (!anchor || typeof db === 'undefined') return;
  const CATS = { student: 'विद्यार्थी कला', painting: 'चित्रकला', sketch: 'पेन्सिल स्केच', digital: 'डिजिटल कला', photo: 'छायाचित्रण', traditional: 'पारंपरिक कला', heritage: 'नाशिक वारसा', kumbh: 'कुंभमेळा कला', cultural: 'सांस्कृतिक कला' };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const btn = (text, fn) => { const b = el('button', 'kc-art-btn', text); b.type = 'button'; b.onclick = fn; return b; };
  const col = () => db.collection('kc_artworks');
  let panel, list, admin = false;

  function card(id, a) {
    const c = el('article', 'kc-art'), img = el('img', 'kc-gal-img'), u = auth.currentUser;
    img.src = a.img; img.alt = a.title; img.loading = 'lazy';
    img.onclick = () => img.classList.toggle('kc-gal-full');
    const nameBtn = btn(a.artist, () => artistProfile(a.uid, a.artist), 'kc-art-link');
    c.append(img, el('h3', '', a.title), nameBtn, el('small', '', `${CATS[a.category] || ''}${a.status === 'approved' ? '' : ' · ' + a.status}`), el('p', '', a.description));
    if (a.status === 'approved') social(id, c);
    if (a.status === 'approved') c.append(btn('शेअर करा', () => kcShare(a.title, `कलाकार: ${a.artist}\n${a.description || ''}`, id, false)));
    if (window.KCReport) c.append(KCReport.button('artwork', id, a.title));
    if (admin && a.status === 'pending') [['approved', 'मंजूर'], ['rejected', 'नाकारा']].forEach(([s, n]) => c.append(btn(n, () => col().doc(id).update({ status: s }).then(load).catch(() => alert('बदल झाला नाही.')))));
    if (u && (u.uid === a.uid || admin)) c.append(btn('गॅलरीतून हटवा', () => {
      if (confirm('गॅलरीतून हटवायचे? Drive मधील मूळ फाईल तशीच राहील.')) col().doc(id).delete().then(load).catch(() => alert('हटवता आले नाही.'));
    }));
    return c;
  }

  function social(id, c) {
    const ref = col().doc(id), like = btn('♡ आवडले', toggle), open = btn('💬 प्रतिक्रिया', show), area = el('div');
    const me = () => auth.currentUser;
    async function count() {
      try {
        const s = await ref.collection('likes').limit(100).get();
        const mine = me() && s.docs.some(d => d.id === me().uid);
        like.textContent = (mine ? '♥ ' : '♡ ') + s.size + (s.size === 100 ? '+' : '');
      } catch (_) {}
    }
    async function toggle() {
      if (!me()) return alert('Login करा.');
      like.disabled = true;
      try {
        const mine = ref.collection('likes').doc(me().uid);
        if ((await mine.get()).exists) await mine.delete();
        else await mine.set({ createdAt: firebase.firestore.FieldValue.serverTimestamp() });
        await count();
      } catch (_) { alert('जमले नाही.'); }
      like.disabled = false;
    }
    async function show() {
      if (!me()) return alert('प्रतिक्रिया पाहण्यासाठी Login करा.');
      area.textContent = 'लोड होत आहे…';
      try {
        const s = await ref.collection('comments').orderBy('createdAt', 'desc').limit(20).get();
        const text = el('textarea'); text.maxLength = 300; text.placeholder = 'तुमची प्रतिक्रिया';
        const send = btn('पाठवा', async () => {
          const v = text.value.trim(); if (!v) return;
          send.disabled = true;
          try { await ref.collection('comments').add({ uid: me().uid, name: (me().displayName || 'नागरिक').slice(0, 80), text: v, createdAt: firebase.firestore.FieldValue.serverTimestamp() }); show(); }
          catch (_) { send.disabled = false; alert('पाठवता आले नाही. Email verify आहे का ते तपासा.'); }
        });
        area.textContent = ''; area.append(text, send);
        s.forEach(d => {
          const m = d.data(), row = el('div', 'kc-art');
          row.append(el('b', '', m.name), el('p', '', m.text));
          if (window.KCReport) row.append(KCReport.button('art_comment', id + '/' + d.id, m.text));
          if (m.uid === me().uid || admin) row.append(btn('हटवा', () => d.ref.delete().then(show).catch(() => alert('हटवता आले नाही.'))));
          area.append(row);
        });
      } catch (_) { area.textContent = 'प्रतिक्रिया लोड झाल्या नाहीत.'; }
    }
    c.append(like, open, area); count();
  }

  async function load() {
    list.textContent = 'लोड होत आहे…';
    try {
      const u = auth.currentUser; admin = false;
      if (u) { try { const r = (await db.collection('mc_roles').doc(u.uid).get()).data(); admin = !!r && r.role === 'admin' && r.active === true; } catch (_) {} }
      const q = [col().where('status', '==', 'approved').limit(30).get()];
      if (u) q.push(col().where('uid', '==', u.uid).limit(20).get());
      if (admin) q.push(col().where('status', '==', 'pending').limit(30).get());
      const all = new Map();
      (await Promise.all(q)).forEach(s => s.forEach(d => all.set(d.id, d.data())));
      list.textContent = all.size ? '' : 'अजून कलाकृती नाहीत.';
      [...all].sort((x, y) => ((y[1].createdAt && y[1].createdAt.seconds) || 0) - ((x[1].createdAt && x[1].createdAt.seconds) || 0)).forEach(([id, a]) => list.appendChild(card(id, a)));
    } catch (_) { list.textContent = 'गॅलरी लोड झाली नाही.'; }
  }

  async function driveToken() {
    const C = window.Capacitor, P = C && C.Plugins && C.Plugins.FirebaseAuthentication;
    if (!P || !C.isNativePlatform()) {
      // Website: separate Firebase app instance, so the logged-in account does not change.
      const app = firebase.apps.find(a => a.name === 'kcdrive') || firebase.initializeApp(firebase.app().options, 'kcdrive');
      const g = new firebase.auth.GoogleAuthProvider();
      g.addScope('https://www.googleapis.com/auth/drive.file');
      await app.auth().setPersistence(firebase.auth.Auth.Persistence.NONE);
      try {
        const w = await app.auth().signInWithPopup(g);
        const t = w.credential && w.credential.accessToken;
        await app.auth().signOut();
        if (!t) throw new Error('Drive परवानगी मिळाली नाही.');
        return t;
      } catch (e) {
        if (e && e.code === 'auth/popup-blocked') throw new Error('Browser मध्ये popup ला परवानगी द्या आणि पुन्हा प्रयत्न करा.');
        throw e;
      }
    }
    // useCredentialManager must be false here: Android's Credential Manager sign-in does
    // not carry extra (non-Firebase) scopes such as Drive, even when scopes is passed.
    // Only the classic account chooser shows the Drive consent and returns a token with it.
    const r = await P.signInWithGoogle({ useCredentialManager: false, scopes: ['https://www.googleapis.com/auth/drive.file'] });
    const token = r && r.credential && r.credential.accessToken;
    if (!token) throw new Error('Drive परवानगी मिळाली नाही. पुन्हा प्रयत्न करताना Drive साठी विचारलेल्या checkbox ला संमती द्या.');
    return token;
  }

  async function toDriveChecked(file, token) {
    try { return await toDrive(file, token); }
    catch (e) {
      if (/\(403\)/.test((e && e.message) || '')) {
        throw new Error('Drive परवानगी मिळाली नाही (403). Google account निवडताना "कलासंगम ला Drive वर फाईल तयार करण्यास परवानगी द्या" हा मजकूर आणि checkbox दिसला पाहिजे. तो न दिसल्यास Settings > Apps > KumbhConnect > मध्ये जाऊन "Clear app data" करून पुन्हा प्रयत्न करा.');
      }
      throw e;
    }
  }

  async function toDrive(file, token) {
    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify({ name: 'KumbhConnect - ' + file.name })], { type: 'application/json' }));
    form.append('file', file);
    const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: form });
    if (!res.ok) throw new Error('Drive अपलोड झाले नाही (' + res.status + ').');
    return (await res.json()).id;
  }

  async function preview(file) {
    const bmp = await createImageBitmap(file), k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
    const cv = el('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    return new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('चित्र वाचता आले नाही.')), 'image/jpeg', 0.82));
  }

  function upload() {
    const u = auth.currentUser;
    if (!u) return alert('अपलोडसाठी Login करा.');
    const f = el('div', 'kc-art'), pick = el('input'), title = el('input'), desc = el('textarea'), cat = el('select'), ok = el('input'), label = el('label'), note = el('p');
    pick.type = 'file'; pick.accept = 'image/jpeg,image/png,image/webp'; title.placeholder = 'कलाकृतीचे नाव'; title.maxLength = 100;
    desc.placeholder = 'वर्णन (जास्तीत जास्त १२० शब्द)'; desc.maxLength = 500;
    const wordCount = el('small', '', '0/120 शब्द');
    desc.oninput = () => {
      const words = desc.value.trim().split(/\s+/).filter(Boolean);
      if (words.length > 120) desc.value = words.slice(0, 120).join(' ');
      wordCount.textContent = Math.min(words.length, 120) + '/120 शब्द';
    }; ok.type = 'checkbox';
    Object.entries(CATS).forEach(([v, n]) => cat.add(new Option(n, v)));
    label.append(ok, ' ही माझी स्वतःची कलाकृती आहे. मूळ फाईल माझ्या Google Drive मध्ये ठेवण्यास आणि तिची छोटी प्रत सार्वजनिकरित्या प्रसिद्ध करण्यास माझी संमती आहे.');
    const send = btn('Drive जोडा आणि पाठवा', async () => {
      const file = pick.files[0];
      if (!file || file.size > 10 * 1024 * 1024 || !title.value.trim() || !ok.checked) return alert('फोटो (१० MB पर्यंत), नाव आणि संमती आवश्यक आहे.');
      send.disabled = true;
      try {
        await u.getIdToken(true);
        if (!u.emailVerified) throw new Error('आधी Email verify करा.');
        note.textContent = 'Drive परवानगी…'; const token = await driveToken();
        note.textContent = 'Drive वर अपलोड…'; const driveFileId = await toDriveChecked(file, token);
        note.textContent = 'गॅलरी प्रत तयार करत आहे…';
        const img = await uploadToCloudinary(new File([await preview(file)], 'preview.jpg', { type: 'image/jpeg' }));
        await col().add({ uid: u.uid, artist: (u.displayName || 'कलाकार').slice(0, 100), title: title.value.trim(), description: desc.value.trim(), category: cat.value, img, driveFileId, copyright: true, status: 'pending', createdAt: firebase.firestore.FieldValue.serverTimestamp() });
        alert('धन्यवाद! Admin मंजुरीनंतर कलाकृती दिसेल.'); load();
      } catch (e) { send.disabled = false; note.textContent = (e && e.message) || 'अपलोड झाले नाही.'; }
    });
    f.append(pick, title, desc, wordCount, cat, label, send, note); list.textContent = ''; list.appendChild(f);
  }

  function open() {
    if (!panel) {
      panel = el('div', 'kc-art-panel'); list = el('div');
      const bar = el('div');
      bar.append(btn('← मागे', () => { panel.hidden = true; }), btn('⬆️ कलाकृती पाठवा', upload), btn('🖼️ सर्व कलाकृती', load));
      panel.append(bar, el('h2', '', 'कलासंगम'), list); document.body.appendChild(panel);
    }
    panel.hidden = false; load();
  }
  window.kcOpenGallery = open;

  async function artistProfile(uid, name) {
    const wrap = el('div', 'kc-art-panel'); const inner = el('div');
    wrap.append(btn('← मागे', () => wrap.remove()), el('h2', '', name), inner);
    document.body.appendChild(wrap);
    inner.textContent = 'लोड होत आहे…';
    try {
      const u = (await db.collection('kc_users').doc(uid).get()).data() || {};
      const head = el('div', 'kc-art');
      if (u.photoURL) { const img = el('img', 'kc-gal-img'); img.src = u.photoURL; img.alt = name; head.append(img); }
      if (u.bio) head.append(el('p', '', u.bio));
      inner.textContent = '';
      inner.append(head);
      const snap = await col().where('uid', '==', uid).where('status', '==', 'approved').limit(30).get();
      if (!snap.size) inner.append(el('p', '', 'अजून कलाकृती नाहीत.'));
      snap.forEach(d => inner.append(card(d.id, d.data())));
    } catch (_) { inner.textContent = 'प्रोफाईल लोड झाली नाही.'; }
  }
})();
