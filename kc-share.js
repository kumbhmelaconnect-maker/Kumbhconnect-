/* Share a picture with a caption through the phone's share menu. The caption is also copied for apps that drop it. */
window.kcShare = async function (title, body, imageUrl) {
  const text = `${title}\n\n${body}\n\nKumbhConnect ॲप: https://play.google.com/store/apps/details?id=in.kumbhconnect.nashik`;
  try { await navigator.clipboard.writeText(text); } catch (_) {}
  const C = window.Capacitor, P = (C && C.Plugins) || {};
  try {
    if (C && C.isNativePlatform() && P.Share && P.Filesystem) {
      const blob = await (await fetch(imageUrl || 'icon-512.png')).blob();
      const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
      const file = await P.Filesystem.writeFile({ path: 'kc-share.' + (blob.type === 'image/png' ? 'png' : 'jpg'), data, directory: 'CACHE' });
      await P.Share.share({ title, text, files: [file.uri], dialogTitle: 'शेअर करा' });
    } else if (navigator.share) {
      await navigator.share({ title, text });
    } else {
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
    }
  } catch (e) {
    if (!/cancel/i.test((e && e.message) || '')) alert('शेअर झाले नाही. मजकूर copy केला आहे; तो paste करा.');
  }
};
