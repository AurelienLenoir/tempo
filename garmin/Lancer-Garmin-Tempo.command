#!/bin/zsh
# Aucun identifiant n’est accepté en argument ou conservé par le lanceur.
cd -- "${0:A:h}" || exit 1
if ! command -v python3 >/dev/null 2>&1; then
  print 'Python 3 est nécessaire. Consulte la notice README.md.'
  read '?Appuie sur Entrée pour fermer.'
  exit 1
fi
python3 garmin_tempo.py
result=$?
read '?Appuie sur Entrée pour fermer.'
exit "$result"
