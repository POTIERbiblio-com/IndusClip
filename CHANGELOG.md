# Journal des modifications — IndusClip

Ne figurent ici que des actions réellement effectuées. Les tests cités ont été exécutés.

## V21 — 9 décembre 2026 : refonte visuelle « quai de chargement » (branche `refonte-visuelle-v21`, pas encore en ligne)

### Fait
- Nouvelle direction artistique ajoutée en fin de `style.css` (bloc V21, rien de supprimé au-dessus) : titres en Big Shoulders Display (lettrage de signalétique d'entrepôt), texte en Archivo, bande orange façon marquage au sol devant les titres de section, alignement à gauche, aplats et filets à la place des cartes arrondies à ombre.
- Retirés car ils donnaient un aspect « généré » : illustrations autocollants (clipart), faux timecodes au-dessus des titres, bandeau défilant, boutons en pilule avec halo, panneau flouté, mot du titre d'accueil en couleur, apparition animée de chaque bloc au défilement (seule l'entrée du haut de page reste, et elle est coupée si l'utilisateur a demandé moins d'animations).
- Chiffres et prix en grands caractères sur filets ; formules, étapes, encadré « offre de lancement » repris dans le même style ; focus clavier visible en orange.
- Polices chargées sur les 19 pages ; `style.css?v=24` pour forcer la mise à jour du cache.

### Tests exécutés
- Captures Chromium bureau (1366 px) et mobile (390 px) des 19 pages : mise en page cohérente, aucune erreur JavaScript liée à la refonte. Seule erreur relevée : chargement de Supabase depuis le CDN, impossible depuis le serveur de test (déjà connu, sans rapport).
- Les photos Pexels et Google Fonts n'étant pas joignables depuis le serveur de test, les captures utilisent des images extraites des vidéos du site et les mêmes polices servies localement.

### Non testé
- Rendu avec les vraies photos Pexels dans un navigateur normal (à vérifier sur la branche avant mise en ligne).

## V20 — 9 décembre 2026 : comptes et e-mails IndusClip séparés de Bouquinote

### Fait
- Fonction serveur `ic-auth` déployée sur Supabase (code dans `supabase/functions/ic-auth`) : inscription et « mot de passe oublié ». Supabase génère le lien **sans envoyer son e-mail** ; la fonction envoie un e-mail aux couleurs d'IndusClip (expéditeur « IndusClip », logo, bouton orange) dont le lien ramène sur `espace.html` du site IndusClip. Aucun e-mail ni lien Bouquinote.
- Envoi via Brevo (gratuit, 300 e-mails/jour). Tant que la clé Brevo n'est pas enregistrée, l'inscription affiche un message clair et ne crée aucun compte.
- Session IndusClip rangée à part (`indusclip-auth`, admin `indusclip-admin`) : se connecter ou se déconnecter d'IndusClip ne touche pas la session Bouquinote, et inversement.
- Un compte Bouquinote ne peut pas entrer dans « Mon espace » : seul un compte avec un profil IndusClip est accepté.
- Nouveau : « Mot de passe oublié » et formulaire « Nouveau mot de passe » dans Mon espace ; activation du compte par le lien de l'e-mail.
- « Mot de passe oublié » répond pareil que l'adresse soit cliente ou non (on ne révèle pas qui est client) ; renvoi limité à 1 par minute ; chaque envoi est journalisé (`ic_email_log`, lisible par l'admin seulement).
- Admin : bouton « créer l'accès » retiré (le compte admin existe déjà).

### Tests exécutés
- Fonction `ic-auth`, exécutée avec Supabase et Brevo simulés (14/14) : refus 503 sans clé Brevo sans créer de compte ; e-mail invalide, mot de passe court, champs manquants refusés ; lien généré avec `app: indusclip` ; e-mail envoyé au nom d'IndusClip ; lien vers le site IndusClip, aucun lien Bouquinote ; nom échappé (pas d'injection HTML) ; renvoi bloqué 1 minute ; compte existant → message clair ; mot de passe oublié client → e-mail IndusClip ; compte non client → même réponse, aucun e-mail ; panne Brevo → erreur claire et journalisée.
- Navigateur mobile (réponses simulées) 15/15 : inscription via la fonction et jamais via l'inscription Supabase directe ; lien d'activation vérifié puis espace ouvert ; jeton retiré de l'adresse ; session sous `indusclip-auth` ; compte Bouquinote refusé avec déconnexion locale seulement ; mot de passe oublié ; nouveau mot de passe ; admin sans bouton de création ; aucune erreur JavaScript.

### Non testé
- Envoi réel d'un e-mail : impossible tant que la clé Brevo n'est pas enregistrée. Une copie de test publique de la fonction a été refusée (elle aurait exposé des liens de connexion) et l'ajout d'une extension réseau à la base pour tester a aussi été refusé.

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
