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

// ===== Lecteur de clips v3 : aperçu muet dans la page, plein écran avec le son au toucher =====
{
  const C = window.CLIPS || {};
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = t => String(t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plain = lines => (lines || []).join(' ').replace(/\*/g, '').replace(/[«»]/g, '');
  const words = (txt, base, step) => { let on = false, k = 0; const out = []; let grp = null;
    txt.split(' ').forEach(w => { const m = w.match(/^(\*?)(.*?)(\*?)([.,!?:;»]*)$/); w = m[2] + m[4];
      if (m[1]) on = true; const hl = on; if (m[3]) on = false;
      if (hl) { if (!grp) { grp = { ws: [], k: k++ }; out.push(grp); } grp.ws.push(w); if (!on) grp = null; }
      else { grp = null; out.push({ w, k: k++ }); } });
    return out.map(x => x.ws ? `<span class="hl" style="animation-delay:${base + x.k * step}ms">${esc(x.ws.join(' '))}</span>`
      : `<span style="animation-delay:${base + x.k * step}ms">${esc(x.w)}</span>`).join(' '); };
  const capHTML = (lines, step) => { if (!lines) return ''; let b = 0;
    return lines.map(t => { const h = `<div>${words(t, b, step)}</div>`; b += t.split(' ').length * step; return h; }).join(''); };
  const ICO = {
    snd: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    voice: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    replay: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.5-5.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M4 4v5h5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5z" fill="currentColor"/></svg>',
  };

  // ---------- Son : musique rythmée + bruitages, générés dans le navigateur ----------
  const Audio = (() => {
    let ctx = null, master, music, sfx, noiseBuf, timer = null, next = 0, step = 0, on = true, P = null;
    const midi = n => 440 * Math.pow(2, (n - 69) / 12);
    // Une ambiance par univers : tempo, accords, instrument, percussions légères (jamais de grosse caisse)
    const PRESETS = {
      colis:   { bpm: 112, ch: [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]], arp: 'triangle', arpPat: [0, 1, 2, 1, 0, 2, 1, 2], arpVol: .05, shaker: true, padVol: .012, bass: 'sine' },
      atelier: { bpm: 96,  ch: [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]], arp: 'square', arpPat: [0, -1, 0, 2, -1, 0, 1, -1], arpVol: .018, tick: true, padVol: .014, bass: 'triangle' },
      train:   { bpm: 84,  ch: [[51, 55, 58], [46, 50, 53], [48, 51, 55], [44, 48, 51]], arp: 'sine', arpPat: [0, 2, 1, 2, 0, 2, 1, 2], arpVol: .06, padVol: .02, bass: 'sine' },
      podcast: { bpm: 78,  ch: [[53, 57, 60, 64], [50, 53, 57, 60], [46, 50, 53, 57], [48, 52, 55, 58]], arp: 'sine', arpPat: [-1, 1, -1, 2, -1, 3, -1, 1], arpVol: .045, rim: true, padVol: .016, bass: 'sine' },
      '5s':    { bpm: 100, ch: [[55, 59, 62], [50, 54, 57], [52, 55, 59], [48, 52, 55]], arp: 'sine', arpPat: [0, 1, 2, 1, 2, 1, 0, 2], arpVol: .07, marimba: true, padVol: .01, bass: 'sine' },
    };
    const init = () => {
      if (ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = .9; master.connect(ctx.destination);
      const comp = ctx.createDynamicsCompressor(); comp.connect(master);
      music = ctx.createGain(); music.gain.value = .6; music.connect(comp);
      sfx = ctx.createGain(); sfx.gain.value = .35; sfx.connect(comp);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    };
    const env = (g, t, a, peak, dec) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); };
    const noise = (t, dur, type, freq, peak, out, q = 1) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain();
      env(g, t, .002, peak, dur); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + dur + .05); return f; };
    const tone = (t, freq, dur, type, peak, out, a = .005) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600;
      const g = ctx.createGain(); env(g, t, a, peak, dur); o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + a + dur + .05); return o; };
    const pad = (t, notes, dur, vol) => { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.connect(music);
      notes.forEach(n => [-5, 5].forEach(det => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = det;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + .6); g.gain.setValueAtTime(vol, t + dur - .5); g.gain.linearRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(f); o.start(t); o.stop(t + dur + .05); })); };
    const tick = () => {
      const S8 = 60 / P.bpm / 2;
      while (next < ctx.currentTime + .2) {
        const bar = Math.floor(step / 8) % 4, s = step % 8, t = next, ch = P.ch[bar];
        if (s === 0) { pad(t, ch, S8 * 8, P.padVol); tone(t, midi(ch[0] - 12), S8 * 6, P.bass, .16, music, .05); }
        const ai = P.arpPat[s]; if (ai >= 0) tone(t, midi(ch[ai % ch.length] + 12), P.marimba ? .25 : S8 * 1.4, P.arp, P.arpVol, music, P.marimba ? .002 : .01);
        if (P.shaker) noise(t, .04, 'highpass', 7500, s % 2 ? .05 : .025, music);
        if (P.tick && s % 2 === 0) noise(t, .02, 'bandpass', 3200, .06, music, 6);
        if (P.rim && (s === 2 || s === 6)) noise(t, .05, 'bandpass', 1400, .05, music, 3);
        next += S8; step++;
      }
    };
    return {
      get BEAT() { return 60000 / (P ? P.bpm : 100); },
      unlock() { init(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
      start(key) { if (!ctx) return; P = PRESETS[key] || PRESETS.colis; clearInterval(timer); next = ctx.currentTime + .05; step = 0; timer = setInterval(tick, 30); tick(); },
      stop() { clearInterval(timer); timer = null; },
      set on(v) { on = v; if (master) master.gain.setTargetAtTime(v ? .9 : 0, ctx.currentTime, .05); },
      get on() { return on; },
      duck(d) { if (music) music.gain.setTargetAtTime(d ? .2 : .6, ctx.currentTime, .12); },
      beep(delay = 0) { if (!ctx) return; const t = ctx.currentTime + delay; tone(t, 1760, .06, 'sine', .15, sfx); tone(t + .08, 2350, .07, 'sine', .15, sfx); },
      ding(delay = 0) { if (!ctx) return; const t = ctx.currentTime + delay; tone(t, 1320, .3, 'sine', .08, sfx); },
      engine() {},
      chime() { if (!ctx) return; const t = ctx.currentTime; [72, 76, 79].forEach((n, k) => tone(t + k * .12, midi(n), .7, 'sine', .08, sfx)); },
    };
  })();

  // ---------- Voix off : fichiers MP3 enregistrés (voix/clip-pub-0.mp3…), seulement si fournis ----------
  const VO = window.VO || {};
  const Voice = (() => {
    let cur = null, on = true;
    return {
      ok: true, set on(x) { on = x; if (!x && cur) cur.pause(); }, get on() { return on; },
      say(url, done) { if (!on || !url) { done && done(false); return; }
        if (cur) cur.pause(); const a = new window.Audio(url); cur = a; let fin = false;
        const end = () => { if (!fin) { fin = true; done && done(true); } };
        a.onended = end; a.onerror = end; a.play().catch(end); },
      stop() { if (cur) cur.pause(); },
    };
  })();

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
  const logoSVG = () => { const l = document.querySelector('.logo svg'); return l ? l.outerHTML : ''; };

  G.count = (s, v) => `<div class="g-count"><b data-to="${s.g.to}" data-suf="${esc(s.g.suf || '')}">0</b><span>${esc((s.g.lab[v] || s.g.lab.pub))}</span></div>`;
  G.end = (s, v) => `<div class="g-end"><div><span class="lg">${logoSVG()}</span><b>Indus<span>Clip</span></b><p>${esc(s.g.line[v] || s.g.line.pub)}</p></div></div>`;
  const VSRC = (id, big) => (big ? [720, 360] : [360]).map(q => `<source src="https://assets.mixkit.co/videos/${id}/${id}-${q}.mp4" type="video/mp4">`).join('');
  const TRANS = ['push', 'zoom', 'blur', 'leak', 'rise', 'zoom'];
  const KB = ['kb-in', 'kb-l', 'kb-r', 'kb-up'];

  // Monte un lecteur dans un élément .vc. big = plein écran avec le son.
  const mount = (el, o) => {
    const beats = C[el.dataset.clip]; if (!beats) return null;
    const big = !!o.big, still = !!o.still;
    const PL = (window.CPLACE || {})[el.dataset.clip];
    el.innerHTML = `<div class="stage"><div class="layers"></div><div class="ovl"></div><div class="flash"></div>${PL ? `<div class="place"><svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" fill="currentColor"/></svg>${esc(PL)}</div>` : ''}</div>${still ? '' : '<div class="bar"><i></i></div>'}`;
    const layers = el.querySelector('.layers'), ovl = el.querySelector('.ovl'), flash = el.querySelector('.flash'), bar = el.querySelector('.bar i');
    let idx = -1, timers = [], playing = false, token = 0, cutN = 0;
    const clear = () => { timers.forEach(clearTimeout); timers = []; };
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const base = b => (b.g && b.g.t === 'end') ? 3600 : Math.max(4400, Math.round(b.d * 1.6));
    const dur = b => big ? Math.max(3, Math.round(base(b) / Audio.BEAT)) * Audio.BEAT : base(b);
    const total = () => beats.reduce((a, b) => a + dur(b), 0);
    // Storyboard (structure du scénario) sous le clip
    const sb = o.sb;
    if (sb && !sb.childElementCount) { const T = beats.reduce((a, b) => a + b.d, 0); const parts = [];
      beats.forEach((b, i) => { const l = parts[parts.length - 1]; if (l && l.p === b.p) { l.d += b.d; l.to = i; } else parts.push({ p: b.p, d: b.d, from: i, to: i }); });
      sb.innerHTML = parts.map(x => `<span data-from="${x.from}" data-to="${x.to}" style="flex:${x.d}"><i></i>${esc((window.CPARTS || {})[x.p] || x.p)}</span>`).join(''); }
    const mark = i => { if (sb) sb.querySelectorAll('span').forEach(s => s.classList.toggle('on', i >= +s.dataset.from && i <= +s.dataset.to)); };
    let beatN = 0;
    const addShot = (b, id, first, inBeat) => {
      const ly = document.createElement('div');
      const tr = still || (first && cutN === 0) ? '' : inBeat ? 'blur' : TRANS[beatN++ % TRANS.length];
      ly.className = 'ly' + (tr ? ' in-' + tr : '');
      const prev = layers.lastElementChild; if (prev && tr) prev.className = prev.className.replace(/ ?(in|out)-\w+/g, '') + ' out-' + tr;
      if (tr === 'leak') { flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); }
      ly.style.backgroundImage = `url("${b.img}")`;
      if (id) { ly.innerHTML = `<video muted playsinline loop preload="${still ? 'metadata' : 'auto'}" class="${KB[(cutN + id) % KB.length]}">${VSRC(id, big)}</video>`;
        const vd = ly.firstChild; vd.muted = true;
        vd.addEventListener('playing', () => vd.classList.add('ok'));
        vd.addEventListener('loadeddata', () => { if (still) { try { vd.currentTime = 1.2; } catch (e) {} vd.classList.add('ok'); } });
        if (!still) { const pr = vd.play(); pr && pr.catch && pr.catch(() => {}); } }
      layers.appendChild(ly); cutN++;
      while (layers.children.length > 2) layers.firstChild.remove();
      if (layers.children.length === 2) { const old = layers.firstChild; setTimeout(() => { if (old.parentNode && layers.children.length > 1 && old !== layers.lastChild) old.remove(); }, 950); }
    };
    const show = i => {
      const b = beats[i]; idx = i; const my = ++token; const v = o.v(); clear(); mark(i);
      const cap = b.cap ? (b.cap[v] || b.cap.pub) : null;
      const hook = b.p === 'hook';
      ovl.innerHTML = (b.g ? G[b.g.t]({ ...b, ...b.g, items: b.g.items ? b.g.items : undefined, g: b.g }, v) : '')
        + (b.tag ? `<div class="tag2">${esc(b.tag)}</div>` : '')
        + (b.who ? `<div class="who"><b>${esc(b.who[0])}</b><span>${esc(b.who[1] || '')}</span></div>` : '')
        + (cap ? `<div class="${hook ? 'hookt' : 'sub2'}">${capHTML(cap, hook ? 90 : 70)}</div>` : '');
      ovl.classList.toggle('hasg', !!b.g && b.g.t !== 'end');
      const am = ovl.querySelector('animateMotion');
      if (am && am.beginElement) setTimeout(() => { try { am.beginElement(); am.parentNode.style.opacity = 1; } catch (e) {} }, 300);
      const cnt = ovl.querySelector('.g-count b');
      if (cnt) { const to = +cnt.dataset.to, suf = cnt.dataset.suf, t0 = performance.now();
        const st = t => { const k = Math.min(1, (t - t0) / 1100); cnt.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))) + suf; if (k < 1 && !still) requestAnimationFrame(st); };
        if (still) cnt.textContent = to + suf; else requestAnimationFrame(st); }
      const d = dur(b), shots = (b.v.length ? b.v : [null]).slice(0, 2);
      if (still) { layers.innerHTML = ''; addShot(b, shots[0], true); el.querySelector('.stage').classList.add('frozen'); return; }
      if (b.g && b.g.t === 'end') { layers.innerHTML = ''; }
            shots.forEach((id, k) => later(() => { if (my === token) addShot(b, id, k === 0 && i === 0, k > 0); }, Math.round(k * d / shots.length)));
      // précharge le plan suivant
      const nb = beats[(i + 1) % beats.length]; if (nb && nb.v[0]) { const pv = document.createElement('video'); pv.preload = 'auto'; pv.muted = true; pv.innerHTML = VSRC(nb.v[0], big); }
      const t0 = beats.slice(0, i).reduce((a, x) => a + dur(x), 0), T = total();
      bar.style.transition = 'none'; bar.style.width = (t0 / T * 100) + '%'; void bar.offsetWidth;
      bar.style.transition = `width ${d}ms linear`; bar.style.width = ((t0 + d) / T * 100) + '%';
      const last = i === beats.length - 1;
      const go = () => { if (my !== token || !playing) return; if (last && big) { o.onEnd && o.onEnd(); playing = false; return; } show((i + 1) % beats.length); };
      if (big) {
        if (b.g && b.g.t === 'label') Audio.beep(.9);
        if (b.g && b.g.t === 'map') Audio.engine();
        if (b.g && b.g.t === 'check') (b.g.items[v] || b.g.items.pub).forEach((_, k) => Audio.ding(.3 + k * .45));
        if (b.g && (b.g.t === 'end' || b.g.t === 'count')) Audio.chime();
        const vo = VO[el.dataset.clip] && VO[el.dataset.clip][v] && VO[el.dataset.clip][v][i];
        let spoke = !(Voice.on && vo), waited = false;
        const maybe = () => { if (spoke && waited) go(); };
        if (!spoke) { Audio.duck(true); Voice.say(vo, () => { Audio.duck(false); setTimeout(() => { spoke = true; maybe(); }, 250); }); }
        later(() => { waited = true; maybe(); }, d);
      } else later(go, d);
    };
    const ctl = {
      play() { if (playing) return; playing = true; show(idx < 0 ? 0 : idx); },
      pause() { playing = false; token++; clear(); layers.querySelectorAll('video').forEach(x => x.pause()); },
      restart() { playing = true; cutN = 0; show(0); },
      redraw() { if (idx >= 0) show(idx); },
      get playing() { return playing; },
    };
    if (still) show(+el.dataset.static || 0);
    return ctl;
  };

  // ---------- Visionneuse plein écran ----------
  let box = null;
  const openViewer = (key, v0) => {
    if (!C[key] || box) return;
    Audio.unlock(); Audio.start(key);
    let v = v0 || 'pub';
    box = document.createElement('div'); box.className = 'vbox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    box.innerHTML = `<div class="vc big" data-clip="${key}"></div>
      <div class="vtop"><div class="vtog dark" role="group" aria-label="Vocabulaire"><button type="button" data-setv="pub" aria-pressed="${v === 'pub'}">Grand public</button><button type="button" data-setv="pro" aria-pressed="${v === 'pro'}">Pro</button></div>
      <span class="vbtns"><button type="button" class="ib" data-a="snd" aria-label="Couper le son">${ICO.snd}</button>${VO[key] ? `<button type="button" class="ib on" data-a="voice" aria-label="Voix off">${ICO.voice}</button>` : ''}<button type="button" class="ib" data-a="close" aria-label="Fermer">${ICO.close}</button></span></div>
      <div class="vend" hidden><button type="button" class="btn" data-a="replay">${ICO.replay} Revoir</button><a class="btn soft" href="contact.html?type=offert">Recevoir 3 clips offerts</a></div>
      <p class="vnote">Démo : musique et bruitages. Sur vos clips : la vraie voix de la personne filmée.</p>`;
    document.body.appendChild(box); document.documentElement.classList.add('noscroll');
    const vc = box.querySelector('.vc'), endEl = box.querySelector('.vend');
    const p = mount(vc, { big: true, v: () => v, onEnd: () => { endEl.hidden = false; } });
    const snd = box.querySelector('[data-a=snd]'); Audio.on = true;
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) { if (e.target === vc || vc.contains(e.target)) { p.playing ? p.pause() : (endEl.hidden = true, p.play()); vc.classList.toggle('paused', !p.playing); if (!p.playing) Voice.stop(); } return; }
      if (b.dataset.setv) { v = b.dataset.setv; box.querySelectorAll('[data-setv]').forEach(x => x.setAttribute('aria-pressed', x === b)); endEl.hidden = true; vc.classList.remove('paused'); p.restart(); }
      const a = b.dataset.a;
      if (a === 'close') close();
      if (a === 'replay') { endEl.hidden = true; p.restart(); }
      if (a === 'snd') { Audio.on = !Audio.on; snd.innerHTML = Audio.on ? ICO.snd : ICO.mute; snd.setAttribute('aria-label', Audio.on ? 'Couper le son' : 'Remettre le son'); if (!Audio.on) Voice.on = false, box.querySelector('[data-a=voice]')?.classList.remove('on'); }
      if (a === 'voice') { Voice.on = !Voice.on; b.classList.toggle('on', Voice.on); }
    });
    try { history.pushState({ vbox: 1 }, ''); } catch (e) {}
    Voice.on = true;
    p.play();
    const req = box.requestFullscreen || box.webkitRequestFullscreen; if (req && matchMedia('(max-width: 700px)').matches) { try { const r = req.call(box); r && r.catch && r.catch(() => {}); } catch (e) {} }
    box.querySelector('[data-a=close]').focus({ preventScroll: true });
    box._p = p;
  };
  const close = (fromPop) => {
    if (!box) return; box._p && box._p.pause(); Voice.stop(); Audio.stop();
    if (document.fullscreenElement) { try { document.exitFullscreen(); } catch (e) {} }
    box.remove(); box = null; document.documentElement.classList.remove('noscroll');
    if (!fromPop) { try { if (history.state && history.state.vbox) history.back(); } catch (e) {} }
  };
  addEventListener('popstate', () => close(true));
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  // ---------- Vraies vidéos (fichiers MP4 montés) ----------
  const REAL = window.REAL || {};
  const openReal = (key) => {
    if (box) return;
    box = document.createElement('div'); box.className = 'vbox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    box.innerHTML = `<video class="rvid" src="${REAL[key]}" playsinline autoplay></video>
      <div class="vtop"><span></span><span class="vbtns"><button type="button" class="ib" data-a="close" aria-label="Fermer">${ICO.close}</button></span></div>
      <div class="vend" hidden><button type="button" class="btn" data-a="replay">${ICO.replay} Revoir</button><a class="btn soft" href="contact.html">Recevoir 3 clips offerts</a></div>`;
    document.body.appendChild(box); document.documentElement.classList.add('noscroll');
    const vd = box.querySelector('video'), endEl = box.querySelector('.vend');
    vd.muted = false; const pr = vd.play(); pr && pr.catch && pr.catch(() => {});
    vd.addEventListener('ended', () => endEl.hidden = false);
    box.addEventListener('click', e => { const b = e.target.closest('button');
      if (!b) { if (e.target === vd) vd.paused ? vd.play() : vd.pause(); return; }
      if (b.dataset.a === 'close') close();
      if (b.dataset.a === 'replay') { endEl.hidden = true; vd.currentTime = 0; vd.play(); } });
    box._p = { pause() { vd.pause(); } };
    try { history.pushState({ vbox: 1 }, ''); } catch (e) {}
  };
  const mountReal = el => {
    const k = el.dataset.clip; if (!REAL[k] || el.dataset.real) return;
    el.dataset.real = '1';
    el.innerHTML = `<video src="${REAL[k]}" muted playsinline loop autoplay preload="metadata"></video><span class="vopen">${ICO.play}<span>Voir en grand<small>avec le son</small></span></span>`;
    const vd = el.querySelector('video'); vd.muted = true;
    if (el.dataset.static !== undefined) { vd.removeAttribute('autoplay'); vd.addEventListener('loadeddata', () => { try { vd.currentTime = 4; } catch (e) {} }); }
    el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0'); el.setAttribute('aria-label', 'Voir le clip en plein écran, avec le son');
    const open = () => { vd.pause(); openReal(k); };
    el.addEventListener('click', open);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    const w = el.closest('.vcwrap'); if (w) { w.querySelectorAll('.vtog,.sb').forEach(x => x.remove()); }
  };
  document.querySelectorAll('.vc[data-clip]').forEach(mountReal);
  window.ICreal = (el, url) => { REAL[el.dataset.clip] = url; mountReal(el); };

  // ---------- Aperçus dans les pages ----------
  document.querySelectorAll('.vc[data-clip]').forEach(el => {
    if (!C[el.dataset.clip] || el.dataset.real) return;
    const wrap = el.closest('.vcwrap'); const still = el.dataset.static !== undefined;
    const v = () => (wrap && wrap.dataset.v) || 'pub';
    const p = mount(el, { still, v, sb: wrap && wrap.querySelector('.sb') });
    el.insertAdjacentHTML('beforeend', `<span class="vopen">${ICO.play}<span>Voir en grand<small>avec le son</small></span></span>`);
    el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0'); el.setAttribute('aria-label', 'Voir le clip en plein écran, avec le son');
    const open = () => { if (p && !still) p.pause(); openViewer(el.dataset.clip, v()); };
    el.addEventListener('click', open);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    if (wrap) wrap.querySelectorAll('[data-setv]').forEach(b => b.addEventListener('click', () => {
      wrap.dataset.v = b.dataset.setv;
      wrap.querySelectorAll('[data-setv]').forEach(x => x.setAttribute('aria-pressed', x === b));
      p && (still ? p.redraw() : p.restart());
    }));
    if (still || !p) return;
    new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && !reduce && !box) p.play(); else if (!e.isIntersecting) p.pause();
    }), { threshold: .4 }).observe(el);
    if (reduce) p.redraw && (p.play(), p.pause());
  });
}
