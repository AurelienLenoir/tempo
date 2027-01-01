# Garmin → Tempo, sur ton Mac

Ce connecteur personnel utilise **l’API officielle Garmin Connect Personal API**. Il produit un fichier JSON à importer dans Tempo. Chaque transfert se lance manuellement. Aucun serveur Tempo ni compte tiers requis.

1. Installe Python 3.9 ou plus récent depuis [python.org](https://www.python.org/downloads/macos/) si `python3 --version` ne fonctionne pas. Aucun package Python à installer.
2. Dans ton compte Garmin Connect, ouvre [Clé API personnelle](https://connect.garmin.com/app/settings/personalApiToken). Crée une clé personnelle et conserve-la dans ton gestionnaire de mots de passe. Garmin la montre une seule fois.
3. Double-clique sur `Lancer-Garmin-Tempo.command`. Saisis les dates puis colle la clé dans Terminal. La saisie est masquée. Si macOS bloque le lanceur, ouvre Terminal dans ce dossier et lance `python3 garmin_tempo.py`.
4. Le JSON `garmin-tempo-AAAA-MM-JJ-AAAA-MM-JJ.json` apparaît à côté du script. Transfère-le sur ton téléphone par AirDrop ou Fichiers, puis dans Tempo, ouvre Planning → Importer mes sorties et choisis le fichier Garmin.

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

L’export contient seulement un identifiant stable `garmin_…`, la date locale, le sport, un titre générique, la durée en minutes, la distance en kilomètres, `source: "Garmin"` et un effort de **3/10 par défaut**, à ajuster dans Tempo. Course, vélo et renforcement sont reconnus ; les autres sports restent « Autre ». Le fichier est limité à 3 000 activités pour correspondre au calendrier Tempo.

La clé et le jeton restent en mémoire pendant l’export : aucun fichier de secrets, cookie, cache de connexion ou variable d’environnement. Le script ne télécharge ni trace FIT/GPX, ni profil ou données de santé. La réponse agrégée Garmin peut inclure des coordonnées de départ ; elles sont ignorées et jamais exportées, enregistrées ou affichées. Les titres personnels de Garmin sont aussi remplacés par des titres génériques. Le JSON reste un historique sportif personnel : conserve-le selon tes préférences.

Contrat vérifié dans la documentation Garmin et son client Python officiel :

- [Présentation et obtention de la clé](https://developer.garmin.com/gc-developer-program/personal/personal-api/) : échange de la clé par `POST /personalapitoken-service/personal-api/personal-api-key/token` et en-tête `Authorization: ApiKey …`.
- [Swagger officiel](https://developer.garmin.com/gc-developer-program/personal/swagger-docs/) : recherche d’activités `GET /activitylist-service/activities/search/activities`.
- [Client officiel Garmin](https://github.com/garmin/connect-personal-api-python/blob/main/src/garmin_personal_api/client.py) : pagination `start` / `limit` et filtres `startDate` / `endDate`.
- [Authentification officielle Garmin](https://github.com/garmin/connect-personal-api-python/blob/main/src/garmin_personal_api/auth.py) : jeton retourné en texte brut ; `Accept: */*` pour l’échange, puis jeton `Bearer` pour la lecture.

Les tests sont entièrement hors ligne avec des activités synthétiques. L’accès à un vrai compte et le comportement de la version actuelle de macOS au double-clic n’ont pas été testés. Aucun identifiant réel n’a été utilisé. L’API peut évoluer ; le script refuse un format inattendu sans écrire de fichier partiel.
