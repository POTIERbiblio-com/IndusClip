{
  // Apparition des blocs au défilement
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: 0.18 });
  document.querySelectorAll('.rv,.rv-l,.rv-r,.rv-z,.episode').forEach(el => io.observe(el));

  // Compteurs animés
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const co = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target, end = +el.dataset.count, suf = el.dataset.suffix || '';
    co.unobserve(el);
    if (reduce) { el.textContent = end + suf; return; }
    const t0 = performance.now(), d = 1400;
    const step = t => { const p = Math.min(1, (t - t0) / d); el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + suf; if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: 0.5 });
  document.querySelectorAll('[data-count]').forEach(el => co.observe(el));

  // Liste à cocher "Vous vous reconnaissez ?"
  const box = document.getElementById('checker');
  if (box) {
    const inputs = box.querySelectorAll('input'), bar = box.querySelector('.meter span'),
          vt = box.querySelector('.vt'), vp = box.querySelector('.vp');
    const upd = () => {
      const n = [...inputs].filter(x => x.checked).length, pct = Math.round(n / inputs.length * 100);
      bar.style.width = pct + '%';
      if (n === 0) { vt.textContent = 'Cochez ce qui vous ressemble'; vp.textContent = 'On vous dit si IndusClip est fait pour vous.'; }
      else if (n <= 2) { vt.textContent = 'Les clips peuvent vous aider'; vp.textContent = 'Commencez par le test gratuit : 3 clips, sans engagement.'; }
      else { vt.textContent = 'IndusClip est fait pour vous'; vp.textContent = "L'offre Essentiel correspond à votre besoin. Testez d'abord avec 3 clips offerts."; }
    };
    inputs.forEach(x => x.addEventListener('change', upd)); upd();
  }
}
