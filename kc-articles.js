/* Community articles. Every article is 'pending' until an admin approves it (enforced by Firestore Rules). */
(function () {
  const anchor = document.getElementById('kc-more');
  if (!anchor || typeof db === 'undefined') return;
  const CATS = { experience: 'कुंभ अनुभव', student: 'विद्यार्थी लेख', history: 'इतिहास', heritage: 'नाशिक वारसा', culture: 'संस्कृती', environment: 'पर्यावरण', suggestion: 'सूचना व अभिप्राय' };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const me = () => auth.currentUser;
  let panel, list, admin = false;

  const btn = (text, fn) => { const b = el('button', 'kc-art-btn', text); b.type = 'button'; b.onclick = fn; return b; };
  const fail = () => alert('जमले नाही. इंटरनेट आणि Login तपासा.');

  function card(id, a) {
    const c = el('article', 'kc-art');
    const m = /^cover:(https:\/\/res\.cloudinary\.com\/fzntl3lv\/image\/upload\/[A-Za-z0-9/_.-]+)\n/.exec(a.body);
    if (m) { const i = el('img', 'kc-gal-img'); i.src = m[1]; i.alt = a.title; i.loading = 'lazy'; c.append(i); a = Object.assign({}, a, { body: a.body.slice(m[0].length) }); }
    c.append(el('h3', '', a.title), el('small', '', `${a.author} · ${CATS[a.category] || ''}${a.status === 'approved' ? '' : ' · ' + a.status}`), el('p', '', a.body));
    if (a.status === 'approved') c.append(btn('शेअर करा', () => kcShare(a.title, `लेखक: ${a.author}\n${a.body.slice(0, 300)}…`, id, true)));
    if (window.KCReport) c.append(KCReport.button('article', id, a.title));
    if (admin && a.status === 'pending') ['approved', 'rejected'].forEach(s => c.append(btn(s === 'approved' ? 'मंजूर' : 'नाकारा', () => db.collection('kc_articles').doc(id).update({ status: s }).then(load).catch(fail))));
    if (me() && me().uid === a.uid) c.append(btn('हटवा', () => db.collection('kc_articles').doc(id).delete().then(load).catch(fail)));
    return c;
  }

  async function load() {
    list.textContent = 'लोड होत आहे…';
    try {
      const u = me(), col = db.collection('kc_articles');
      admin = false;
      if (u) { try { const r = (await db.collection('mc_roles').doc(u.uid).get()).data(); admin = !!r && r.role === 'admin' && r.active === true; } catch (_) {} }
      const queries = [col.where('status', '==', 'approved').limit(30).get()];
      if (u) queries.push(col.where('uid', '==', u.uid).limit(20).get());
      if (admin) queries.push(col.where('status', '==', 'pending').limit(30).get());
      const all = new Map();
      (await Promise.all(queries)).forEach(s => s.forEach(d => all.set(d.id, d.data())));
      list.textContent = all.size ? '' : 'अजून लेख नाहीत.';
      [...all].sort((x, y) => ((y[1].createdAt && y[1].createdAt.seconds) || 0) - ((x[1].createdAt && x[1].createdAt.seconds) || 0)).forEach(([id, a]) => list.appendChild(card(id, a)));
    } catch (_) { list.textContent = 'लेख लोड झाले नाहीत.'; }
  }

  function write() {
    const u = me();
    if (!u) return alert('लेख लिहिण्यासाठी Login करा.');
    const key = 'kc_draft_' + u.uid, f = el('div', 'kc-art');
    const title = el('input'), cat = el('select'), body = el('textarea'), ok = el('input'), label = el('label');
    const cover = el('input'), coverLabel = el('label', '', 'Cover फोटो (ऐच्छिक)'); cover.type = 'file'; cover.accept = 'image/jpeg,image/png,image/webp'; coverLabel.append(cover);
    title.placeholder = 'शीर्षक'; title.maxLength = 150; body.placeholder = 'तुमचा लेख (किमान ५० अक्षरे, जास्तीत जास्त ६०० शब्द)'; body.maxLength = 4700; body.rows = 10; ok.type = 'checkbox';
    const wordCount = el('small', '', '0/600 शब्द');
    body.addEventListener('input', () => {
      const words = body.value.trim().split(/\s+/).filter(Boolean);
      if (words.length > 600) body.value = words.slice(0, 600).join(' ');
      wordCount.textContent = Math.min(words.length, 600) + '/600 शब्द';
    });
    Object.entries(CATS).forEach(([v, n]) => cat.add(new Option(n, v)));
    label.append(ok, ' हे लेखन माझे स्वतःचे आहे आणि प्रसिद्ध करण्यास माझी संमती आहे.');
    try { const d = JSON.parse(localStorage.getItem(key)); if (d) { title.value = d.title; body.value = d.body; cat.value = d.category; } } catch (_) {}
    f.oninput = () => { try { localStorage.setItem(key, JSON.stringify({ title: title.value, body: body.value, category: cat.value })); } catch (_) {} };
    const send = btn('तपासणीसाठी पाठवा', async () => {
      if (title.value.trim().length < 3 || body.value.trim().length < 50 || !ok.checked) return alert('शीर्षक, किमान ५० अक्षरांचा लेख आणि संमती आवश्यक आहे.');
      send.disabled = true;
      try {
        const head = cover.files[0] ? 'cover:' + await uploadToCloudinary(cover.files[0]) + '\n' : '';
        await db.collection('kc_articles').add({ uid: u.uid, author: (u.displayName || 'नागरिक').slice(0, 100), title: title.value.trim(), body: (head + body.value.trim()).slice(0, 5000), category: cat.value, copyright: true, status: 'pending', createdAt: firebase.firestore.FieldValue.serverTimestamp() });
        try { localStorage.removeItem(key); } catch (_) {}
        alert('धन्यवाद! Admin मंजुरीनंतर लेख दिसेल.'); load();
      } catch (_) { send.disabled = false; alert('पाठवता आले नाही. Email verify आहे का ते तपासा.'); }
    });
    f.append(title, cat, coverLabel, body, wordCount, label, send); list.textContent = ''; list.appendChild(f);
  }

  function open() {
    if (!panel) {
      panel = el('div', 'kc-art-panel'); list = el('div');
      const bar = el('div', 'kc-art-bar');
      bar.append(btn('← मागे', () => { panel.hidden = true; }), btn('✍️ लेख लिहा', write), btn('📚 सर्व लेख', load));
      const find = el('input', 'kc-art-find'); find.type = 'search'; find.placeholder = 'लेख शोधा (शीर्षक, लेखक, प्रकार)';
      find.oninput = () => { const q = find.value.trim().toLowerCase(); list.querySelectorAll('article').forEach(a => { a.hidden = !!q && !a.textContent.toLowerCase().includes(q); }); };
      panel.append(bar, el('h2', '', 'समुदाय लेख'), find, list); document.body.appendChild(panel);
    }
    panel.hidden = false; load();
  }
  const entry = btn('📝 समुदाय लेख आणि अनुभव', open);
  entry.className = 'btn-outline';
  anchor.appendChild(entry);
})();
