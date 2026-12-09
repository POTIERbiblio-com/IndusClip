// Espace client IndusClip : commandes et suivi, clips, demandes, notifications, abonnement
const B = document.body.dataset;
const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dt = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const dth = d => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const STEPS = [['recue', 'Reçue'], ['en_traitement', 'Prise en charge'], ['en_montage', 'En montage'], ['a_valider', 'À valider'], ['validee', 'Validée']];
const CATS = ['Commander', 'Abonnement', 'Renseignement', 'Problème de paiement', 'Réclamation', 'Autre'];
const msg = (t, ok = true) => { const m = $('#emsg'); m.textContent = t; m.className = 'amsg ' + (ok ? 'ok' : 'err'); };

// ---------- Données : Supabase si branché, sinon aperçu de démonstration
let sb = null, me = null, DEMO = false;
const demo = () => {
  const now = Date.now(), d = n => new Date(now - n * 864e5).toISOString();
  return {
    profile: { prenom: 'Camille', entreprise: 'Logistique Exemple', offerts_restants: 1 },
    orders: [
      { id: 'o1', titre: '3 clips offerts — visite d\'entrepôt', formule: 'Test', statut: 'a_valider', corrections_utilisees: 0, created_at: d(6), echeance: d(-1) },
      { id: 'o2', titre: 'Clip offre d\'emploi cariste', formule: 'À l\'unité', statut: 'en_montage', corrections_utilisees: 0, created_at: d(2), echeance: d(-3) },
    ],
    deliveries: [{ id: 'd1', order_id: 'o1', titre: 'Le parcours d\'une commande', video_url: 'videos/colis.mp4?v=3', verdict: null, created_at: d(1) }],
    tickets: [{ id: 't1', categorie: 'Renseignement', objet: 'Peut-on ajouter notre logo ?', statut: 'repondu', created_at: d(3), updated_at: d(2),
      messages: [{ auteur: 'client', corps: 'Bonjour, est-ce possible d\'ajouter notre logo en fin de clip ?', created_at: d(3) },
                 { auteur: 'admin', corps: 'Bonjour Camille, oui bien sûr : envoyez-nous votre logo en PNG et nous l\'ajoutons discrètement en fin de clip. Belle journée, l\'équipe IndusClip', created_at: d(2) }] }],
    notifications: [{ id: 1, titre: 'Votre clip est prêt : à vous de valider', lien: '#commandes', lu: false, created_at: d(1) },
                    { id: 2, titre: 'Nouvelle réponse : Peut-on ajouter notre logo ?', lien: '#messages', lu: true, created_at: d(2) }],
    subscription: null,
    payments: [],
  };
};
let D = null;
const load = async () => {
  if (DEMO) { D = D || demo(); return; }
  const uid = me.id;
  const [p, o, dl, t, n, s, pay] = await Promise.all([
    sb.from('ic_profiles').select('*').eq('id', uid).single(),
    sb.from('ic_orders').select('*').order('created_at', { ascending: false }),
    sb.from('ic_deliveries').select('*').order('created_at', { ascending: false }),
    sb.from('ic_tickets').select('*, messages:ic_messages(*)').order('updated_at', { ascending: false }),
    sb.from('ic_notifications').select('*').order('created_at', { ascending: false }).limit(50),
    sb.from('ic_subscriptions').select('*').maybeSingle(),
    sb.from('ic_payments').select('*').order('date', { ascending: false })]);
  D = { profile: p.data || {}, orders: o.data || [], deliveries: dl.data || [], tickets: t.data || [], notifications: n.data || [], subscription: s.data, payments: pay.data || [] };
  D.tickets.forEach(x => x.messages && x.messages.sort((a, b) => new Date(a.created_at) - new Date(b.created_at)));
};

