/* Share with a thumbnail-style preview: the direct image link (like an imgbb link) shows an
   image preview in WhatsApp/Instagram/Facebook when pasted, without attaching the raw file.
   Only the gallery's downscaled Cloudinary preview is ever shared - the original stays
   private in the artist's own Google Drive and is never attached or linked here. */
window.kcShare = async function (title, body, id, isArticle) {
  const lines = [title, '', body];
  if (id) lines.push('', 'कलाकृती पाहा: https://kumbhmelaconnect-maker.github.io/Kumbhconnect-/art-share.html?id=' + encodeURIComponent(id) + (isArticle ? '&type=article' : ''));
  lines.push('', 'KumbhConnect ॲप मध्ये अनुभव घ्या: https://play.google.com/store/apps/details?id=in.kumbhconnect.nashik');
  const text = lines.join('\n');
  try { await navigator.clipboard.writeText(text); } catch (_e) { /* clipboard is a convenience only */ }
  try {
    const C = window.Capacitor, P = (C && C.Plugins) || {};
    if (C && typeof C.isNativePlatform === 'function' && C.isNativePlatform() && P.Share && typeof P.Share.share === 'function') {
      await P.Share.share({ title: title || 'KumbhConnect', text: text, dialogTitle: 'शेअर करा' });
    } else if (typeof navigator.share === 'function') {
      await navigator.share({ title: title || 'KumbhConnect', text: text });
    } else {
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
    }
  } catch (e) {
    const msg = (e && e.message) || '';
    if (!/cancel/i.test(msg) && !/AbortError/i.test((e && e.name) || '')) {
      alert('शेअर झाले नाही. मजकूर copy केला आहे; तो कुठेही paste करा.');
    }
  }
};
