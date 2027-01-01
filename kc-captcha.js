/* "I am not a robot" check. Stops simple scripts only; real enforcement is Firebase App Check. */
(function () {
  const boxes = {};
  window.KCCaptcha = {
    show: function (formId) {
      const form = document.getElementById(formId); if (!form || boxes[formId]) return;
      const d = document.createElement('div'); d.className = 'fg';
      d.innerHTML = '<label>मी रोबोट नाही: उत्तर टाका</label><canvas width="160" height="48" style="border-radius:8px;background:#fff3e6;vertical-align:middle"></canvas> <button type="button" class="kc-art-btn" aria-label="नवीन प्रश्न">⟳</button><input inputmode="numeric" maxlength="3" aria-label="उत्तर">';
      let ans = 0;
      const fresh = () => {
        const a = 2 + Math.floor(Math.random() * 18), b = 1 + Math.floor(Math.random() * 9), g = d.querySelector('canvas').getContext('2d');
        ans = a + b; g.clearRect(0, 0, 160, 48);
        for (let i = 0; i < 6; i++) { g.strokeStyle = '#c2410c55'; g.beginPath(); g.moveTo(Math.random() * 160, Math.random() * 48); g.lineTo(Math.random() * 160, Math.random() * 48); g.stroke(); }
        g.font = 'bold 28px serif'; g.fillStyle = '#5a1e00'; g.fillText(a + ' + ' + b + ' = ?', 14, 34);
        d.querySelector('input').value = '';
      };
      d.querySelector('button').onclick = fresh;
      form.insertBefore(d, form.querySelector('[type=submit]'));
      boxes[formId] = { check: () => { const ok = Number(d.querySelector('input').value) === ans; fresh(); return ok; } };
      fresh();
    },
    ok: function (formId) { return !boxes[formId] || boxes[formId].check(); }
  };
  window.KCCaptcha.show('kca-f-register');
})();