// ---------- Rendu
const unread = () => D.notifications.filter(x => !x.lu).length;
const bell = () => { const n = unread(); document.querySelectorAll('.bell-n').forEach(b => { b.textContent = n; b.hidden = !n; }); };
const stepper = st => { const k = STEPS.findIndex(s => s[0] === (st === 'corrections' ? 'en_montage' : st));
  return `<ol class="ostep">${STEPS.map((s, i) => `<li class="${i < k ? 'done' : i === k ? 'now' : ''}"><i></i>${s[1]}${st === 'corrections' && s[0] === 'en_montage' ? ' (corrections)' : ''}</li>`).join('')}</ol>`; };
const render = () => {
  const P = D.profile, encours = D.orders.filter(o => !['validee', 'annulee'].includes(o.statut));
  $('#hello').textContent = `Bonjour ${P.prenom || ''}`.trim();
  $('#e-home').innerHTML = `<div class="ecards">
    <a class="ecard" href="#commandes"><b>${encours.length}</b><span>commande${encours.length > 1 ? 's' : ''} en cours</span></a>
    <a class="ecard" href="#clips"><b>${D.deliveries.length}</b><span>clip${D.deliveries.length > 1 ? 's' : ''} livré${D.deliveries.length > 1 ? 's' : ''}</span></a>
    <a class="ecard" href="#offre"><b>${P.offerts_restants ?? 0}</b><span>clip${(P.offerts_restants ?? 0) > 1 ? 's' : ''} offert${(P.offerts_restants ?? 0) > 1 ? 's' : ''} restant${(P.offerts_restants ?? 0) > 1 ? 's' : ''}</span></a>
    <a class="ecard" href="#notifs"><b>${unread()}</b><span>notification${unread() > 1 ? 's' : ''}</span></a></div>
    ${D.orders.some(o => o.statut === 'validee') && !D.subscription ? `<div class="upsell"><b>Satisfait de vos clips ?</b><p>Continuez à votre rythme : un clip quand vous en avez besoin, ou un abonnement sans engagement.</p><a class="btn" href="offres.html">Voir les offres</a></div>` : ''}
    ${encours.length ? `<h3>En ce moment</h3>${encours.map(o => `<div class="ord mini"><b>${esc(o.titre)}</b>${stepper(o.statut)}</div>`).join('')}` : ''}`;
  $('#e-orders').innerHTML = D.orders.length ? D.orders.map(o => {
    const dlv = D.deliveries.filter(x => x.order_id === o.id), left = 2 - (o.corrections_utilisees || 0);
    return `<div class="ord" data-id="${o.id}"><div class="ohead"><b>${esc(o.titre)}</b><span>${esc(o.formule || '')} · commandée le ${dt(o.created_at)}${o.echeance ? ` · livraison prévue le ${dt(o.echeance)}` : ''}</span></div>${stepper(o.statut)}
      ${o.statut === 'a_valider' ? `<div class="overdict"><p><b>Votre clip est prêt.</b> Regardez-le dans « Mes clips », puis donnez-nous votre avis.</p>
        <button class="btn" data-ok="${o.id}">Je valide</button>
        ${left > 0 ? `<details><summary class="btn soft">Demander des corrections (${left} restante${left > 1 ? 's' : ''})</summary>
        <form class="corr" data-id="${o.id}"><label>Listez chaque correction sur une ligne, avec le moment du clip si possible</label>
        <textarea rows="4" required minlength="15" placeholder="0:05 — écrire « Plateforme Nord » au lieu de « Plateforme »&#10;0:12 — couper le plan du camion"></textarea>
        <p class="hint">Une demande trop vague (« refaire autrement ») ne peut pas être traitée : on vous demandera des précisions. Corrections livrées sous 2 jours ouvrés.</p>
        <button class="btn" type="submit">Envoyer les corrections</button></form></details>` : '<p class="hint">Les 2 séries de corrections incluses ont été utilisées. Écrivez-nous si besoin.</p>'}</div>` : ''}
      ${dlv.length ? `<p class="hint">${dlv.length} clip${dlv.length > 1 ? 's' : ''} livré${dlv.length > 1 ? 's' : ''} pour cette commande.</p>` : ''}</div>`;
  }).join('') : '<p>Aucune commande pour l\'instant. <a href="brief.html">Passer une commande</a></p>';
  $('#e-clips').innerHTML = D.deliveries.length ? `<div class="eclips">${D.deliveries.map(x => `<div class="eclip"><video src="${esc(x.video_url)}" controls playsinline preload="metadata"></video><b>${esc(x.titre)}</b><span>Livré le ${dt(x.created_at)}</span><a class="btn soft" href="${esc(x.video_url)}" download>Télécharger</a></div>`).join('')}</div>` : '<p>Vos clips apparaîtront ici dès leur livraison.</p>';
  $('#e-tickets').innerHTML = D.tickets.length ? D.tickets.map(t => `<details class="tk"><summary><span class="cat">${esc(t.categorie)}</span><b>${esc(t.objet)}</b><span class="st ${t.statut}">${({ ouvert: 'En attente de réponse', repondu: 'Répondu', resolu: 'Résolu' })[t.statut]}</span></summary>
    <div class="thread">${(t.messages || []).map(m => `<div class="m ${m.auteur}"><p>${esc(m.corps)}</p><small>${m.auteur === 'admin' ? 'L\'équipe IndusClip' : 'Vous'} · ${dth(m.created_at)}</small></div>`).join('')}</div>
    ${t.statut !== 'resolu' ? `<form class="rep" data-id="${t.id}"><textarea rows="2" required maxlength="2000" placeholder="Votre réponse"></textarea><button class="btn soft" type="submit">Répondre</button></form>` : ''}</details>`).join('') : '<p>Aucune demande pour l\'instant.</p>';
  $('#e-notifs').innerHTML = D.notifications.length ? D.notifications.map(n => `<a class="notif${n.lu ? '' : ' new'}" href="${esc(n.lien || '#')}" data-n="${n.id}"><b>${esc(n.titre)}</b><small>${dth(n.created_at)}</small></a>`).join('') : '<p>Aucune notification.</p>';
  const S = D.subscription;
  $('#e-abo').innerHTML = `<div class="abo"><p class="kicker">Votre formule</p>${S ? `<b>${esc(S.formule)}</b><p>${esc(S.statut)}${S.prochaine_echeance ? ` · prochaine échéance le ${dt(S.prochaine_echeance)}` : ''}</p>
      <div class="btnrow"><button class="btn soft" data-portal>Changer de formule</button><button class="btn danger" data-portal>Résilier</button></div>`
      : `<b>Aucun abonnement</b><p>Vous commandez à l'unité, quand vous en avez besoin.</p><a class="btn" href="offres.html">Voir les abonnements sans engagement</a>`}</div>
    <h3>Historique des paiements</h3>${D.payments.length ? `<table class="paytab"><thead><tr><th>Date</th><th>Libellé</th><th>Montant HT</th><th></th></tr></thead><tbody>${D.payments.map(p => `<tr><td>${dt(p.date)}</td><td>${esc(p.libelle)}</td><td>${Number(p.montant_ht).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}</td><td>${p.facture_url ? `<a href="${esc(p.facture_url)}">Facture</a>` : ''}</td></tr>`).join('')}</tbody></table>` : '<p>Aucun paiement pour l\'instant.</p>'}`;
  bell();
};

// ---------- Actions
const act = async (fn, okMsg) => { if (DEMO) { msg('Aperçu : cette action sera active à l\'ouverture de l\'espace client.'); return; } try { await fn(); await load(); render(); msg(okMsg); } catch (e) { msg('Action impossible : ' + e.message, false); } };
document.addEventListener('click', async e => {
  const ok = e.target.closest('[data-ok]');
  if (ok) act(async () => { const r = await sb.rpc('ic_client_verdict', { p_order: ok.dataset.ok, p_statut: 'validee' }); if (r.error) throw r.error; }, 'Merci ! Commande validée.');
  if (e.target.closest('[data-portal]')) msg('La gestion de l\'abonnement en ligne arrive avec le paiement sécurisé. En attendant, écrivez-nous dans « Mes demandes ».');
  const n = e.target.closest('[data-n]');
  if (n && !DEMO) { await sb.from('ic_notifications').update({ lu: true }).eq('id', n.dataset.n); }
  if (n && DEMO) { const x = D.notifications.find(z => z.id == n.dataset.n); if (x) x.lu = true; bell(); }
});
document.addEventListener('submit', e => {
  const f = e.target;
  if (f.classList.contains('corr')) { e.preventDefault(); const txt = f.querySelector('textarea').value.trim();
    if (txt.split('\n').filter(l => l.trim().length > 4).length < 1) return msg('Listez au moins une correction précise.', false);
    act(async () => { const o = D.orders.find(x => x.id === f.dataset.id);
      let r = await sb.rpc('ic_client_verdict', { p_order: o.id, p_statut: 'corrections' }); if (r.error) throw r.error;
      r = await sb.from('ic_tickets').insert({ client_id: me.id, categorie: 'Commander', objet: 'Corrections : ' + o.titre.slice(0, 70) }).select().single(); if (r.error) throw r.error;
      r = await sb.from('ic_messages').insert({ ticket_id: r.data.id, auteur: 'client', corps: txt }); if (r.error) throw r.error; }, 'Corrections envoyées : livrées sous 2 jours ouvrés.'); }
  if (f.classList.contains('rep')) { e.preventDefault(); const txt = f.querySelector('textarea').value.trim();
    act(async () => { const r = await sb.from('ic_messages').insert({ ticket_id: f.dataset.id, auteur: 'client', corps: txt }); if (r.error) throw r.error; }, 'Message envoyé.'); }
  if (f.id === 'newtk') { e.preventDefault();
    act(async () => { let r = await sb.from('ic_tickets').insert({ client_id: me.id, categorie: f.cat.value, objet: f.objet.value.trim() }).select().single(); if (r.error) throw r.error;
      r = await sb.from('ic_messages').insert({ ticket_id: r.data.id, auteur: 'client', corps: f.corps.value.trim() }); if (r.error) throw r.error; f.reset(); }, 'Demande envoyée. Réponse sous 24 h ouvrées.'); }
});
$('#newtk').innerHTML = `<label for="cat">Votre demande concerne</label><select id="cat" name="cat" required>${CATS.map(c => `<option>${c}</option>`).join('')}</select>
  <label for="objet">Objet (une phrase courte)</label><input id="objet" name="objet" required minlength="3" maxlength="90" placeholder="ex. Ajouter notre logo en fin de clip">
  <label for="corps">Votre message</label><textarea id="corps" name="corps" rows="4" required maxlength="2000" placeholder="Allez à l'essentiel : ce que vous voulez, pour quand."></textarea>
  <button class="btn mt" type="submit">Envoyer ma demande</button>`;
document.querySelectorAll('.etabs a').forEach(a => a.addEventListener('click', () => setTimeout(tab, 0)));
const tab = () => { const h = (location.hash || '#accueil').slice(1);
  document.querySelectorAll('.epane').forEach(p => p.hidden = p.id !== 'p-' + h);
  document.querySelectorAll('.etabs a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + h));
  if (!document.querySelector('.epane:not([hidden])')) { $('#p-accueil').hidden = false; } };
addEventListener('hashchange', tab);

// ---------- Connexion (session IndusClip séparée de Bouquinote)
const showApp = async () => { $('#elogin').hidden = true; $('#eapp').hidden = false; await load(); render(); tab(); };
const view = id => ['#eform', '#esignup', '#eforgot', '#enewpass'].forEach(x => { const el = $(x); if (el) el.hidden = !id.includes(x); });
// Un compte n'entre dans l'espace que s'il a un profil IndusClip (les comptes Bouquinote sont refusés).
const isClient = async uid => { const { data } = await sb.from('ic_profiles').select('id').eq('id', uid).maybeSingle(); return !!data; };
const enter = async user => {
  if (!(await isClient(user.id))) { await sb.auth.signOut({ scope: 'local' }); $('#elogin').hidden = false; view(['#eform', '#esignup']);
    return msg('Ce compte n\'est pas un compte IndusClip. Créez votre espace IndusClip avec le formulaire.', false); }
  me = user; showApp(); };
const callAuth = async body => { const r = await fetch(B.supaUrl + '/functions/v1/ic-auth', { method: 'POST',
  headers: { 'Content-Type': 'application/json', apikey: B.supaKey, Authorization: 'Bearer ' + B.supaKey }, body: JSON.stringify(body) });
  let j = {}; try { j = await r.json(); } catch (e) {} if (!r.ok || j.error) throw new Error(j.error || 'Service indisponible, réessayez plus tard.'); return j; };
(async () => {
  if (!B.supaUrl || !B.supaKey) { DEMO = true; $('#edemo').hidden = false; $('#elogin').hidden = false;
    $('#edemo-go').addEventListener('click', showApp); return; }
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  sb = createClient(B.supaUrl, B.supaKey, { auth: { storageKey: 'indusclip-auth', detectSessionInUrl: false } });
  // Lien reçu par e-mail IndusClip : activation du compte ou nouveau mot de passe
  const q = new URLSearchParams(location.search), th = q.get('token_hash'), ty = q.get('type');
  if (th && (ty === 'email' || ty === 'recovery')) {
    history.replaceState(null, '', location.pathname + location.hash);
    const { data, error } = await sb.auth.verifyOtp({ token_hash: th, type: ty });
    if (error) { $('#elogin').hidden = false; view(['#eform', '#esignup']); msg('Ce lien a expiré ou a déjà servi. Connectez-vous, ou demandez un nouveau lien avec « Mot de passe oublié ».', false); }
    else if (ty === 'recovery') { $('#elogin').hidden = false; view(['#enewpass']); msg('Choisissez votre nouveau mot de passe.'); }
    else { msg('Votre espace est activé. Bienvenue !'); await enter(data.user); }
  } else {
    const { data: { session } } = await sb.auth.getSession();
    if (session) await enter(session.user); else { $('#elogin').hidden = false; view(['#eform', '#esignup']); }
  }
  $('#eform').addEventListener('submit', async e => { e.preventDefault();
    const { data, error } = await sb.auth.signInWithPassword({ email: $('#eemail').value.trim(), password: $('#epass').value });
    if (error) return msg(/confirm/i.test(error.message) ? 'Compte pas encore activé : cliquez sur le lien reçu par e-mail.' : 'E-mail ou mot de passe incorrect.', false);
    await enter(data.user); });
  $('#esignup').addEventListener('submit', async e => { e.preventDefault(); const f = e.target, btn = f.querySelector('button'); btn.disabled = true;
    try { await callAuth({ action: 'signup', email: f.email.value.trim(), password: f.password.value, prenom: f.prenom.value.trim(), nom: f.nom.value.trim(), entreprise: f.entreprise.value.trim() });
      f.reset(); msg('Compte créé : ouvrez l\'e-mail IndusClip que nous venons de vous envoyer pour activer votre espace.'); }
    catch (err) { msg(err.message, false); } btn.disabled = false; });
  $('#eforgot-go').addEventListener('click', () => { view(['#eforgot']); msg(''); });
  $('#eforgot-back').addEventListener('click', () => { view(['#eform', '#esignup']); msg(''); });
  $('#eforgot').addEventListener('submit', async e => { e.preventDefault();
    try { await callAuth({ action: 'recovery', email: $('#fg-mail').value.trim() });
      msg('Si cette adresse correspond à un espace IndusClip, un e-mail vient de partir avec un lien pour changer le mot de passe.'); }
    catch (err) { msg(err.message, false); } });
  $('#enewpass').addEventListener('submit', async e => { e.preventDefault();
    const { data, error } = await sb.auth.updateUser({ password: $('#np-pass').value });
    if (error) return msg('Impossible d\'enregistrer : ' + error.message, false);
    msg('Mot de passe changé.'); await enter(data.user); });
  $('#elogout').addEventListener('click', async () => { await sb.auth.signOut({ scope: 'local' }); location.reload(); });
})();
