# Tempo 2027

[Ouvrir Tempo](https://aurelienlenoir.github.io/tempo/)

Deux séances de renforcement par semaine. Application web statique en français, utilisable hors ligne après le premier chargement. Sur iPhone, ajoute le site à l’écran d’accueil et utilise toujours la même installation.

## S’entraîner

- Depuis **Semaine**, ouvre une séance. Active le guidage, puis choisis **Adapter ma séance** pour tenir compte du matériel, de la fatigue et du temps disponible. **Démarrer** conserve le parcours de base.
- La voix et le maintien de l’écran dépendent du navigateur. Les temps de répétition sont indicatifs. Quitter une séance la garde en pause sur cet appareil.
- **Calendrier sportif** permet de déplacer une séance et d’ajouter des activités, une compétition ou un programme de course ou vélo.
- Dans **Suivi**, ouvre le tableau de bord pour renseigner tes mesures et objectifs ou ajouter des photos.
- [Importer depuis Garmin sur Mac et iPhone](garmin/README.md). Le connecteur est destiné à un usage personnel. Il ne fonctionne pas en arrière-plan.

## Données

Le navigateur garde l’historique, les mesures et les réglages localement. Les sites de la même origine et les personnes utilisant le même profil de navigateur peuvent y avoir accès. Sur iPhone, Safari et l’icône installée ont des espaces séparés.

Avant tout changement d’appareil ou désinstallation, exporte le JSON dans **Suivi** et les photos séparément dans **Suivi → Tableau de bord → Photos**. Vérifie les fichiers obtenus. Garde ces fichiers privés et hors du dépôt. Le JSON ne contient ni les photos ni une séance interrompue. La restauration conserve les mesures mensuelles locales déjà présentes et le profil déjà configuré.

## Développement

Aucune compilation de l’interface. Depuis la racine, lancer `python3 -m http.server 8080 --bind 127.0.0.1` et ouvrir http://127.0.0.1:8080/. Les modules sont des scripts classiques chargés avant app.js. Chaque publication doit incrémenter la version dans index.html et sw.js et enregistrer tout nouvel asset dans les deux fichiers.

Pour les tests hors ligne du connecteur, lancer `python3 -m unittest discover -s garmin` depuis la racine. Aucune clé requise.
