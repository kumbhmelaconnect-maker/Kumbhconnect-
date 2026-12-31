/* Profile photo and short bio, for every signed-in user. Shown on the account page and on
   the artist's public mini-profile inside कलासंगम. Uses the app's existing Cloudinary helper. */
(function () {
  const card = document.querySelector('.profile-card');
  const avatar = document.getElementById('prof-avatar');
  if (!card || !avatar || typeof db === 'undefined') return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const btn = (text, fn, cls) => { const b = el('button', cls || 'kc-art-btn', text); b.type = 'button'; b.onclick = fn; return b; };
  let panel, lastLetter = '';

  function showPhoto(url) {
    if (url) { avatar.style.backgroundImage = "url('" + url.replace(/'/g, '') + "')"; avatar.textContent = ''; }
    else { avatar.style.backgroundImage = ''; if (lastLetter) avatar.textContent = lastLetter; }
  }

  function openEditor(u, data) {
    if (panel) panel.remove();
    panel = el('div', 'kc-art');
    const pick = el('input'), bio = el('textarea'), save = btn('जतन करा', run);
    pick.type = 'file'; pick.accept = 'image/jpeg,image/png,image/webp';
    bio.placeholder = 'थोडक्यात माहिती (कलाकार परिचय इ., ऐच्छिक)'; bio.maxLength = 300; bio.value = data.bio || '';
    panel.append(el('label', '', 'प्रोफाईल फोटो बदला'), pick, el('label', '', 'थोडक्यात माहिती'), bio, save);
    card.appendChild(panel);
    async function run() {
      save.disabled = true;
      try {
        const upd = { bio: bio.value.trim() };
        if (pick.files[0]) upd.photoURL = await uploadToCloudinary(pick.files[0]);
        await db.collection('kc_users').doc(u.uid).set(upd, { merge: true });
        if (upd.photoURL) showPhoto(upd.photoURL);
        panel.remove(); panel = null;
      } catch (_) { save.disabled = false; alert('जतन झाले नाही.'); }
    }
  }

  auth.onAuthStateChanged(u => {
    if (panel) { panel.remove(); panel = null; }
    showPhoto(null);
    if (!u) return;
    lastLetter = avatar.textContent;
    db.collection('kc_users').doc(u.uid).onSnapshot(d => {
      const data = (d && d.data()) || {};
      showPhoto(data.photoURL);
      if (!card.querySelector('.kc-art-btn.kc-prof-edit')) {
        const editBtn = btn('✏️ प्रोफाईल संपादन करा', () => openEditor(u, data), 'kc-art-btn kc-prof-edit');
        card.appendChild(editBtn);
      }
    }, () => {});
  });
})();
