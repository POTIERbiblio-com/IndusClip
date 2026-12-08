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

// ===== Lecteur de clips de démonstration =====
{
  const C = window.CLIPS || {};
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const lineHTML = (txt, cls, base) => {
    let k = 0;
    let on = false;
    return `<div class="${cls}">` + txt.split(' ').map(w => {
      let hl = on;
      if (w.startsWith('*')) { w = w.slice(1); hl = true; on = true; }
      if (w.endsWith('*')) { w = w.slice(0, -1); on = false; }
      return `<span class="${hl ? 'hl' : ''}" style="animation-delay:${base + (k++) * 90}ms">${esc(w)}</span>`;
    }).join(' ') + '</div>';
  };
  const capHTML = (lines) => { if (!lines) return ''; let base = 0, out = '';
    lines.forEach(([t, cls]) => { out += lineHTML(t, cls || 'l1', base); base += t.split(' ').length * 90; }); return out; };

  document.querySelectorAll('.clip[data-clip]').forEach(el => {
    const scenes = C[el.dataset.clip]; if (!scenes) return;
    const total = scenes.reduce((a, s) => a + s.d, 0);
    const still = el.dataset.static !== undefined;
    el.innerHTML = `<div class="bg"></div><div class="fr"><img alt=""></div><div class="cap top"></div><div class="cap bot"></div>
      <div class="bar"><i></i></div><p class="mus"><b></b><b></b><b></b><b></b><em>♪ musique</em></p>
      <div class="end"><div><b>INDUSCLIP</b><span>${esc(el.dataset.end || 'Clips pour l\'industrie')}</span></div></div>
      <button class="pp" aria-label="Pause">❚❚</button>`;
    const bg = el.querySelector('.bg'), fr = el.querySelector('.fr'), img = fr.querySelector('img'),
          top = el.querySelector('.cap.top'), bot = el.querySelector('.cap.bot'), bar = el.querySelector('.bar i'),
          end = el.querySelector('.end'), pp = el.querySelector('.pp');
    scenes.forEach(s => { const p = new Image(); p.src = s.img; });
    let idx = -1, timer = null, playing = false, elapsed = 0, visible = false;
    const show = i => {
      const s = scenes[i]; idx = i;
      el.querySelectorAll('.emo').forEach(e => e.remove());
      const ST = window.STK || {};
      end.classList.toggle('on', !!s.end);
      bg.style.backgroundImage = `url("${s.img}")`; img.src = s.img;
      fr.className = 'fr' + (s.frame === 'tall' ? ' tall' : '');
      void fr.offsetWidth;
      fr.classList.add(s.fx || 'zoom'); if (s.beat) fr.classList.add('beat');
      top.innerHTML = capHTML(s.top); bot.innerHTML = capHTML(s.bot);
      if (s.st && ST[s.st]) { const e = document.createElement('div'); e.className = 'emo'; e.innerHTML = ST[s.st]; el.appendChild(e); }
      elapsed = scenes.slice(0, i).reduce((a, x) => a + x.d, 0);
      bar.style.transition = 'none'; bar.style.width = (elapsed / total * 100) + '%'; void bar.offsetWidth;
      bar.style.transition = `width ${s.d}ms linear`; bar.style.width = ((elapsed + s.d) / total * 100) + '%';
      if (still) return;
      clearTimeout(timer); timer = setTimeout(() => show((i + 1) % scenes.length), s.d);
    };
    if (still) { el.querySelectorAll('.bar,.mus,.pp').forEach(x => x.remove()); show(+el.dataset.static || 0); return; }
    const play = () => { if (playing) return; playing = true; el.classList.remove('paused'); pp.textContent = '❚❚'; show(idx < 0 ? 0 : idx); };
    const pause = () => { playing = false; clearTimeout(timer); el.classList.add('paused'); pp.textContent = '▶'; };
    el.addEventListener('click', () => playing ? pause() : play());
    new IntersectionObserver(es => es.forEach(e => {
      visible = e.isIntersecting;
      if (visible && !reduce && !el.classList.contains('paused')) play(); else if (!visible && playing) { clearTimeout(timer); playing = false; }
    }), { threshold: .4 }).observe(el);
    if (reduce) { show(0); clearTimeout(timer); el.classList.add('paused'); pp.textContent = '▶'; }
  });
}
