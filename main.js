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

// ===== Lecteur de clips v2 : plein écran, scènes métier, deux niveaux de vocabulaire =====
{
  const C = window.CLIPS || {};
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = t => String(t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const words = (txt, base) => { let on = false, k = 0;
    return txt.split(' ').map(w => { let hl = on;
      const m = w.match(/^(\*?)(.*?)(\*?)([.,!?:;»]*)$/); w = m[2] + m[4];
      if (m[1]) { hl = true; on = true; }
      if (m[3]) { on = false; }
      return `<span class="${hl ? 'hl' : ''}" style="animation-delay:${base + (k++) * 110}ms">${esc(w)}</span>`; }).join(' '); };
  const capHTML = lines => { if (!lines) return ''; let b = 0;
    return lines.map(t => { const h = `<div>${words(t, b)}</div>`; b += t.split(' ').length * 110; return h; }).join(''); };

  const G = {
    label: s => `<div class="g-label"><div class="lab"><div class="lh"><b>COLIS</b><span>1 / 1</span></div>
      <div class="addr"><i></i><i></i><i style="width:55%"></i></div><div class="bc">${'<i></i>'.repeat(26)}</div>
      <div class="ln">FR-75-${s.code || '4821'}</div><div class="laser"></div></div></div>`,
    map: s => { const st = s.stops || ['Entrepôt', 'Plateforme', 'Client'];
      return `<div class="g-map"><svg viewBox="0 0 300 300" aria-hidden="true">
        <path class="road" d="M50 230 C 90 140, 160 230, 150 150 S 230 60, 250 70"/>
        <path class="route" d="M50 230 C 90 140, 160 230, 150 150 S 230 60, 250 70"/>
        <circle cx="50" cy="230" r="11"/><circle cx="150" cy="150" r="11"/><circle cx="250" cy="70" r="11"/>
        <text x="50" y="262">${esc(st[0])}</text><text x="150" y="182">${esc(st[1])}</text><text x="250" y="45">${esc(st[2])}</text>
        <g class="veh"><g transform="scale(1.6) translate(-20 -14)">${s.mode === 'train'
          ? '<rect x="2" y="3" width="36" height="15" rx="5" fill="#fff"/><rect x="6" y="6" width="10" height="6" rx="1" fill="#143A66"/><rect x="20" y="6" width="10" height="6" rx="1" fill="#143A66"/><rect x="2" y="13" width="36" height="2" fill="#F26A1B"/><circle cx="10" cy="20" r="3" fill="#0B1F38"/><circle cx="30" cy="20" r="3" fill="#0B1F38"/>'
          : '<rect x="1" y="4" width="24" height="14" rx="2" fill="#fff"/><path d="M25 8h7l6 6v4H25z" fill="#F26A1B"/><circle cx="9" cy="20" r="3.5" fill="#0B1F38"/><circle cx="31" cy="20" r="3.5" fill="#0B1F38"/>'}</g>
        <animateMotion dur="2.6s" begin="indefinite" fill="freeze" rotate="auto" path="M50 230 C 90 140, 160 230, 150 150 S 230 60, 250 70"/></g></svg></div>`; },
    check: (s, v) => `<div class="g-check"><ul>${(s.items[v] || s.items.pub).map((t, k) =>
      `<li style="animation-delay:${300 + k * 450}ms"><b>${k + 1}</b><span>${esc(t)}</span><em>✓</em></li>`).join('')}</ul></div>`,
  };

  document.querySelectorAll('.vc[data-clip]').forEach(el => {
    const scenes = C[el.dataset.clip]; if (!scenes) return;
    const still = el.dataset.static !== undefined;
    const total = scenes.reduce((a, s) => a + s.d, 0);
    const wrap = el.closest('.vcwrap');
    el.innerHTML = `<div class="stage"></div><div class="bar"><i></i></div>
      <p class="mus"><b></b><b></b><b></b><b></b><em>♪ musique</em></p><button class="pp" aria-label="Pause">❚❚</button>`;
    const stage = el.querySelector('.stage'), bar = el.querySelector('.bar i'), pp = el.querySelector('.pp');
    let idx = -1, timer = null, playing = false;
    const v = () => (wrap && wrap.dataset.v) || 'pub';
    const show = i => {
      const s = scenes[i]; idx = i;
      const cap = s.cap ? (s.cap[v()] || s.cap.pub) : null;
      let media = '';
      if (s.k === 'photo' || s.k === 'talk') media = `<div class="media ${s.fx || 'zoom'}"><img src="${s.img}" alt=""></div>`;
      else if (s.k === 'end') media = `<div class="g-end"><div><span class="lg"></span><b>Indus<span>Clip</span></b><p>${esc(s.line || '')}</p></div></div>`;
      else media = G[s.k](s, v());
      stage.innerHTML = media + (s.k !== 'end' ? '<div class="shade"></div>' : '')
        + (s.tag ? `<div class="tag2">${esc(s.tag)}</div>` : '')
        + (s.k === 'talk' ? `<div class="who"><b>${esc(s.who)}</b>${s.org ? `<span>${esc(s.org)}</span>` : ''}</div>` : '')
        + (cap ? `<div class="sub2">${capHTML(cap)}</div>` : '');
      if (s.k === 'end') stage.querySelector('.lg').innerHTML = document.querySelector('.logo svg') ? document.querySelector('.logo svg').outerHTML : '';
      const am = stage.querySelector('animateMotion'); if (am && am.beginElement) setTimeout(() => { try { am.beginElement(); am.parentNode.style.opacity = 1; } catch (e) {} }, 300);
      if (still) { stage.classList.add('frozen'); return; }
      stage.classList.remove('cut'); void stage.offsetWidth; stage.classList.add('cut');
      const el0 = scenes.slice(0, i).reduce((a, x) => a + x.d, 0);
      bar.style.transition = 'none'; bar.style.width = (el0 / total * 100) + '%'; void bar.offsetWidth;
      bar.style.transition = `width ${s.d}ms linear`; bar.style.width = ((el0 + s.d) / total * 100) + '%';
      clearTimeout(timer); timer = setTimeout(() => show((i + 1) % scenes.length), s.d);
    };
    if (still) { el.querySelectorAll('.bar,.mus,.pp').forEach(x => x.remove()); show(+el.dataset.static || 0); return; }
    const play = () => { if (playing) return; playing = true; el.classList.remove('paused'); pp.textContent = '❚❚'; show(idx < 0 ? 0 : idx); };
    const pause = () => { playing = false; clearTimeout(timer); el.classList.add('paused'); pp.textContent = '▶'; };
    el.addEventListener('click', () => playing ? pause() : play());
    if (wrap) wrap.querySelectorAll('[data-setv]').forEach(b => b.addEventListener('click', () => {
      wrap.dataset.v = b.dataset.setv;
      wrap.querySelectorAll('[data-setv]').forEach(x => x.setAttribute('aria-pressed', x === b));
      el.classList.remove('paused'); playing = true; pp.textContent = '❚❚'; show(0);
    }));
    new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && !reduce && !el.classList.contains('paused')) play();
      else if (!e.isIntersecting && playing) { clearTimeout(timer); playing = false; }
    }), { threshold: .4 }).observe(el);
    if (reduce) { show(0); clearTimeout(timer); el.classList.add('paused'); pp.textContent = '▶'; }
  });
}
