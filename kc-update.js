/* Play Store update prompt. Works only for an app installed from Google Play; otherwise it stays silent. */
(function () {
  const C = window.Capacitor, U = C && C.Plugins && C.Plugins.AppUpdate;
  if (!U || !C.isNativePlatform || !C.isNativePlatform()) return;
  const T = {
    mr: ['नवीन आवृत्ती उपलब्ध!', 'नवीन सुविधा आणि सुधारणांसाठी KumbhConnect अपडेट करा.', 'आता अपडेट करा', 'नंतर', 'अपडेट तयार आहे', 'पुन्हा सुरू करा'],
    hi: ['नया वर्शन उपलब्ध!', 'नई सुविधाओं और सुधारों के लिए KumbhConnect अपडेट करें।', 'अभी अपडेट करें', 'बाद में', 'अपडेट तैयार है', 'दोबारा शुरू करें'],
    en: ['New Version Available!', 'Update KumbhConnect for the latest features and improvements.', 'Update Now', 'Later', 'Update ready', 'Restart']
  };
  const t = () => T[typeof _lang === 'string' ? _lang : 'mr'] || T.mr;
  let box = null, later = false;
  const close = () => { if (box) box.remove(); box = null; };

  function show(title, text, yes, onYes) {
    close();
    const el = (tag, cls, txt) => { const e = document.createElement(tag); e.className = cls; e.textContent = txt || ''; return e; };
    box = el('div', 'kc-up');
    const card = el('div', 'kc-up-box kc-reveal'), ok = el('button', 'kc-up-yes', yes), no = el('button', 'kc-up-no', t()[3]);
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', title);
    ok.onclick = () => { close(); onYes(); };
    no.onclick = () => { later = true; close(); };
    card.append(el('div', 'kc-up-title', title), el('p', '', text), ok, no);
    box.appendChild(card); document.body.appendChild(box);
  }

  const ready = () => show(t()[4], '', t()[5], () => U.completeFlexibleUpdate().catch(() => {}));

  async function check() {
    try {
      const i = await U.getAppUpdateInfo();
      if (i.installStatus === 11) return ready();
      if (later || i.updateAvailability !== 2) return;
      const code = i.availableVersionCode ? ' (' + i.currentVersionCode + ' → ' + i.availableVersionCode + ')' : '';
      show(t()[0], t()[1] + code, t()[2], async () => {
        try {
          if (i.flexibleUpdateAllowed) await U.startFlexibleUpdate();
          else await U.openAppStore();
        } catch (_) { U.openAppStore().catch(() => {}); }
      });
    } catch (_) { /* not installed from Play, or offline */ }
  }

  U.addListener('onFlexibleUpdateStateChange', s => { if (s.installStatus === 11) ready(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !box) check(); });
  setTimeout(check, 4000);
})();
