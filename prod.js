{
  const EMAIL = document.body.dataset.email;
  const f = document.getElementById('prod');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const valOf = box => { const ch = [...box.querySelectorAll('input[type=radio],input[type=checkbox]')];
    if (ch.length) return ch.filter(x => x.checked).map(x => x.value).join(', ');
    const el = box.querySelector('input,textarea'); if (!el) return '';
    if (el.type === 'date' && el.value) return new Date(el.value).toLocaleDateString('fr-FR');
    return el.value.trim(); };
  const read = () => [...f.querySelectorAll('.psec')].map(s => [s.querySelector('summary b').textContent,
    [...s.querySelectorAll('.f')].map(b => [b.dataset.label, valOf(b), b.hasAttribute('data-req')])]);
  const reqs = [...f.querySelectorAll('.f[data-req]')];
  document.getElementById('ptotal').textContent = reqs.length;
  const upd = () => {
    const done = reqs.filter(b => valOf(b)).length;
    document.getElementById('pdone').textContent = done;
    document.getElementById('pbar').style.width = (done / reqs.length * 100) + '%';
    f.querySelectorAll('.psec').forEach(s => { const fs = [...s.querySelectorAll('.f')], n = fs.filter(b => valOf(b)).length;
      const pc = s.querySelector('.pc'); pc.textContent = `${n} / ${fs.length}`;
      pc.classList.toggle('ok', [...s.querySelectorAll('.f[data-req]')].every(b => valOf(b))); });
    reqs.forEach(b => { if (valOf(b)) b.classList.remove('miss'); });
  };
  f.addEventListener('input', upd); f.addEventListener('change', upd); upd();
  const ref = () => f.p_ref.value.trim() || 'sans référence';
  const text = () => `FICHE DE PRODUCTION INDUSCLIP\nEntreprise : ${f.p_ent.value.trim() || '—'}\nRéférence : ${ref()}\n\n` +
    read().map(([t, rows], k) => `${k + 1}. ${t.toUpperCase()}\n` + rows.map(([l, v]) => `- ${l} : ${v || '—'}`).join('\n')).join('\n\n');
  const check = () => { const miss = reqs.filter(b => !valOf(b)); const m = document.getElementById('pmiss');
    reqs.forEach(b => b.classList.toggle('miss', !valOf(b)));
    if (!miss.length) { m.textContent = ''; return true; }
    m.textContent = `Il manque ${miss.length} point${miss.length > 1 ? 's' : ''} indispensable${miss.length > 1 ? 's' : ''} : ` + miss.map(b => b.dataset.label).join(' · ');
    const first = miss[0].closest('details'); if (first) first.open = true; miss[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
    return false; };
  document.getElementById('psend').addEventListener('click', () => { if (!check()) return;
    location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(`Fiche de production — ${f.p_ent.value.trim() || 'client'} — ${ref()}`)}&body=${encodeURIComponent(text())}`; });
  document.getElementById('pcopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(text());
    document.getElementById('pmiss').textContent = 'Réponses copiées. Collez-les dans un e-mail.'; } catch (e) {} });
  document.getElementById('pprint').addEventListener('click', () => {
    document.getElementById('pdref').textContent = `${f.p_ent.value.trim() || ''} · ${ref()} · ${new Date().toLocaleDateString('fr-FR')}`;
    document.getElementById('pdbody').innerHTML = read().map(([t, rows], k) => `<h4>${k + 1}. ${esc(t)}</h4><table>` +
      rows.map(([l, v]) => `<tr><td>${esc(l)}</td><td>${v ? esc(v).replace(/\n/g, '<br>') : '<span class="empty">—</span>'}</td></tr>`).join('') + '</table>').join('');
    document.body.classList.add('pprinting'); window.print(); setTimeout(() => document.body.classList.remove('pprinting'), 500); });
}
