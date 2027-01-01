#!/usr/bin/env python3
"""Export personnel Garmin → Tempo. Python 3.9+, bibliothèque standard uniquement."""

from __future__ import annotations

import argparse
import getpass
import json
import math
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
import warnings
from datetime import date, timedelta
from pathlib import Path
from typing import Any, Callable, TypedDict

BASE_URL = "https://personal.connectapi.garmin.com"
TOKEN_PATH = "/personalapitoken-service/personal-api/personal-api-key/token"
ACTIVITIES_PATH = "/activitylist-service/activities/search/activities"
PAGE_SIZE = 100
MAX_ACTIVITIES = 3000
MAX_RESPONSE_BYTES = 8 * 1024 * 1024


class TempoError(Exception):
    """Message volontairement dépourvu de réponse serveur et de secret."""


class TempoActivity(TypedDict):
    id: str
    date: str
    title: str
    sport: str
    minutes: float
    distanceKm: float
    intensity: int
    source: str


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(
        self, req: Any, fp: Any, code: int, msg: str, headers: Any, newurl: str
    ) -> None:
        # Un en-tête d'authentification ne suit jamais une redirection.
        return None


def parse_date(value: str) -> date:
    if not re.fullmatch(r"20\d{2}-\d{2}-\d{2}", value):
        raise TempoError("Date attendue au format AAAA-MM-JJ, entre 2000 et 2099.")
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise TempoError("Date du calendrier invalide.") from None


def valid_range(start: str, end: str) -> None:
    if parse_date(start) > parse_date(end):
        raise TempoError("La date de début doit précéder la date de fin.")


def request_bytes(
    path: str,
    authorization: str,
    *,
    method: str = "GET",
    params: dict[str, Any] | None = None,
) -> bytes:
    """Hôte fixé, TLS vérifié, aucune journalisation d'en-tête ou corps serveur."""
    if path not in (TOKEN_PATH, ACTIVITIES_PATH):
        raise TempoError("Point d’accès non autorisé par ce connecteur.")
    url = BASE_URL + path
    if params:
        url += "?" + urllib.parse.urlencode(params)
    request = urllib.request.Request(
        url,
        data=b"" if method == "POST" else None,
        method=method,
        headers={
            "Authorization": authorization,
            "Accept": "*/*" if method == "POST" else "application/json",
            "User-Agent": "Tempo-Personal-Export/1",
        },
    )
    opener = urllib.request.build_opener(NoRedirect())
    try:
        with opener.open(request, timeout=30) as response:
            raw = response.read(MAX_RESPONSE_BYTES + 1)
            if len(raw) > MAX_RESPONSE_BYTES:
                raise TempoError(
                    "Réponse Garmin trop volumineuse ; réduis la plage de dates."
                )
            return raw
    except urllib.error.HTTPError as error:
        code = error.code
        error.close()
        messages = {
            401: "Clé refusée ou expirée. Vérifie ta clé personnelle dans Garmin Connect.",
            403: "Accès personnel refusé par Garmin pour cette clé.",
            406: "Format de réponse refusé par Garmin ; vérifie la documentation de l’API.",
            429: "Limite Garmin atteinte. Réessaie plus tard ; aucune relance automatique.",
        }
        raise TempoError(
            messages.get(code, f"Garmin ne répond pas normalement (HTTP {code}).")
        ) from None
    except (urllib.error.URLError, TimeoutError, OSError):
        raise TempoError(
            "Connexion Garmin impossible. Vérifie Internet puis réessaie."
        ) from None


def obtain_token(api_key: str) -> str:
    # Le contrat officiel retourne du texte brut, pas un objet OAuth JSON.
    if not api_key or len(api_key) > 8192 or any(c.isspace() for c in api_key):
        raise TempoError("La clé personnelle semble invalide.")
    raw = request_bytes(TOKEN_PATH, "ApiKey " + api_key, method="POST")
    try:
        token = raw.decode("utf-8").strip()
    except UnicodeError:
        raise TempoError("Réponse d’authentification Garmin invalide.") from None
    if not token or len(token) > 32768 or any(c.isspace() for c in token):
        raise TempoError("Réponse d’authentification Garmin invalide.")
    return token


