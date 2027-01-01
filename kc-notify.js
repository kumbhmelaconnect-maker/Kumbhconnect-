/* Notification centre: personal + new-art broadcasts + admin announcements. */
(function () {
  if (typeof db === 'undefined' || !document.getElementById('notif-list')) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const btn = (text, fn) => { const b = el('button', 'kc-art-btn', text); b.type = 'button'; b.onclick = fn; return b; };
  let casts = [], news = [], tab = 'all', stops = [];
  const key = () => 'kc_seen_' + ((auth.currentUser || {}).uid || '');
  const seen = () => { try { return new Set(JSON.parse(localStorage.getItem(key()) || '[]')); } catch (_) { return new Set(); } };
  const mark = ids => { try { localStorage.setItem(key(), JSON.stringify([...new Set([...seen(), ...ids])].slice(-200))); } catch (_) {} };
  const ms = n => (n.createdAt && n.createdAt.toMillis) ? n.createdAt.toMillis() : 0;
  function items() {
    const s = seen();
    return [..._notifCache.map(n => Object.assign({ kind: 'me' }, n)),
      ...casts.concat(news).map(n => Object.assign({}, n, { read: s.has(n.id) }))].sort((a, b) => ms(b) - ms(a));
  }
  function render() {
    const box = document.getElementById('notif-list'), all = items(), unread = all.filter(n => !n.read).length;
    const badge = document.getElementById('notif-badge');
    if (badge) { badge.textContent = unread > 9 ? '9+' : unread; badge.style.display = unread ? 'flex' : 'none'; }
    box.textContent = '';
    const bar = el('div');
    [['all', 'सर्व'], ['unread', 'न वाचलेल्या'], ['art', 'कला'], ['alert', 'महत्त्वाचे']].forEach(([k, t]) => { const b = btn(t, () => { tab = k; render(); }); b.style.opacity = tab === k ? '1' : '.55'; b.setAttribute('aria-pressed', tab === k); bar.append(b); });
    bar.append(btn('✔ सर्व वाचले', () => { mark(casts.concat(news).map(n => n.id)); _notifCache.filter(n => !n.read).forEach(n => db.collection('kc_notifications').doc(n.id).update({ read: true }).catch(() => {})); render(); }));
    if (window.KCNative && KCNative.isNative()) bar.append(btn('📲 फोन सूचना चालू करा', () => KCNative.enablePush()));
    box.append(bar);
    const list = all.filter(n => tab === 'all' || (tab === 'unread' ? !n.read : n.kind === tab));
    if (!list.length) box.append(el('p', 'mc-empty', 'इथे अजून सूचना नाही.'));
    list.forEach(n => {
      const row = el('div', 'notif-item ' + (n.read ? 'read' : 'unread')), txt = el('div');
      txt.append(el('div', 'notif-title', n.title), el('div', 'notif-msg', n.message), el('div', 'notif-time', ms(n) ? new Date(ms(n)).toLocaleString('mr-IN') : ''));
      row.append(el('div', 'notif-ic', n.kind === 'art' ? '🎨' : n.kind === 'alert' ? '📢' : '📬'), txt);
      row.onclick = () => {
        if (n.kind === 'me') return openNotif(n.id);
        mark([n.id]); render();
        if (n.kind === 'art' && window.kcOpenGallery) { toggleNotifPanel(); kcOpenGallery(); }
      };
      box.append(row);
    });
  }
  window.renderNotifList = render;
  async function ring(n) {
    try {
      const L = window.Capacitor && Capacitor.isNativePlatform() && Capacitor.Plugins.LocalNotifications;
      if (L && (await L.checkPermissions()).display === 'granted') await L.schedule({ notifications: [{ id: Date.now() % 2000000000, title: n.title, body: n.message }] });
    } catch (_) {}
  }
  function watch(col, kind, set) {
    let first = true;
    const map = d => Object.assign({ id: d.id }, d.data(), { kind: kind });
    stops.push(db.collection(col).orderBy('createdAt', 'desc').limit(30).onSnapshot(s => {
      set(s.docs.map(map));
      if (!first) s.docChanges().filter(c => c.type === 'added').forEach(c => ring(map(c.doc)));
      if (!s.metadata.fromCache) first = false;
      render();
    }, () => {}));
  }
  function saveToken() {
    let t = ''; try { t = localStorage.getItem('kc_fcm') || ''; } catch (_) {}
    if (t && auth.currentUser) db.collection('kc_push_tokens').doc(auth.currentUser.uid).set({ token: t, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }).catch(() => {});
  }
  window.KCNotify = { token: t => { try { localStorage.setItem('kc_fcm', t); } catch (_) {} saveToken(); } };
  auth.onAuthStateChanged(u => {
    stops.forEach(f => f()); stops = []; casts = []; news = [];
    if (!u) { _notifCache = []; render(); return; }
    watch('kc_broadcasts', 'art', v => { casts = v; });
    watch('kc_announcements', 'alert', v => { news = v; });
    saveToken(); render();
  });
})();
