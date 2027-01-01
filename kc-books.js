/* Book gallery. Publishers submit, Administration approves. Orders open WhatsApp; the buyer presses Send. */
(function () {
  const box = document.getElementById('kc-more');
  if (!box || typeof db === 'undefined') return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const btn = (text, fn, cls) => { const b = el('button', cls || 'kc-art-btn', text); b.type = 'button'; b.onclick = fn; return b; };
  const picture = (src, alt) => { const i = el('img', 'kc-gal-img'); i.src = src; i.alt = alt; i.loading = 'lazy'; i.onclick = () => i.classList.toggle('kc-gal-full'); return i; };
  const col = () => db.collection('kc_books');
  const fail = () => alert('बदल झाला नाही.');
  let panel, list, tally, admin = false;

  function card(id, b) {
    const c = el('article', 'kc-art'), u = auth.currentUser;
    c.append(picture(b.cover, b.title), el('h3', '', b.title), el('small', '', `${b.author}${b.price ? ' · ' + b.price : ''}${b.status === 'approved' ? '' : ' · ' + b.status}`), el('p', '', b.about));
    c.append(el('p', '', 'लेखकाविषयी:\n' + b.authorBio));
    b.previews.forEach(p => c.append(picture(p, b.title)));
    if (b.terms) c.append(el('p', '', 'बुकिंग अटी:\n' + b.terms));
    if (b.status === 'approved') {
      const ask = el('div'), name = el('input'), mobile = el('input'), qty = el('input');
      name.placeholder = 'तुमचे नाव'; name.maxLength = 80; name.value = (u && u.displayName) || '';
      mobile.placeholder = 'मोबाईल क्रमांक'; mobile.type = 'tel'; mobile.maxLength = 13;
      qty.type = 'number'; qty.min = 1; qty.max = 100; qty.value = 1; qty.setAttribute('aria-label', 'किती प्रती हव्यात');
      ask.hidden = true;
      ask.append(name, mobile, el('label', '', 'किती प्रती हव्यात?'), qty, el('small', '', 'तुमचे नाव, मोबाईल आणि प्रती KumbhConnect मध्ये नोंदवल्या जातील व प्रकाशकाला पाठवल्या जातील.'), btn('📲 Inquiry पाठवा', () => {
        const me = auth.currentUser, n = Math.floor(Number(qty.value)), who = name.value.trim(), ph = mobile.value.trim();
        if (!me) return alert('Inquiry पाठवण्यासाठी Login करा.');
        if (!who || !/^[0-9+]{10,13}$/.test(ph) || !(n >= 1 && n <= 100)) return alert('नाव, मोबाईल आणि प्रती (१–१००) भरा.');
        db.collection('kc_book_inquiries').add({ uid: me.uid, bookId: id, title: b.title, name: who, mobile: ph, copies: n, status: 'inquiry', createdAt: firebase.firestore.FieldValue.serverTimestamp() })
          .catch(() => alert('Inquiry ची app मध्ये नोंद झाली नाही. Internet तपासा.'));
        window.open('https://wa.me/' + b.whatsapp + '?text=' + encodeURIComponent(`नमस्कार, मी KumbhConnect ॲपमधून संपर्क साधत आहे.\nमी या पुस्तकासाठी इच्छुक आहे: ${b.title} (${b.author})\nप्रती: ${n}\nनाव: ${who}\nमोबाईल: ${ph}`), '_blank');
      }));
      c.append(btn('या पुस्तकासाठी इच्छुक आहात का?', () => { ask.hidden = !ask.hidden; }), ask);
    }
    if (admin) {
      if (b.status !== 'approved') c.append(btn('मंजूर', () => col().doc(id).update({ status: 'approved' }).then(load).catch(fail)));
      c.append(btn('बदल करा', () => form(id, b)));
    }
    if (u && (admin || u.uid === b.uid)) c.append(btn('हटवा', () => { if (confirm('पुस्तक हटवायचे?')) col().doc(id).delete().then(load).catch(fail); }));
    return c;
  }

  async function report() {
    list.textContent = 'लोड होत आहे…';
    try {
      const snap = await db.collection('kc_book_inquiries').orderBy('createdAt', 'desc').limit(300).get();
      list.textContent = '';
      const sum = {}, rows = [];
      snap.forEach(d => {
        const r = d.data(), month = r.createdAt ? r.createdAt.toDate().toLocaleDateString('mr-IN', { month: 'long', year: 'numeric' }) : '';
        const s = sum[month + ' · ' + r.title] || (sum[month + ' · ' + r.title] = { n: 0, copies: 0, sold: 0 });
        s.n++; s.copies += r.copies; if (r.status === 'sold') s.sold += r.copies;
        rows.push([d.id, r]);
      });
      list.append(el('small', '', 'शेवटच्या ३०० inquiry. Commission साठी फक्त "विक्री झाली" प्रती धरा.'));
      Object.entries(sum).forEach(([k, s]) => list.append(el('p', 'kc-art', `${k}\nInquiry: ${s.n} · मागणी प्रती: ${s.copies} · विक्री प्रती: ${s.sold}`)));
      rows.forEach(([id, r]) => {
        const c = el('div', 'kc-art');
        c.append(el('p', '', `${r.title}\n${r.name} · ${r.mobile} · प्रती ${r.copies}${r.status === 'sold' ? ' · विक्री झाली' : ''}`),
          btn(r.status === 'sold' ? 'विक्री रद्द' : 'विक्री झाली', () => db.collection('kc_book_inquiries').doc(id).update({ status: r.status === 'sold' ? 'inquiry' : 'sold' }).then(report).catch(fail)));
        list.append(c);
      });
    } catch (_) { list.textContent = 'अहवाल लोड झाला नाही.'; }
  }

  async function load() {
    list.textContent = 'लोड होत आहे…';
    try {
      const u = auth.currentUser; admin = false;
      if (u) { try { const r = (await db.collection('mc_roles').doc(u.uid).get()).data(); admin = !!r && r.role === 'admin' && r.active === true; } catch (_) {} }
      tally.hidden = !admin;
      const q = [col().where('status', '==', 'approved').limit(50).get()];
      if (u) q.push(col().where('uid', '==', u.uid).limit(20).get());
      if (admin) q.push(col().where('status', '==', 'pending').limit(30).get());
      const all = new Map();
      (await Promise.all(q)).forEach(s => s.forEach(d => all.set(d.id, d.data())));
      list.textContent = all.size ? '' : 'पुस्तके लवकरच येत आहेत.';
      all.forEach((b, id) => list.appendChild(card(id, b)));
    } catch (_) { list.textContent = 'पुस्तके लोड झाली नाहीत.'; }
  }

  function form(id, old) {
    const u = auth.currentUser;
    if (!u) return alert('पुस्तक पाठवण्यासाठी Login करा.');
    const f = el('div', 'kc-art'), fields = {};
    [['title', 'पुस्तकाचे नाव', 150], ['author', 'लेखकाचे नाव', 100], ['authorBio', 'लेखकाची पार्श्वभूमी', 1000, true], ['about', 'पुस्तकाविषयी माहिती', 2000, true],
     ['price', 'किंमत (उदा. ₹२५०)', 40], ['terms', 'बुकिंग अटी', 1000, true], ['whatsapp', 'Order साठी WhatsApp (उदा. 919876543210)', 13]].forEach(([k, hint, max, long]) => {
      const i = el(long ? 'textarea' : 'input'); i.placeholder = hint; i.setAttribute('aria-label', hint); i.maxLength = max; i.value = (old && old[k]) || '';
      fields[k] = i; f.append(i);
    });
    const file = label => { const l = el('label', '', label), i = el('input'); i.type = 'file'; i.accept = 'image/jpeg,image/png,image/webp'; l.append(i); f.append(l); return i; };
    const cover = file('Cover फोटो'), p1 = file('Preview १ (ऐच्छिक)'), p2 = file('Preview २ (ऐच्छिक)');
    const ok = el('input'), agree = el('label'); ok.type = 'checkbox';
    agree.append(ok, ' हे पुस्तक प्रसिद्ध करण्याचा आणि हा WhatsApp नंबर सार्वजनिक दाखवण्याचा मला अधिकार आहे.'); f.append(agree);
    const save = btn(admin ? 'प्रसिद्ध करा' : 'मंजुरीसाठी पाठवा', async () => {
      const v = {}; Object.entries(fields).forEach(([k, i]) => { v[k] = i.value.trim(); });
      if (!v.title || !v.author || !v.authorBio || !v.about || !/^\d{11,13}$/.test(v.whatsapp) || !(cover.files[0] || old) || !ok.checked) return alert('नाव, लेखक, पार्श्वभूमी, माहिती, WhatsApp (देश कोडसह), cover आणि संमती आवश्यक आहे.');
      save.disabled = true;
      try {
        v.cover = cover.files[0] ? await uploadToCloudinary(cover.files[0]) : old.cover;
        const picked = [p1.files[0], p2.files[0]].filter(Boolean);
        v.previews = picked.length ? await Promise.all(picked.map(x => uploadToCloudinary(x))) : (old ? old.previews : []);
        v.uid = old ? old.uid : u.uid; v.status = admin ? 'approved' : 'pending';
        v.createdAt = old ? old.createdAt : firebase.firestore.FieldValue.serverTimestamp();
        await (id ? col().doc(id).set(v) : col().add(v));
        alert(admin ? 'पुस्तक प्रसिद्ध झाले.' : 'धन्यवाद! मंजुरीनंतर पुस्तक दिसेल.'); load();
      } catch (_) { save.disabled = false; alert('पाठवता आले नाही. Email verify आणि Internet तपासा.'); }
    });
    f.append(save); list.textContent = ''; list.appendChild(f);
  }

  box.append(btn('📚 नाशिक हेरिटेज पुस्तक गॅलरी', () => {
    if (!panel) {
      panel = el('div', 'kc-art-panel'); list = el('div');
      const bar = el('div');
      bar.append(btn('← मागे', () => { panel.hidden = true; }), btn('➕ पुस्तक जोडा', () => form()), btn('📚 सर्व पुस्तके', load), tally = btn('📊 Inquiry अहवाल', report));
      tally.hidden = true;
      panel.append(bar, el('h2', '', 'नाशिक हेरिटेज पुस्तके'), list); document.body.appendChild(panel);
    }
    panel.hidden = false; load();
  }, 'btn-outline'));
})();
