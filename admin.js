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
    if (session) { $('#awho').textContent = session.user.email; await loadClips(); await loadSettings(); }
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
    const { error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.href } });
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
    const up = await sb.storage.from('clips').upload(path, file, { contentType: file.type || 'video/mp4' });
    if (up.error) return msg('Envoi impossible : ' + up.error.message, false);
    const url = sb.storage.from('clips').getPublicUrl(path).data.publicUrl;
    const { error } = await sb.from('clips').insert({ title: f.titre.value.trim(), domain: f.domaine.value, tag: f.bandeau.value.trim(), description: f.desc.value.trim(), video_url: url, video_path: path, published: f.publie.checked });
    if (error) return msg('Enregistrement impossible : ' + error.message, false);
    f.reset(); msg('Clip publié.'); loadClips();
  });
  const DOMS = ['Logistique', 'Industrie', 'Transport', 'Médias', 'Conseil', 'Autre'];
  const loadClips = async () => {
    const { data, error } = await sb.from('clips').select('*').order('sort').order('created_at', { ascending: false });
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
      const { error } = await sb.from('clips').update({ title: row.querySelector('.t').value, domain: row.querySelector('.d').value, tag: row.querySelector('.g').value, description: row.querySelector('.x').value, published: row.querySelector('.p').checked, sort: +row.querySelector('.o').value || 0 }).eq('id', id);
      msg(error ? error.message : 'Modifications enregistrées.', !error);
    }
    if (e.target.classList.contains('del')) {
      if (!confirm('Supprimer ce clip du site ?')) return;
      const { data } = await sb.from('clips').select('video_path').eq('id', id).single();
      if (data && data.video_path) await sb.storage.from('clips').remove([data.video_path]);
      const { error } = await sb.from('clips').delete().eq('id', id);
      msg(error ? error.message : 'Clip supprimé.', !error); loadClips();
    }
  });
  // ---- Réglages du site
  const loadSettings = async () => {
    const { data } = await sb.from('site_settings').select('*'); const S = Object.fromEntries((data || []).map(x => [x.key, x.value]));
    $('#sform').innerHTML = SETTINGS.map(([k, l]) => `<label for="s_${k}">${l}</label><input id="s_${k}" data-k="${k}" value="${esc(S[k] || '')}">`).join('') + '<button class="btn mt" type="submit">Enregistrer les réglages</button>';
  };
  $('#sform').addEventListener('submit', async e => {
    e.preventDefault();
    const rows = [...e.target.querySelectorAll('[data-k]')].map(i => ({ key: i.dataset.k, value: i.value.trim(), updated_at: new Date().toISOString() }));
    const { error } = await sb.from('site_settings').upsert(rows);
    msg(error ? error.message : 'Réglages enregistrés : ils sont en ligne.', !error);
  });
  document.querySelectorAll('.atabs button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.atabs button').forEach(x => x.setAttribute('aria-pressed', x === b));
    document.querySelectorAll('.apanel').forEach(p => p.hidden = p.id !== b.dataset.p);
  }));
  sb.auth.onAuthStateChange(() => show()); show();
}
