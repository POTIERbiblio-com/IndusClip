// Espace admin IndusClip : connexion, publication de clips, réglages du site
const B = document.body.dataset;
const $ = s => document.querySelector(s);
const msg = (t, ok = true) => { const m = $('#amsg'); m.textContent = t; m.className = 'amsg ' + (ok ? 'ok' : 'err'); };
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
if (!B.supaUrl || !B.supaKey) {
  $('#alogin').hidden = true; $('#aoff').hidden = false;
} else {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  const sb = createClient(B.supaUrl, B.supaKey);
  const SETTINGS = [
    ['annonce', 'Bandeau d\'annonce en haut du site (vide = masqué)'],
    ['hero_titre', 'Titre de la page d\'accueil'],
    ['email_contact', 'E-mail de contact (formulaires)'],
    ['prix_essentiel', 'Prix Essentiel (€ HT / mois)'],
    ['prix_pro', 'Prix Pro (€ HT / mois)'],
  ];
  const show = async () => {
    const { data: { session } } = await sb.auth.getSession();
    $('#alogin').hidden = !!session; $('#aapp').hidden = !session;
    if (session) { $('#awho').textContent = session.user.email; await loadClips(); await loadSettings(); await loadTickets(); await loadOrders(); }
  };
  $('#aform').addEventListener('submit', async e => {
    e.preventDefault(); const email = $('#aemail').value.trim(), password = $('#apass').value;
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return msg('Connexion impossible : e-mail ou mot de passe incorrect, ou compte pas encore confirmé.', false);
    msg('Connecté.'); show();
  });
  $('#asignup').addEventListener('click', async () => {
    const email = $('#aemail').value.trim(), password = $('#apass').value;
    if (password.length < 8) return msg('Choisissez un mot de passe d\'au moins 8 caractères.', false);
    const { error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.href, data: { app: 'indusclip', prenom: 'Équipe', nom: 'IndusClip' } } });
    msg(error ? 'Création impossible : ' + error.message : 'Accès créé. Cliquez sur le lien reçu par e-mail pour le confirmer, puis connectez-vous ici.', !error);
  });
  $('#alogout').addEventListener('click', async () => { await sb.auth.signOut(); show(); });
  // ---- Publier un clip
  $('#pform').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, file = f.video.files[0];
    if (!file) return msg('Choisissez une vidéo.', false);
    if (file.size > 50 * 1024 * 1024) return msg('Vidéo trop lourde : 50 Mo maximum.', false);
    msg('Envoi de la vidéo… ne fermez pas la page.');
    const path = `${Date.now()}-${file.name.replace(/[^a-z0-9.]+/gi, '-').toLowerCase()}`;
    const up = await sb.storage.from('ic-clips').upload(path, file, { contentType: file.type || 'video/mp4' });
    if (up.error) return msg('Envoi impossible : ' + up.error.message, false);
    const url = sb.storage.from('ic-clips').getPublicUrl(path).data.publicUrl;
    const { error } = await sb.from('ic_clips').insert({ title: f.titre.value.trim(), domain: f.domaine.value, tag: f.bandeau.value.trim(), description: f.desc.value.trim(), video_url: url, video_path: path, published: f.publie.checked });
    if (error) return msg('Enregistrement impossible : ' + error.message, false);
    f.reset(); msg('Clip publié.'); loadClips();
  });
  const DOMS = ['Logistique', 'Industrie', 'Transport', 'Médias', 'Conseil', 'Autre'];
  const loadClips = async () => {
    const { data, error } = await sb.from('ic_clips').select('*').order('sort').order('created_at', { ascending: false });
    if (error) return msg(error.message, false);
    $('#alist').innerHTML = data.length ? data.map(c => `<div class="aclip" data-id="${c.id}"><video src="${esc(c.video_url)}" muted playsinline preload="metadata"></video>
      <div><input class="t" value="${esc(c.title)}" aria-label="Titre"><select class="d" aria-label="Domaine">${DOMS.map(d => `<option${d === c.domain ? ' selected' : ''}>${d}</option>`).join('')}</select>
      <input class="g" value="${esc(c.tag || '')}" placeholder="Bandeau" aria-label="Bandeau"><input class="x" value="${esc(c.description || '')}" placeholder="Description" aria-label="Description">
      <label class="chk"><input type="checkbox" class="p"${c.published ? ' checked' : ''}> Visible sur le site</label>
      <span class="row"><input type="number" class="o" value="${c.sort || 0}" aria-label="Ordre" title="Ordre d'affichage"><button type="button" class="btn soft s">Enregistrer</button><button type="button" class="btn danger del">Supprimer</button></span></div></div>`).join('') : '<p>Aucun clip pour l\'instant.</p>';
  };
  $('#alist').addEventListener('click', async e => {
    const row = e.target.closest('.aclip'); if (!row) return; const id = row.dataset.id;
    if (e.target.classList.contains('s')) {
      const { error } = await sb.from('ic_clips').update({ title: row.querySelector('.t').value, domain: row.querySelector('.d').value, tag: row.querySelector('.g').value, description: row.querySelector('.x').value, published: row.querySelector('.p').checked, sort: +row.querySelector('.o').value || 0 }).eq('id', id);
      msg(error ? error.message : 'Modifications enregistrées.', !error);
    }
    if (e.target.classList.contains('del')) {
      if (!confirm('Supprimer ce clip du site ?')) return;
      const { data } = await sb.from('ic_clips').select('video_path').eq('id', id).single();
      if (data && data.video_path) await sb.storage.from('ic-clips').remove([data.video_path]);
      const { error } = await sb.from('ic_clips').delete().eq('id', id);
      msg(error ? error.message : 'Clip supprimé.', !error); loadClips();
    }
  });

  // ---- Demandes clients (messagerie)
  const TPL = {
    'Choisir une réponse préparée…': '',
    'Accusé de réception': 'Bonjour {prenom},\n\nMerci pour votre message, je l\'ai bien reçu. Je reviens vers vous très vite avec une réponse précise.\n\nBelle journée,\nL\'équipe IndusClip',
    'Commande : on lance': 'Bonjour {prenom},\n\nC\'est noté, on lance votre commande dès aujourd\'hui. Vous recevrez la première version sous 5 jours ouvrés, et vous pourrez suivre chaque étape dans votre espace.\n\nÀ très vite,\nL\'équipe IndusClip',
    'Besoin de précisions': 'Bonjour {prenom},\n\nPour faire exactement ce que vous souhaitez, pouvez-vous me préciser, point par point, ce qui doit changer (avec le moment du clip si possible) ?\n\nMerci d\'avance,\nL\'équipe IndusClip',
    'Corrections livrées': 'Bonjour {prenom},\n\nVos corrections sont faites : la nouvelle version vous attend dans votre espace, rubrique « Mes clips ». Dites-moi si tout vous convient.\n\nBelle journée,\nL\'équipe IndusClip',
    'Après les clips offerts': 'Bonjour {prenom},\n\nJ\'espère que vos 3 clips vous plaisent ! Si vous souhaitez continuer, vous pouvez commander un clip à l\'unité quand vous en avez besoin, ou prendre un abonnement sans engagement. Je reste disponible pour en parler.\n\nBien à vous,\nL\'équipe IndusClip',
    'Problème de paiement': 'Bonjour {prenom},\n\nDésolé pour ce souci de paiement. Je regarde tout de suite et je vous confirme dès que c\'est réglé. Rien n\'est perdu de votre côté.\n\nBien à vous,\nL\'équipe IndusClip',
  };
  let TK = [], CL = {};
  const loadTickets = async () => {
    const [{ data: t }, { data: p }] = await Promise.all([sb.from('ic_tickets').select('*, messages:ic_messages(*)'), sb.from('ic_profiles').select('*')]);
    TK = t || []; CL = Object.fromEntries((p || []).map(x => [x.id, x]));
    $('#o-client').innerHTML = (p || []).map(x => `<option value="${x.id}">${esc((x.prenom || '') + ' ' + (x.nom || ''))} — ${esc(x.entreprise || '')}</option>`).join('');
    drawTickets();
  };
  const drawTickets = () => {
    const sort = $('#tk-sort').value, cat = $('#tk-cat').value, st = $('#tk-st').value;
    let L = TK.filter(t => (!cat || t.categorie === cat) && (st === '' ? true : st === 'actifs' ? t.statut === 'ouvert' || t.statut === 'repondu' : t.statut === st));
    L.sort((a, b) => sort === 'prio' ? (a.priorite - b.priorite) || (new Date(a.created_at) - new Date(b.created_at)) : new Date(b.created_at) - new Date(a.created_at));
    const n = TK.filter(t => t.statut === 'ouvert').length; $('#tkn').textContent = n; $('#tkn').hidden = !n;
    $('#tk-list').innerHTML = L.length ? L.map(t => { const c = CL[t.client_id] || {}; (t.messages || []).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      return `<details class="tk" data-id="${t.id}"><summary><span class="prio p${t.priorite}">P${t.priorite}</span><span class="cat">${esc(t.categorie)}</span><b>${esc(t.objet)}</b><span class="who">${esc((c.prenom || '') + ' ' + (c.nom || ''))} · ${esc(c.entreprise || '')}</span><span class="st ${t.statut}">${({ ouvert: 'À répondre', repondu: 'Répondu', resolu: 'Résolu' })[t.statut]}</span></summary>
      <div class="thread">${(t.messages || []).map(m => `<div class="m ${m.auteur === 'admin' ? 'client' : 'admin'}"><p>${esc(m.corps).replace(/\n/g, '<br>')}</p><small>${m.auteur === 'admin' ? 'Vous' : esc(c.prenom || 'Client')} · ${new Date(m.created_at).toLocaleString('fr-FR')}</small></div>`).join('')}</div>
      <form class="arep" data-id="${t.id}" data-prenom="${esc(c.prenom || '')}"><select class="tpl">${Object.keys(TPL).map(k => `<option>${k}</option>`).join('')}</select><textarea rows="6" required></textarea><div class="row"><button class="btn" type="submit">Envoyer la réponse</button><button class="btn soft solve" type="button">Marquer comme résolu</button></div></form></details>`; }).join('') : '<p>Aucune demande.</p>';
  };
  ['#tk-sort', '#tk-cat', '#tk-st'].forEach(x => $(x).addEventListener('change', drawTickets));
  $('#tk-list').addEventListener('change', e => { if (e.target.classList.contains('tpl')) { const f = e.target.closest('form'); f.querySelector('textarea').value = TPL[e.target.value].replace('{prenom}', f.dataset.prenom || ''); } });
  $('#tk-list').addEventListener('submit', async e => { e.preventDefault(); const f = e.target;
    const { error } = await sb.from('ic_messages').insert({ ticket_id: f.dataset.id, auteur: 'admin', corps: f.querySelector('textarea').value.trim() });
    msg(error ? error.message : 'Réponse envoyée : le client est notifié.', !error); loadTickets(); });
  $('#tk-list').addEventListener('click', async e => { if (!e.target.classList.contains('solve')) return;
    const id = e.target.closest('form').dataset.id; const { error } = await sb.from('ic_tickets').update({ statut: 'resolu' }).eq('id', id);
    msg(error ? error.message : 'Demande résolue.', !error); loadTickets(); });
  // ---- Commandes et suivi
  const ST = { recue: 'Reçue', en_traitement: 'Prise en charge', en_montage: 'En montage', a_valider: 'À valider (livrée)', corrections: 'Corrections demandées', validee: 'Validée', annulee: 'Annulée' };
  const addWorkdays = n => { const d = new Date(); while (n > 0) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) n--; } return d.toISOString().slice(0, 10); };
  const loadOrders = async () => {
    const { data } = await sb.from('ic_orders').select('*, deliveries:ic_deliveries(*)').order('created_at', { ascending: false });
    $('#ord-list').innerHTML = (data || []).map(o => { const c = CL[o.client_id] || {}; const late = o.echeance && new Date(o.echeance) < new Date() && !['validee', 'annulee'].includes(o.statut);
      return `<div class="ord" data-id="${o.id}" data-client="${o.client_id}"><div class="ohead"><b>${esc(o.titre)}</b><span>${esc((c.prenom || '') + ' ' + (c.nom || ''))} · ${esc(c.entreprise || '')} · ${esc(o.formule || '')} · échéance ${o.echeance ? new Date(o.echeance).toLocaleDateString('fr-FR') : '—'} ${late ? '<b style="color:#b5480b">· EN RETARD</b>' : ''}</span></div>
      <div class="row"><select class="ost">${Object.entries(ST).map(([k, v]) => `<option value="${k}"${k === o.statut ? ' selected' : ''}>${v}</option>`).join('')}</select><button class="btn soft osave" type="button">Mettre à jour le statut</button></div>
      <div class="row"><input type="file" class="ofile" accept="video/*"><input class="otitle" placeholder="Titre du clip livré"><button class="btn odeliver" type="button">Livrer ce clip</button></div>
      <p class="hint">${(o.deliveries || []).length} clip(s) livré(s) · corrections utilisées : ${o.corrections_utilisees || 0} / 2</p></div>`; }).join('') || '<p>Aucune commande.</p>';
  };
  $('#oform').addEventListener('submit', async e => { e.preventDefault();
    const { error } = await sb.from('ic_orders').insert({ client_id: $('#o-client').value, titre: $('#o-titre').value.trim(), formule: $('#o-form').value, nb_clips: +$('#o-nb').value || 1, echeance: addWorkdays(5) });
    msg(error ? error.message : 'Commande créée : le client la voit dans son espace.', !error); e.target.reset(); loadOrders(); });
  $('#ord-list').addEventListener('click', async e => { const row = e.target.closest('.ord'); if (!row) return;
    if (e.target.classList.contains('osave')) { const st = row.querySelector('.ost').value; const upd = { statut: st };
      if (st === 'corrections') upd.echeance = addWorkdays(2);
      const { error } = await sb.from('ic_orders').update(upd).eq('id', row.dataset.id); msg(error ? error.message : 'Statut mis à jour : le client est notifié.', !error); loadOrders(); }
    if (e.target.classList.contains('odeliver')) { const file = row.querySelector('.ofile').files[0]; if (!file) return msg('Choisissez la vidéo à livrer.', false);
      msg('Envoi de la vidéo…'); const path = `livraisons/${row.dataset.id}/${Date.now()}-${file.name.replace(/[^a-z0-9.]+/gi, '-')}`;
      const up = await sb.storage.from('ic-clips').upload(path, file, { contentType: file.type || 'video/mp4' }); if (up.error) return msg(up.error.message, false);
      const url = sb.storage.from('ic-clips').getPublicUrl(path).data.publicUrl;
      let r = await sb.from('ic_deliveries').insert({ order_id: row.dataset.id, client_id: row.dataset.client, titre: row.querySelector('.otitle').value.trim() || file.name, video_url: url, video_path: path }); if (r.error) return msg(r.error.message, false);
      r = await sb.from('ic_orders').update({ statut: 'a_valider' }).eq('id', row.dataset.id); msg(r.error ? r.error.message : 'Clip livré : le client est notifié et peut valider.', !r.error); loadOrders(); }
  });
  // ---- Réglages du site
  const loadSettings = async () => {
    const { data } = await sb.from('ic_site_settings').select('*'); const S = Object.fromEntries((data || []).map(x => [x.key, x.value]));
    $('#sform').innerHTML = SETTINGS.map(([k, l]) => `<label for="s_${k}">${l}</label><input id="s_${k}" data-k="${k}" value="${esc(S[k] || '')}">`).join('') + '<button class="btn mt" type="submit">Enregistrer les réglages</button>';
  };
  $('#sform').addEventListener('submit', async e => {
    e.preventDefault();
    const rows = [...e.target.querySelectorAll('[data-k]')].map(i => ({ key: i.dataset.k, value: i.value.trim(), updated_at: new Date().toISOString() }));
    const { error } = await sb.from('ic_site_settings').upsert(rows);
    msg(error ? error.message : 'Réglages enregistrés : ils sont en ligne.', !error);
  });
  document.querySelectorAll('.atabs button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.atabs button').forEach(x => x.setAttribute('aria-pressed', x === b));
    document.querySelectorAll('.apanel').forEach(p => p.hidden = p.id !== b.dataset.p);
  }));
  sb.auth.onAuthStateChange(() => show()); show();
}
