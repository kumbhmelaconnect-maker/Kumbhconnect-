/* Kumbh AI Plus: name greeting, police complaint draft (WhatsApp), new look. Complaint text never goes to the AI server. */
(function () {
  if (typeof window.sendAiMessage !== 'function') return;
  const POLICE_WA = '919923323311'; // Nashik City CP WhatsApp (nashikcitypolice.gov.in)
  const T = {
    mr: { hi: n => `नमस्कार ${n}! 👋 आज मी तुम्हाला कशी मदत करू?`, chip: '🚓 पोलीस तक्रार', issue: 'काय घडले ते थोडक्यात लिहा. (रद्द करण्यासाठी "रद्द")\n🚨 तातडीचा धोका असल्यास आधी ११२ वर कॉल करा.', addr: 'घटनेचा पूर्ण पत्ता / जवळची खूण लिहा.', review: 'मजकूर तपासा. WhatsApp उघडल्यावर Send तुम्हालाच दाबावे लागेल. ही FIR नाही.', gps: '📍 माझे GPS जोडा', send: 'WhatsApp वर पाठवा', off: 'रद्द केले.', nogps: 'GPS मिळाले नाही. पत्ता पुरेसा आहे.', near: '🏥 जवळचे पोलीस स्टेशन' },
    hi: { hi: n => `नमस्ते ${n}! 👋 आज मैं आपकी कैसे मदद करूँ?`, chip: '🚓 पुलिस शिकायत', issue: 'क्या हुआ, संक्षेप में लिखें। (रद्द करने के लिए "रद्द")\n🚨 तुरंत खतरा हो तो पहले 112 पर कॉल करें।', addr: 'घटना का पूरा पता / पास की पहचान लिखें।', review: 'संदेश जाँचें। WhatsApp खुलने पर Send आपको दबाना होगा। यह FIR नहीं है।', gps: '📍 मेरा GPS जोड़ें', send: 'WhatsApp पर भेजें', off: 'रद्द किया।', nogps: 'GPS नहीं मिला। पता काफ़ी है।', near: '🏥 पास का पुलिस स्टेशन' },
    en: { hi: n => `Hi ${n}! 👋 How can I assist you today?`, chip: '🚓 Police complaint', issue: 'Briefly describe what happened. (Type "cancel" to stop)\n🚨 If anyone is in immediate danger, call 112 first.', addr: 'Type the full address or a nearby landmark.', review: 'Check the text. WhatsApp will open and you must press Send yourself. This is not an FIR.', gps: '📍 Add my GPS', send: 'Send on WhatsApp', off: 'Cancelled.', nogps: 'Could not get GPS. The address is enough.', near: '🏥 Nearest police station' }
  };
  const t = () => T[typeof _lang === 'string' ? _lang : 'mr'] || T.mr;
  const user = () => (typeof auth !== 'undefined' && auth.currentUser) || null;
  const fullName = () => ((user() && user().displayName) || '').trim();
  const firstName = () => fullName().split(/\s+/)[0] || '';
  let draft = null, owner = null;
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };

  function review() {
    const d = draft, card = el('div', 'ai-msg ai-msg-bot kc-card');
    const body = () => `नाशिक शहर पोलीस — तक्रार / माहिती\nनाव: ${fullName() || '________'}\nघटना: ${d.issue}\nपत्ता: ${d.addr}${d.gps ? '\nGPS: ' + d.gps : ''}\n(KumbhConnect ॲपमधून नागरिकाने पाठवले)`;
    const pre = el('div', 'kc-pre', body()), link = el('a', 'kc-wa', t().send), gps = el('button', 'ai-suggest-chip', t().gps);
    const refresh = () => { pre.textContent = body(); link.href = 'https://wa.me/' + POLICE_WA + '?text=' + encodeURIComponent(body()); };
    link.target = '_blank'; link.rel = 'noopener'; gps.type = 'button';
    gps.onclick = async () => {
      try {
        const G = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Geolocation;
        const p = G ? await G.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 })
          : await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: true, timeout: 15000 }));
        d.gps = `https://maps.google.com/?q=${p.coords.latitude},${p.coords.longitude}`; refresh(); gps.remove();
      } catch (_) { aiAddMsg(t().nogps, 'bot'); }
    };
    refresh(); card.append(el('div', '', t().review), pre, gps, link);
    $('ai-chat-body').appendChild(card); card.scrollIntoView({ block: 'end' });
  }

  function start() { draft = { step: 'issue' }; aiAddMsg(t().issue, 'bot'); }

  const orig = window.sendAiMessage;
  window.sendAiMessage = function (e, retry) {
    const input = $('ai-chat-input'), text = (retry || input.value || '').trim();
    const uid = user() ? user().uid : null;
    if (uid !== owner) { draft = null; owner = uid; }
    const greet = /^(hi+|hello|hey|नमस्कार|नमस्ते|हाय)[\s!.]*$/i.test(text);
    const complain = /complain|तक्रार|शिकायत/i.test(text);
    const active = draft && draft.step !== 'done';
    if (!text || !(active || complain || (greet && firstName()))) return orig(e, retry);
    if (e) e.preventDefault();
    input.value = ''; aiAddMsg(text, 'user');
    if (active && /^(cancel|रद्द)$/i.test(text)) { draft = null; aiAddMsg(t().off, 'bot'); }
    else if (active && draft.step === 'issue') { draft.issue = text; draft.step = 'addr'; aiAddMsg(t().addr, 'bot'); }
    else if (active) { draft.addr = text; draft.step = 'done'; review(); }
    else if (complain) start();
    else aiAddMsg(t().hi(firstName()), 'bot');
  };

  const row = document.querySelector('#ai-chat-body .ai-suggest-row');
  const chip = el('button', 'ai-suggest-chip'), near = el('a', 'ai-suggest-chip');
  chip.type = 'button'; chip.onclick = start; near.target = '_blank'; near.rel = 'noopener';
  near.href = 'https://www.google.com/maps/search/?api=1&query=police+station+near+me';
  if (row) row.append(chip, near);

  const lang = window.aiApplyLang;
  window.aiApplyLang = function () {
    lang(); chip.textContent = t().chip; near.textContent = t().near;
    const w = $('ai-welcome');
    if (w && firstName() && !document.querySelector('#ai-chat-body .ai-msg-user')) w.textContent = t().hi(firstName());
  };
  window.aiApplyLang();

  const css = el('style', '');
  css.textContent = `
#ai-chat-body{background:radial-gradient(circle at 100% 0,rgba(255,153,51,.16),transparent 45%),radial-gradient(circle at 0 100%,rgba(123,22,22,.09),transparent 50%)}
#ai-chat-body .ai-msg{border-radius:20px;line-height:1.55;animation:kcIn .25s ease-out}
#ai-chat-body .ai-msg-bot{border:1px solid var(--br);box-shadow:0 6px 18px rgba(123,22,22,.09)}
#ai-chat-body .ai-msg-user{box-shadow:0 6px 18px rgba(232,93,4,.25);border-bottom-right-radius:6px}
#ai-chat-body .ai-suggest-row{display:flex;flex-wrap:wrap;gap:8px}
#ai-chat-body .ai-suggest-chip{min-height:40px;padding:8px 14px;border-radius:14px;text-decoration:none;display:inline-flex;align-items:center}
#ai-chat-form{box-shadow:0 -8px 24px rgba(123,22,22,.08)}
.kc-card{max-width:92%}.kc-pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:10px 0;padding:10px;border:1px dashed var(--br);border-radius:12px}
.kc-wa{display:block;margin-top:10px;padding:12px;border-radius:14px;background:#0b7a43;color:#fff;text-align:center;font-weight:700;text-decoration:none}
@keyframes kcIn{from{opacity:0;transform:translateY(8px)}}
@media (prefers-reduced-motion:reduce){#ai-chat-body .ai-msg{animation:none}}`;
  document.head.appendChild(css);
})();
