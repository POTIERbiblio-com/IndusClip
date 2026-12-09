# Feuille de route — IndusClip

État au 9 décembre 2026 (V21 sur branche, non publiée). Seul ce qui est coché a été fait et testé.

## Fait
- [x] Site multipage en ligne (GitHub Pages)
- [x] Espace client : connexion, inscription, commandes avec suivi en 5 étapes, validation / corrections (2 max), clips livrés, demandes classées, notifications, cloche
- [x] Admin : demandes triées par priorité ou date, réponses préparées, commandes avec échéance à 5 jours ouvrés, livraison de vidéo, publication de clips, infos du site
- [x] Base Supabase sécurisée et testée (20 tests)
- [x] Comptes IndusClip séparés de Bouquinote : session à part, comptes Bouquinote refusés, e-mails IndusClip (code prêt et testé, envoi réel à activer)

## Validations nécessaires de ta part
- [ ] Refonte visuelle V21 : regarder la branche `refonte-visuelle-v21` et dire si je la fusionne sur `main` (mise en ligne).
- [ ] Choisir la voix off parmi la présélection (Anaïs, Vincent, Antoine, Léa).
- [ ] Te connecter sur `admin.html` avec ton compte admin existant (même mot de passe que sur Bouquinote) et vérifier que les onglets se chargent.
- [ ] Créer un compte client de test sur `espace.html` avec une autre adresse, puis lui créer une commande depuis l'admin.
- [ ] Autorisation de Ludovic B avant de publier les 4 clips « Yann » (`PUBLISH_YANN = False`).

## En attente (bloqué hors de mon accès)
- [ ] **Activer l'envoi des e-mails IndusClip** : créer un compte Brevo gratuit, valider l'adresse d'expédition, créer une clé API, puis enregistrer `BREVO_API_KEY` et `IC_SENDER_EMAIL` dans les secrets de la fonction (je lance le formulaire Supabase prévu pour, tu tapes les valeurs, je ne les vois pas).
- [ ] Faire un vrai test d'inscription après activation (réception de l'e-mail, clic, connexion).
- [ ] Protection contre les mots de passe divulgués (réglage Auth du tableau de bord Supabase, plan payant requis selon Supabase).
- [ ] Paiement Stripe (abonnements, portail client) : nécessite SIRET et identité légale. Boutons « gérer mon abonnement » affichent « bientôt ».
- [ ] Adresse e-mail professionnelle (remplacera `TON-EMAIL` dans le site).
- [ ] Mentions légales avec l'identité légale réelle.
- [ ] Nouveaux clips Canva (quota épuisé jusqu'au 1er janvier).
- [ ] Synchronisation des e-mails entrants vers la messagerie du site (phase 2).

## Erreurs / limites connues
- Le serveur de développement ne peut pas joindre supabase.co : les tests navigateur utilisent des réponses simulées ; les tests de sécurité ont été faits directement dans la base.
- Une même adresse e-mail ne peut pas avoir deux comptes (un Bouquinote et un IndusClip) : la base de comptes est commune aux deux sites. Pour une séparation totale, il faudrait un projet Supabase dédié (limite de 2 projets gratuits atteinte).
- La page d'inscription Supabase standard reste techniquement ouverte sur le projet (le site IndusClip ne l'utilise plus) ; la fermer se règle dans le tableau de bord, ce qui toucherait aussi Bouquinote.
- Alertes Supabase restantes concernant uniquement des tables Bouquinote (non modifiées).