def sport_name(raw: Any) -> str:
    if not isinstance(raw, dict):
        return "other"
    key = str(raw.get("typeKey", "")).lower()
    if "cycling" in key or "biking" in key or key in ("bike", "virtual_ride"):
        return "bike"
    if "running" in key or key in ("run", "trail_run"):
        return "run"
    if "strength" in key or key in ("fitness_equipment", "core_training"):
        return "strength"
    return "other"


def finite_number(value: Any, maximum: float, label: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise TempoError(f"Une activité Garmin contient une {label} invalide.")
    result = float(value)
    if not math.isfinite(result) or not 0 <= result <= maximum:
        raise TempoError(f"Une activité Garmin contient une {label} hors limites.")
    return result


def normalize_activity(raw: Any) -> TempoActivity:
    if not isinstance(raw, dict):
        raise TempoError("Le format des activités Garmin a changé.")
    activity_id = raw.get("activityId")
    if (
        isinstance(activity_id, bool)
        or not isinstance(activity_id, (int, str))
        or not re.fullmatch(r"[0-9]{1,30}", str(activity_id))
    ):
        raise TempoError("Identifiant d’activité Garmin invalide.")
    local_time = raw.get("startTimeLocal")
    if not isinstance(local_time, str) or len(local_time) < 10:
        raise TempoError("Une activité Garmin n’a pas de date locale exploitable.")
    day = local_time[:10]
    parse_date(day)
    seconds = finite_number(raw.get("duration"), 604800, "durée")
    meters = finite_number(raw.get("distance", 0) or 0, 5_000_000, "distance")
    sport = sport_name(raw.get("activityType"))
    # Liste blanche stricte. Ni nom de parcours, coordonnées, compte, ni FC.
    titles = {
        "run": "Course Garmin",
        "bike": "Vélo Garmin",
        "strength": "Renforcement Garmin",
        "other": "Activité Garmin",
    }
    return {
        "id": "garmin_" + str(activity_id),
        "date": day,
        "title": titles[sport],
        "sport": sport,
        "minutes": round(seconds / 60, 2),
        "distanceKm": round(meters / 1000, 2),
        "intensity": 3,
        "source": "Garmin",
    }


def export_activities(
    fetch_page: Callable[[int, int], Any], start: str, end: str
) -> list[TempoActivity]:
    valid_range(start, end)
    seen: set[str] = set()
    result: list[TempoActivity] = []
    offset = 0
    # Pages terminées uniquement sur tableau vide : Garmin peut plafonner limit.
    for _ in range(500):
        page = fetch_page(offset, PAGE_SIZE)
        if not isinstance(page, list):
            raise TempoError(
                "Réponse Garmin inattendue : une liste d’activités était attendue."
            )
        if not page:
            return sorted(result, key=lambda a: (a["date"], a["id"]))
        new_ids = 0
        for raw in page:
            entry = normalize_activity(raw)
            if entry["id"] in seen:
                continue
            seen.add(entry["id"])
            new_ids += 1
            if start <= entry["date"] <= end:
                result.append(entry)
                if len(result) > MAX_ACTIVITIES:
                    raise TempoError(
                        "Plus de 3 000 activités ; réduis la plage de dates."
                    )
        if not new_ids:
            raise TempoError(
                "Garmin répète la même page ; export interrompu sans fichier partiel."
            )
        offset += len(page)
    raise TempoError("Trop de pages Garmin ; réduis la plage de dates.")


def fetch_online(api_key: str, start: str, end: str) -> list[TempoActivity]:
    token = obtain_token(api_key)

    def fetch(offset: int, limit: int) -> Any:
        raw = request_bytes(
            ACTIVITIES_PATH,
            "Bearer " + token,
            params={
                "start": offset,
                "limit": limit,
                "startDate": start,
                "endDate": end,
            },
        )
        try:
            return json.loads(raw)
        except (UnicodeError, ValueError):
            raise TempoError("Garmin a retourné un format illisible.") from None

    return export_activities(fetch, start, end)


def fetch_fixture(path: Path, start: str, end: str) -> list[TempoActivity]:
    try:
        if path.stat().st_size > MAX_RESPONSE_BYTES:
            raise TempoError("Fixture trop volumineuse.")
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        raise TempoError("Fixture JSON illisible.") from None
    if not isinstance(data, list):
        raise TempoError(
            "La fixture doit être une liste d’activités synthétiques Garmin."
        )
    return export_activities(
        lambda offset, limit: data[offset : offset + limit], start, end
    )


def write_export(path: Path, activities: list[TempoActivity]) -> None:
    # x : aucune sauvegarde précédente n'est remplacée, permission propriétaire.
    payload = (
        json.dumps(
            {"garminTempo": 1, "activities": activities},
            ensure_ascii=False,
            indent=2,
            allow_nan=False,
        )
        + "\n"
    )
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as handle:
        handle.write(payload)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Garmin → Tempo : export personnel d’agrégats, sans GPS."
    )
    parser.add_argument("--from-date", help="Premier jour inclus, AAAA-MM-JJ")
    parser.add_argument("--to-date", help="Dernier jour inclus, AAAA-MM-JJ")
    parser.add_argument(
        "--output", type=Path, help="Nouveau fichier JSON de destination"
    )
    parser.add_argument(
        "--fixture", type=Path, help="Test hors ligne avec une fixture JSON"
    )
    parser.add_argument(
        "--demo", action="store_true", help="Démonstration synthétique sans Internet"
    )
    args = parser.parse_args(argv)
    try:
        offline = args.demo or args.fixture is not None
        end_default = "2027-01-31" if offline else date.today().isoformat()
        start_default = (
            "2027-01-01" if offline else (date.today() - timedelta(days=29)).isoformat()
        )
        start = args.from_date
        end = args.to_date
        if start is None:
            start = (
                (input(f"Du [{start_default}] : ").strip() or start_default)
                if sys.stdin.isatty()
                else start_default
            )
        if end is None:
            end = (
                (input(f"Au [{end_default}] : ").strip() or end_default)
                if sys.stdin.isatty()
                else end_default
            )
        valid_range(start, end)
        if offline:
            fixture = (
                args.fixture or Path(__file__).parent / "fixtures" / "activities.json"
            )
            activities = fetch_fixture(fixture, start, end)
            print("Démonstration hors ligne : données entièrement synthétiques.")
        else:
            if not sys.stdin.isatty() or not sys.stderr.isatty():
                raise TempoError(
                    "Ouvre ce script dans Terminal pour saisir ta clé de façon masquée."
                )
            print("Clé Garmin personnelle : saisie masquée, jamais enregistrée.")
            with warnings.catch_warnings():
                warnings.simplefilter("error", getpass.GetPassWarning)
                try:
                    key = getpass.getpass("Clé API personnelle : ").strip()
                except getpass.GetPassWarning:
                    raise TempoError(
                        "Le terminal ne peut pas masquer la saisie ; ouvre un Terminal standard."
                    ) from None
            try:
                activities = fetch_online(key, start, end)
            finally:
                key = ""  # Aucune persistance ; Python ne garantit pas l'effacement mémoire.
        output = args.output or Path.cwd() / (f"garmin-tempo-{start}-{end}.json")
        write_export(output, activities)
        print(f"{len(activities)} activité(s) exportée(s) : {output.resolve()}")
        print(
            "Transfère ce JSON dans Fichiers puis importe-le dans Tempo → Planning → Importer mes sorties."
        )
        print("Effort importé : 3/10 par défaut, à ajuster dans Tempo.")
        return 0
    except FileExistsError:
        print(
            "Ce fichier existe déjà. Choisis un autre nom avec --output ; rien n’a été remplacé.",
            file=sys.stderr,
        )
    except OSError:
        print(
            "Écriture impossible. Vérifie le dossier de destination.", file=sys.stderr
        )
    except TempoError as error:
        print(str(error), file=sys.stderr)
    except (KeyboardInterrupt, EOFError):
        print("Export annulé.", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
