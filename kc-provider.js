/* Provider details saved as labelled lines inside the existing servicesList field (no Rules change). */
(function () {
  const area = document.getElementById('lst-services');
  if (!area) return;
  const FIELDS = [['⏰ वेळ: ', 'कामाची वेळ (उदा. सकाळी ९ ते रात्री ८)'], ['📅 उपलब्धता: ', 'उपलब्धता (उदा. सोम–शनि)'], ['₹ अंदाजे दर: ', 'अंदाजे दर (उदा. ₹३०० पासून)'], ['📍 सेवा भाग: ', 'सेवा भाग (उदा. पंचवटी, नाशिक रोड)']];
  const inputs = FIELDS.map(([prefix, hint]) => {
    const i = document.createElement('input');
    i.type = 'text'; i.maxLength = 80; i.placeholder = hint; i.setAttribute('aria-label', hint); i.style.marginBottom = '8px';
    i.addEventListener('change', () => {
      const lines = area.value.split('\n').filter(l => l && !l.startsWith(prefix));
      if (i.value.trim()) lines.push(prefix + i.value.trim());
      const next = lines.join('\n');
      if (next.length <= 1000) area.value = next; else alert('सेवा माहिती १००० अक्षरांपेक्षा मोठी होत आहे.');
    });
    area.parentNode.insertBefore(i, area);
    return [prefix, i];
  });
  // Show saved values again when the owner returns to edit.
  area.closest('form').addEventListener('focusin', () => inputs.forEach(([prefix, i]) => {
    if (document.activeElement === i) return;
    const line = area.value.split('\n').find(l => l.startsWith(prefix));
    i.value = line ? line.slice(prefix.length) : '';
  }));
})();
