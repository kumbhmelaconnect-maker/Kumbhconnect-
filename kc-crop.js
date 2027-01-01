/* Square photo cropper: drag, pinch, zoom, rotate. KCCrop(file) -> Promise<File|null> */
window.KCCrop = async function (file) {
  const url = URL.createObjectURL(file), img = new Image();
  img.src = url; try { await img.decode(); } finally { URL.revokeObjectURL(url); }
  return new Promise(done => {
    const S = 512, w = document.createElement('div'); w.className = 'kc-art-panel'; w.style.cssText = 'z-index:9999;text-align:center';
    w.innerHTML = '<h3>फोटो क्रॉप करा</h3><canvas width="512" height="512" style="width:min(86vw,360px);touch-action:none;border-radius:16px;background:#000"></canvas><p><label>Zoom <input type="range" min="1" max="4" step="0.01" value="1"></label></p>';
    const cv = w.querySelector('canvas'), g = cv.getContext('2d'), z = w.querySelector('input'), pts = new Map();
    let x = 0, y = 0, rot = 0;
    function draw(ring) {
      const side = rot % 2, iw = side ? img.height : img.width, ih = side ? img.width : img.height;
      const k = Math.max(S / iw, S / ih) * z.value, mx = (iw * k - S) / 2, my = (ih * k - S) / 2;
      x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y));
      g.clearRect(0, 0, S, S); g.save(); g.translate(S / 2 + x, S / 2 + y); g.rotate(rot * Math.PI / 2); g.scale(k, k);
      g.drawImage(img, -img.width / 2, -img.height / 2); g.restore();
      if (ring !== false) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 2, 0, 7); g.stroke(); }
    }
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, e); };
    cv.onpointerup = cv.onpointercancel = e => pts.delete(e.pointerId);
    cv.onpointermove = e => {
      const p = pts.get(e.pointerId); if (!p) return;
      const r = S / cv.clientWidth, o = [...pts.values()].find(q => q.pointerId !== e.pointerId);
      if (o) z.value = z.value * (Math.hypot(e.clientX - o.clientX, e.clientY - o.clientY) / (Math.hypot(p.clientX - o.clientX, p.clientY - o.clientY) || 1));
      else { x += (e.clientX - p.clientX) * r; y += (e.clientY - p.clientY) * r; }
      pts.set(e.pointerId, e); draw();
    };
    z.oninput = () => draw();
    const btn = (t, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'kc-art-btn'; b.textContent = t; b.onclick = fn; w.appendChild(b); };
    const end = v => { w.remove(); done(v); };
    btn('⟳ फिरवा', () => { rot = (rot + 1) % 4; draw(); });
    btn('रद्द करा', () => end(null));
    btn('✔ वापरा', () => { draw(false); cv.toBlob(b => end(b && new File([b], 'avatar.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.88); });
    document.body.appendChild(w); draw();
  });
};
