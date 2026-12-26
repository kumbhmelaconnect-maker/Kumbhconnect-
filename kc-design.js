/* Cards rise in as they scroll into view. Content stays visible if this script does not run. */
(function () {
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(list => list.forEach(x => {
    if (!x.isIntersecting) return;
    x.target.classList.add('kc-reveal');
    io.unobserve(x.target);
  }), { threshold: 0.1 });
  document.querySelectorAll('[class$="card"],[class*="card "]').forEach(el => io.observe(el));
})();
