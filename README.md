# Tempo 2027

[Ouvrir Tempo](https://aurelienlenoir.github.io/tempo/)

De une à trois séances de renforcement par semaine, les jours que tu choisis. Application web statique en français, utilisable hors ligne après le premier chargement. Sur iPhone, ajoute le site à l’écran d’accueil et utilise toujours la même installation.

## Les quatre onglets

- **Aujourd’hui** : la prochaine séance. **Commencer** la lance telle quelle, **Adapter** tient compte de ta forme, de ton temps et de ton matériel.
- **Planning** : le calendrier de tes séances d’abdos. Tes sorties course et vélo s’y affichent, mais Tempo ne les programme pas. Une sortie intense ou une compétition que tu saisis allège les abdos. Les sorties Garmin sont là pour information. C’est aussi ici que tu [synchronises tes sorties Garmin](garmin/README.md).
- **Progrès** : séances de l’année, poids, tour de taille, objectifs, records, test du mois et photos.
- **Profil** : niveau, jours et nombre de séances, matériel, sons, annonces, exercices et sauvegarde.

Chaque exercice a des paliers de plus en plus durs. Note-le **Facile**, **Adapté** ou **Difficile** pendant le repos : après deux séances faciles, hors semaines allégées, Tempo propose le palier suivant. Rien ne change sans ton accord.

Dans Progrès, les points sont tes mesures et la ligne leur tendance, qui réagit peu à un jour isolé. Le rythme par semaine s’affiche à partir de 4 mesures étalées sur les 4 dernières semaines.

Changer les jours d’abdos dans Profil ne touche ni les séances faites ni les semaines passées.

Quitter une séance la garde en pause sur cet appareil. La voix du téléphone et le maintien de l’écran allumé dépendent du navigateur.

Les annonces sont dites par une vraie voix, livrée avec l’application. **Profil → Annonces** permet de les écouter, ou de remplacer un mot par son propre enregistrement, sur cet appareil seulement. Un mot sans enregistrement est lu par la voix du téléphone.

## Données

Le navigateur garde tout localement. Les sites de la même origine et les personnes utilisant le même profil de navigateur peuvent y avoir accès. Sur iPhone, Safari et l’icône installée ont des espaces séparés.

Avant de changer d’appareil ou de désinstaller, utilise **Profil → Sauvegarder**, et **Progrès → Photos** pour les photos. Garde ces fichiers privés et hors du dépôt. La sauvegarde ne contient ni les photos, ni tes enregistrements (**Profil → Annonces**), ni une séance en pause. Le code d’accès au relais Garmin n’y figure pas non plus. La restauration fusionne : les données déjà présentes sont prioritaires.

## Développement

Aucune compilation de l’interface. Depuis la racine, lancer `python3 -m http.server 8080 --bind 127.0.0.1` et ouvrir http://127.0.0.1:8080/. Les modules sont des scripts classiques, chargés dans l’ordre d’index.html :

- `ui.js` : création de nœuds, feuilles, champs. Toute navigation secondaire passe par `UI.sheet`.
- `names.js` : noms affichés des exercices. Pour renommer un exercice, change-le ici : les noms internes portent l’historique.
- `core.js` : données, règles du programme, sauvegarde. Aucun affichage.
- `tiers.js` : paliers de chaque exercice, et la règle qui les propose après deux séances faciles.
- `motion.js` : démonstrations animées. Un squelette 3D aux os de longueur fixe, une posture et un angle de vue par exercice. Tout exercice ajouté à la bibliothèque doit y avoir la sienne.
- `planning.js`, `progress.js`, `training.js`, `session.js` : un domaine chacun, données puis vues.
- `voice.js` : annonces. Enchaîne les enregistrements de l’appareil (IndexedDB), ceux livrés (`voix.mp3`, une suite de MP3, et `voix.json`, la place de chacun) et la voix du téléphone. Un exercice ajouté ou renommé demande un nouvel enregistrement. `studio.js` : écran Annonces.
- `garmin.js` : synchronisation avec le relais personnel `garmin/relais.mjs`. Aucune clé Garmin dans le site.
- `app.js` : onglets, Aujourd’hui, Profil, mises à jour.

Chaque publication doit incrémenter la version dans index.html (`data-version` et `?v=`) et sw.js, et ajouter tout nouveau fichier à la liste de sw.js. Ne change pas les clés localStorage ni le format JSON exporté : ils portent l’historique existant.

Police Barlow Condensed sous licence SIL OFL (`barlow-LICENSE.txt`).

Pour les tests hors ligne, lancer `python3 -m unittest discover -s garmin` et `node --test garmin/relais.test.mjs` depuis la racine. Aucune clé requise.
