// IndusClip : inscription et mot de passe oublié avec des e-mails IndusClip.
// Supabase génère le lien sans envoyer son propre e-mail (generateLink),
// puis on envoie un e-mail aux couleurs d'IndusClip qui ramène sur le site IndusClip.
import { createClient } from "npm:@supabase/supabase-js@2";

const SITE = "https://potierbiblio-com.github.io/IndusClip/espace.html";
const DRY_RUN = false; // true uniquement pour une copie de test : n'envoie rien et renvoie le lien

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

function mail(titre: string, intro: string, bouton: string, lien: string, fin: string) {
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#eef2f7;font-family:Arial,Helvetica,sans-serif;color:#0e1b2e">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f7;padding:24px 0"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border-radius:14px;overflow:hidden">
<tr><td style="background:#0e1b2e;padding:22px 28px;font-weight:900;font-size:22px;letter-spacing:1px;color:#fff">INDUS<span style="color:#f26a1b">CLIP</span></td></tr>
<tr><td style="padding:28px"><h1 style="font-size:22px;margin:0 0 14px">${titre}</h1><p style="font-size:16px;line-height:1.5;margin:0 0 22px">${intro}</p>
<p style="margin:0 0 22px"><a href="${lien}" style="display:inline-block;background:#f26a1b;color:#fff;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:10px">${bouton}</a></p>
<p style="font-size:13px;color:#5b6b80;line-height:1.5;margin:0">${fin}<br>Si le bouton ne marche pas, copiez ce lien :<br><span style="word-break:break-all">${lien}</span></p></td></tr>
<tr><td style="padding:16px 28px;background:#f6f8fb;font-size:12px;color:#5b6b80">L'équipe IndusClip · Vidéos courtes pour l'industrie, la logistique et le transport</td></tr>
</table></td></tr></table></body></html>`;
}

async function envoyer(to: string, sujet: string, html: string) {
  const key = Deno.env.get("BREVO_API_KEY"), from = Deno.env.get("IC_SENDER_EMAIL");
  if (!key || !from) throw new Error("envoi_non_configure");
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { name: "IndusClip", email: from }, to: [{ email: to }], subject: sujet, htmlContent: html }),
  });
  if (!r.ok) throw new Error("brevo_" + r.status + "_" + (await r.text()).slice(0, 200));
}

async function journal(email: string, type: string, ok: boolean, erreur?: string) {
  await admin.from("ic_email_log").insert({ email, type, ok, erreur: erreur ?? null });
}
async function tropRecent(email: string, type: string) {
  const { data } = await admin.from("ic_email_log").select("at").eq("email", email).eq("type", type).eq("ok", true)
    .gte("at", new Date(Date.now() - 60_000).toISOString()).limit(1);
  return (data ?? []).length > 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "methode" }, 405);
  let b: Record<string, string>;
  try { b = await req.json(); } catch { return json({ error: "Requête invalide." }, 400); }
  const action = String(b.action || ""), email = String(b.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200) return json({ error: "Adresse e-mail invalide." }, 400);
  if (!DRY_RUN && (!Deno.env.get("BREVO_API_KEY") || !Deno.env.get("IC_SENDER_EMAIL")))
    return json({ error: "L'envoi des e-mails IndusClip n'est pas encore activé. Écrivez-nous via la page Contact." }, 503);
  if (await tropRecent(email, action)) return json({ error: "Un e-mail vient d'être envoyé. Patientez une minute avant de réessayer." }, 429);

  try {
    if (action === "signup") {
      const prenom = String(b.prenom || "").trim().slice(0, 60), nom = String(b.nom || "").trim().slice(0, 60);
      const entreprise = String(b.entreprise || "").trim().slice(0, 120), password = String(b.password || "");
      if (!prenom || !nom || !entreprise) return json({ error: "Prénom, nom et entreprise sont obligatoires." }, 400);
      if (password.length < 8 || password.length > 72) return json({ error: "Le mot de passe doit faire au moins 8 caractères." }, 400);
      const { data, error } = await admin.auth.admin.generateLink({
        type: "signup", email, password, options: { data: { app: "indusclip", prenom, nom, entreprise } },
      });
      if (error) {
        const deja = /already|registered|exists/i.test(error.message);
        await journal(email, action, false, error.message);
        return json({ error: deja ? "Un compte existe déjà avec cette adresse. Connectez-vous ou utilisez « Mot de passe oublié »." : "Création impossible pour le moment." }, deja ? 409 : 400);
      }
      const lien = `${SITE}?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=email`;
      if (DRY_RUN) { await journal(email, action, true, "dry_run"); return json({ ok: true, lien }); }
      await envoyer(email, "Activez votre espace IndusClip", mail(`Bienvenue ${esc(prenom)} !`,
        `Votre espace IndusClip pour <b>${esc(entreprise)}</b> est presque prêt. Cliquez pour l'activer : vous aurez accès à vos commandes, vos clips et vos <b>3 clips offerts</b>.`,
        "Activer mon espace", lien, "Vous n'avez pas demandé ce compte ? Ignorez simplement cet e-mail."));
      await journal(email, action, true);
      return json({ ok: true });
    }
    if (action === "recovery") {
      // Réponse identique que le compte existe ou non (on ne révèle pas qui est client).
      const { data: u } = await admin.rpc("ic_compte_indusclip", { p_email: email });
      if (u === true) {
        const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email });
        if (error) throw error;
        const lien = `${SITE}?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=recovery`;
        if (DRY_RUN) { await journal(email, action, true, "dry_run"); return json({ ok: true, lien }); }
        await envoyer(email, "Nouveau mot de passe IndusClip", mail("Nouveau mot de passe",
          "Vous avez demandé à changer le mot de passe de votre espace IndusClip. Cliquez pour en choisir un nouveau. Ce lien est valable une heure.",
          "Choisir un nouveau mot de passe", lien, "Vous n'êtes pas à l'origine de cette demande ? Ignorez cet e-mail, rien ne change."));
        await journal(email, action, true);
      } else await journal(email, action, false, "pas_un_compte_indusclip");
      return json({ ok: true });
    }
    return json({ error: "Action inconnue." }, 400);
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    await journal(email, action, false, m);
    return json({ error: "L'e-mail n'a pas pu être envoyé. Réessayez dans quelques minutes." }, 502);
  }
});
