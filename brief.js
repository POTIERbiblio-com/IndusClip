{
  const EMAIL = document.body.dataset.email;
  const f = document.getElementById('brief');
  const docBody = document.getElementById('docbody');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  // Référence unique de la fiche
  const pad = n => String(n).padStart(2, '0');
  const d = new Date();
  let ref;
  try { ref = sessionStorage.getItem('ic-ref'); } catch (e) {}
  if (!ref) {
    ref = `IC-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${Math.floor(1000 + Math.random() * 9000)}`;
    try { sessionStorage.setItem('ic-ref', ref); } catch (e) {}
  }
  document.getElementById('ref').textContent = ref;
  document.getElementById('date').textContent = d.toLocaleDateString('fr-FR');

  // Offre passée dans l'adresse (?offre=Essentiel)
  const pre = new URLSearchParams(location.search).get('offre');
  if (pre) { const o = f.querySelector(`#offre option[value="${CSS.escape(pre)}"]`); if (o) o.selected = true; }

  const val = el => {
    if (!el) return '';
    if (el.type === 'checkbox' || el.type === 'radio') return '';
    return el.value.trim();
  };
  const group = name => [...f.querySelectorAll(`[name="${name}"]:checked`)].map(x => x.value).join(', ');

  // Structure de la fiche : [section, [[libellé, valeur], ...]]
  const read = () => [
    ['1. Le client', [
      ['Entreprise / podcast', val(f.ent)], ['Contact', val(f.nom)], ['E-mail', val(f.mail)],
      ['Téléphone', val(f.tel)], ['Site ou LinkedIn', val(f.site)]]],
    ['2. La commande', [
      ['Offre', val(f.offre)], ['Nombre de clips', val(f.nb)], ['Début souhaité', val(f.debut) ? new Date(val(f.debut)).toLocaleDateString('fr-FR') : '']]],
    ['3. Les contenus', [
      ['Ce que le client a', group('dispo')], ['Modèle', group('modele')],
      ['Liens des épisodes', val(f.liens)], ['Durée totale', val(f.duree)], ['Langue', val(f.langue)]]],
    ['4. Sujet, objectif et public', [
      ['Sujet', group('sujet')], ['Thème ou idée', val(f.theme)], ['À mettre en avant', group('promo')],
      ['Objectifs', group('obj')], ['Univers', group('univ')], ['Vocabulaire', group('voc')], ['Public visé', val(f.cible)], ['Réseaux', group('res')], ['Option multi-réseaux', group('multi')]]],
    ['5. Style', [
      ['Ton', group('ton')], ['Voix', group('voix')], ['Musique', group('mus')], ['Sous-titres', group('sst')], ['Formats', group('fmt')]]],
    ['6. Charte et consignes', [
      ['Couleurs à respecter', val(f.couleurs)], ['Logo à intégrer', group('logo')], ['Mentions obligatoires', val(f.mentions)],
      ['À mettre en avant', val(f.avant)], ['À éviter', val(f.eviter)], ['Termes techniques', val(f.termes)], ['Validation par', val(f.valide)]]],
  ];

  const render = () => {
    const data = read();
    docBody.innerHTML = data.map(([t, rows]) => `<h4>${esc(t)}</h4><table>` +
      rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v ? esc(v).replace(/\n/g, '<br>') : '<span class="empty">à compléter</span>'}</td></tr>`).join('') +
      '</table>').join('');
    // Avancement par section
    data.forEach(([, rows], k) => {
      const done = rows.filter(([, v]) => v).length >= Math.min(2, rows.length);
      const a = document.querySelector(`.stepper a[data-s="${k}"]`); if (a) a.classList.toggle('done', done);
    });
    return data;
  };
  f.addEventListener('input', render); f.addEventListener('change', render); render();

  const asText = () => `FICHE DE COMMANDE INDUSCLIP\nRéférence : ${ref}\nDate : ${d.toLocaleDateString('fr-FR')}\n\n` +
    read().map(([t, rows]) => `${t.toUpperCase()}\n` + rows.map(([k, v]) => `- ${k} : ${v || '—'}`).join('\n')).join('\n\n');

  const msg = document.getElementById('bmsg');
  document.getElementById('send').addEventListener('click', () => {
    if (!f.reportValidity()) return;
    const subject = `[IndusClip] Fiche de commande ${ref} - ${val(f.ent)}`;
    location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(asText())}`;
    msg.textContent = `Votre messagerie s'ouvre avec la fiche ${ref}. Si rien ne s'ouvre, utilisez « Copier la fiche » et collez-la dans un e-mail à ${EMAIL}.`;
  });
  document.getElementById('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(asText()); msg.textContent = 'Fiche copiée. Collez-la dans un e-mail.'; }
    catch (e) { msg.textContent = 'Copie impossible sur cet appareil : utilisez « Envoyer par e-mail ».'; }
  });
  document.getElementById('print').addEventListener('click', () => { try { window.print(); } catch (e) {} });
}
