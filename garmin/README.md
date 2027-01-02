# Garmin → Tempo

Deux façons de récupérer tes sorties, avec **l’API officielle Garmin Connect Personal API** :

- **Synchronisation automatique** (recommandée) : un petit relais en ligne garde ta clé, et Tempo récupère tes sorties à chaque ouverture.
- **Fichier, sur ton Mac** : un export manuel, sans serveur.

## Synchronisation automatique

Tempo est un site public : ta clé Garmin ne peut pas y figurer. Le relais `relais.mjs` tourne sur ton compte Cloudflare, garde la clé et ne répond qu’avec ton code d’accès. L’offre gratuite permet 100 000 demandes par jour ; Tempo en fait une par ouverture, au plus toutes les 15 minutes.

Il faut un [compte Cloudflare](https://dash.cloudflare.com/sign-up), un [Node.js](https://nodejs.org/) récent sur ton Mac et ta [clé API personnelle Garmin](https://connect.garmin.com/app/settings/personalApiToken).

1. Sur ton iPhone, ouvre Tempo → Planning → Synchroniser Garmin, puis **Copier le code**. Envoie-le sur ton Mac, par exemple avec le presse-papiers partagé entre tes appareils Apple.
2. Sur ton Mac, dans le dossier `garmin` du dépôt à jour :

   ```sh
   npx wrangler login
   npx wrangler deploy
   npx wrangler secret put TEMPO_CODE
   npx wrangler secret put GARMIN_KEY
   ```

   `login` ouvre Cloudflare dans ton navigateur. `deploy` affiche l’adresse du relais, en `workers.dev`. Les deux dernières commandes demandent une valeur : colle le code copié dans Tempo, puis ta clé Garmin. Ne mets jamais la clé dans la commande elle-même, dans un fichier ou dans une conversation.

3. Dans Tempo, colle l’adresse du relais et touche **Relier Garmin**.

La première synchronisation remonte à 90 jours. Ensuite, Tempo relit les 7 derniers jours, pour les montres synchronisées en retard. Une sortie déjà importée par fichier ou saisie à la main n’est pas ajoutée une seconde fois : même jour, même sport, et distance à 5 % près (ou durée à 10 % près s’il manque une distance). Les sorties Garmin sont affichées pour information : elles ne se modifient pas et n’allègent pas les abdos. Une sortie retirée du planning ne revient pas.

**Clé expirée.** Garmin limite la durée des clés (un an maximum) et prévient par e-mail. Crée une nouvelle clé, puis relance `npx wrangler secret put GARMIN_KEY`.

**Code perdu ou nouveau téléphone.** Tempo crée un nouveau code : relance `npx wrangler secret put TEMPO_CODE`. Le code n’est pas dans la sauvegarde. Pour utiliser deux appareils, saisis le même code sur les deux.

**Tout couper.** `npx wrangler delete`, puis supprime la clé dans Garmin Connect.

Le relais n’enregistre rien et ne renvoie que la date, le sport, la durée et la distance. Cloudflare exécute le relais et fait donc transiter ces données.

Essai du relais sans clé ni Internet, depuis la racine : `node --test garmin/relais.test.mjs`.

## Fichier, sur ton Mac

Ce connecteur produit un fichier JSON à importer dans Tempo. Chaque transfert se lance manuellement. Aucun serveur ni compte tiers requis.

1. Installe Python 3.9 ou plus récent depuis [python.org](https://www.python.org/downloads/macos/) si `python3 --version` ne fonctionne pas. Aucun package Python à installer.
2. Dans ton compte Garmin Connect, ouvre [Clé API personnelle](https://connect.garmin.com/app/settings/personalApiToken). Crée une clé personnelle et conserve-la dans ton gestionnaire de mots de passe. Garmin la montre une seule fois.
3. Double-clique sur `Lancer-Garmin-Tempo.command`. Saisis les dates puis colle la clé dans Terminal. La saisie est masquée. Si macOS bloque le lanceur, ouvre Terminal dans ce dossier et lance `python3 garmin_tempo.py`.
4. Le JSON `garmin-tempo-AAAA-MM-JJ-AAAA-MM-JJ.json` apparaît à côté du script. Transfère-le sur ton téléphone par AirDrop ou Fichiers, puis dans Tempo, ouvre Planning → Importer un fichier et choisis le fichier Garmin.

Le lancement en Terminal permet de préciser les dates et le fichier de sortie :

```sh
python3 garmin_tempo.py --from-date 2027-01-01 --to-date 2027-01-31 --output export-janvier.json
```

La clé est demandée ensuite de façon masquée ; ne la mets jamais dans cette commande. La plage inclut les deux dates. Aucun fichier existant n’est écrasé. Si la clé est expirée, recrée-la dans Garmin Connect. Si Garmin refuse temporairement l’accès ou limite les requêtes, attends avant de relancer.

Pour essayer sans clé, sans Internet et sans données réelles :

```sh
python3 garmin_tempo.py --demo --from-date 2027-01-01 --to-date 2027-01-31 --output demo-tempo.json
python3 -m unittest -v test_garmin_tempo.py
```

L’export contient seulement un identifiant stable `garmin_…`, la date locale, le sport, un titre générique, la durée en minutes, la distance en kilomètres, `source: "Garmin"` et un effort fixe de **3/10**, sans effet sur les abdos. Course, vélo et renforcement sont reconnus ; les autres sports restent « Autre ». Le fichier est limité à 3 000 activités pour correspondre au calendrier Tempo.

La clé et le jeton restent en mémoire pendant l’export : aucun fichier de secrets, cookie, cache de connexion ou variable d’environnement. Le script ne télécharge ni trace FIT/GPX, ni profil ou données de santé. La réponse agrégée Garmin peut inclure des coordonnées de départ ; elles sont ignorées et jamais exportées, enregistrées ou affichées. Les titres personnels de Garmin sont aussi remplacés par des titres génériques. Le JSON reste un historique sportif personnel : conserve-le selon tes préférences.

Contrat vérifié dans la documentation Garmin et son client Python officiel :

- [Présentation et obtention de la clé](https://developer.garmin.com/gc-developer-program/personal/personal-api/) : échange de la clé par `POST /personalapitoken-service/personal-api/personal-api-key/token` et en-tête `Authorization: ApiKey …`.
- [Swagger officiel](https://developer.garmin.com/gc-developer-program/personal/swagger-docs/) : recherche d’activités `GET /activitylist-service/activities/search/activities`.
- [Client officiel Garmin](https://github.com/garmin/connect-personal-api-python/blob/main/src/garmin_personal_api/client.py) : pagination `start` / `limit` et filtres `startDate` / `endDate`.
- [Authentification officielle Garmin](https://github.com/garmin/connect-personal-api-python/blob/main/src/garmin_personal_api/auth.py) : jeton retourné en texte brut ; `Accept: */*` pour l’échange, puis jeton `Bearer` pour la lecture.

Les tests sont entièrement hors ligne avec des activités synthétiques. L’accès à un vrai compte et le comportement de la version actuelle de macOS au double-clic n’ont pas été testés. Aucun identifiant réel n’a été utilisé. L’API peut évoluer ; le script refuse un format inattendu sans écrire de fichier partiel.
