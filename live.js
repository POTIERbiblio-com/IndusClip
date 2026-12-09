// Contenu publié depuis l'espace admin : réglages du site et clips (Supabase)
(async () => {
  const B = document.body.dataset, URL0 = B.supaUrl, KEY = B.supaKey;
  if (!URL0 || !KEY) return;
  // Cloche : notifications non lues du client connecté
  try {
    const k = Object.keys(localStorage).find(x => /^sb-.*-auth-token$/.test(x));
    const tok = k && JSON.parse(localStorage.getItem(k)).access_token;
    if (tok) { const r = await fetch(`${URL0}/rest/v1/ic_notifications?select=id&lu=eq.false`, { headers: { apikey: KEY, Authorization: `Bearer ${tok}` } });
      if (r.ok) { const n = (await r.json()).length; document.querySelectorAll('.bell-n').forEach(b => { b.textContent = n; b.hidden = !n; }); } }
  } catch (e) {}
  const get = async path => { const r = await fetch(`${URL0}/rest/v1/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } }); if (!r.ok) throw new Error(r.status); return r.json(); };
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 1) Réglages : textes modifiables
  try {
    const S = Object.fromEntries((await get('ic_site_settings?select=key,value')).map(x => [x.key, x.value]));
    document.querySelectorAll('[data-edit]').forEach(el => { const v = S[el.dataset.edit]; if (v) { el.textContent = v; el.hidden = false; } });
    if (S.email_contact) { document.body.dataset.email = S.email_contact; document.querySelectorAll('a[href^="mailto:"]').forEach(a => a.href = a.href.replace(/^mailto:[^?]*/, 'mailto:' + S.email_contact)); }
  } catch (e) {}
  // 2) Clips publiés
  const boxes = document.querySelectorAll('[data-live-clips]'); if (!boxes.length) return;
  let clips = [];
  try { clips = await get('ic_clips?select=*&published=eq.true&order=sort.asc,created_at.desc'); } catch (e) { return; }
  const card = c => `<div class="vcwrap in" data-v="pub"><div class="vc" data-clip="live-${c.id}" aria-label="Clip : ${esc(c.title)}"></div>
    <p class="vccap"><span class="dom">${esc(c.domain)}</span>${esc(c.title)}${c.description ? `<small>${esc(c.description)}</small>` : ''}</p></div>`;
  const draw = (box, dom) => {
    const list = clips.filter(c => dom === 'all' || c.domain === dom || (dom.split('|').includes(c.domain)));
    if (!list.length) return;
    const sec = box.closest('section'); if (sec) sec.hidden = false;
    box.innerHTML = list.map(card).join('');
    box.querySelectorAll('.vc').forEach((el, k) => window.ICreal && window.ICreal(el, list[k].video_url));
  };
  boxes.forEach(box => {
    draw(box, box.dataset.liveClips);
    const f = box.parentElement.querySelector('[data-live-filters]');
    if (f && clips.length) {
      const doms = ['Tous', ...new Set(clips.map(c => c.domain))];
      f.innerHTML = doms.map((d, k) => `<button type="button" aria-pressed="${k === 0}">${esc(d)}</button>`).join('');
      f.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
        f.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
        draw(box, b.textContent === 'Tous' ? 'all' : b.textContent); });
    }
  });
})();
