# Journal des modifications — IndusClip

Ne figurent ici que des actions réellement effectuées. Les tests cités ont été exécutés.

## V19 — 9 décembre 2026 : espace client et admin branchés sur une vraie base

### Fait
- Base de données Supabase créée dans le projet existant « Entre les lignes » (limite de 2 projets gratuits atteinte). Toutes les tables commencent par `ic_` pour ne pas toucher à Bouquinote : réglages du site, clips publiés, profils clients, commandes, historique, livraisons, demandes, messages, notifications, abonnements, paiements. Espace de stockage vidéo `ic-clips`.
- Règles d'accès (RLS) : un client ne voit que ses données ; un visiteur ne lit que les clips publiés et les infos publiques ; seul le compte admin publie, livre et répond.
- Droits admin liés au compte admin précis (identifiant + e-mail), pas seulement à l'adresse e-mail.
- Validation et demande de corrections passent par une fonction sécurisée (`ic_client_verdict`) : seulement après livraison, 2 corrections maximum.
- Automatismes : profil créé à l'inscription avec 3 clips offerts (uniquement pour les inscriptions IndusClip, pas Bouquinote) ; priorité des demandes selon la catégorie ; notification au client à chaque changement de statut et à chaque réponse.
- Fonctions internes fermées aux visiteurs et clients (alertes de sécurité Supabase corrigées).
- `espace.js`, `admin.js`, `live.js` pointent vers les tables `ic_` ; l'inscription marque les comptes `app: indusclip`.
- Cloche de notifications visible sur mobile à côté du menu.
- Schéma versionné dans `supabase/schema.sql` (e-mail et identifiant admin masqués).

### Tests exécutés
- 20 tests sur la base, avec données de test supprimées ensuite : inscription → profil + 3 clips offerts ; visiteur sans accès aux profils ni à la publication ; fonctions internes bloquées ; client sans modification directe de commande ; validation impossible avant livraison ; 3e correction refusée ; notification à la livraison ; priorités P1/P2 ; client ne peut pas écrire en tant qu'admin ; autre client ne voit rien ; compte Bouquinote sans profil IndusClip ; faux admin (même e-mail, autre compte) refusé ; vrai admin opérationnel.
- Navigateur (Chromium, écran mobile 390 px), réponses Supabase simulées car le serveur de test n'accède pas à supabase.co : formulaire de connexion affiché, message d'erreur de connexion, inscription envoyée avec les bonnes informations, espace client rempli (accueil, commandes, validation, fil de messages), cloche à 1, pages publiques lisant `ic_site_settings` et `ic_clips`, aucune erreur JavaScript.

### Non testé
- Parcours complet en conditions réelles (vrai e-mail de confirmation, vrai envoi de vidéo dans le stockage) : à faire depuis un navigateur normal.

## Historique antérieur (d'après les commits)
- V18 : logo mot-marque INDUSCLIP, accueil allégé, chiffres en tuiles, espace client (aperçu), cloche, admin demandes et commandes.
- V17 : positionnement toutes industries, 4 situations client, chiffres sourcés, gains par secteur, prix à l'unité et Starter, gestion LinkedIn, engagements qualité.
- V16 : clips sans voix IA, musique originale par univers, bruitages de montage.
- V15 : page Modèles, espace admin (publication de clips, infos du site).
- V14 : vrais clips montés (logistique, maintenance).
- V1 à V13 (8–9 déc.) : site multipage, secteurs, offres, FAQ, contact, lecteur de clips plein écran.
