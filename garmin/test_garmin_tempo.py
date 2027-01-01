"""Tests hors ligne : aucune clé ou donnée personnelle."""

import contextlib
import io
import json
import tempfile
import unittest
import urllib.error
from email.message import Message
from pathlib import Path
from unittest.mock import patch

import garmin_tempo as gt

FIXTURE = Path(__file__).parent / "fixtures" / "activities.json"


class GarminTempoTests(unittest.TestCase):
    def test_normalization_privacy_dates_and_duplicates(self):
        result = gt.fetch_fixture(FIXTURE, "2027-01-01", "2027-01-31")
        self.assertEqual(len(result), 3)
        self.assertEqual([x["sport"] for x in result], ["run", "bike", "strength"])
        self.assertEqual(result[0]["minutes"], 30)
        self.assertEqual(result[1]["distanceKm"], 25.5)
        self.assertEqual(result[0]["source"], "Garmin")
        self.assertEqual(result[0]["id"], "garmin_10001")
        self.assertEqual(
            set(result[0]),
            {
                "id",
                "date",
                "title",
                "sport",
                "minutes",
                "distanceKm",
                "intensity",
                "source",
            },
        )
        self.assertNotIn("Latitude", json.dumps(result))
        self.assertNotIn("fictif", json.dumps(result))

    def test_inclusive_dates(self):
        result = gt.fetch_fixture(FIXTURE, "2027-01-07", "2027-01-07")
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["sport"], "bike")

    def test_pagination_not_assuming_full_page(self):
        rows = json.loads(FIXTURE.read_text())[:3]
        offsets = []

        def fetch(offset, limit):
            offsets.append(offset)
            return rows[offset : offset + 1]

        self.assertEqual(
            len(gt.export_activities(fetch, "2027-01-01", "2027-01-31")), 3
        )
        self.assertEqual(offsets, [0, 1, 2, 3])

    def test_repeated_page_detected(self):
        row = json.loads(FIXTURE.read_text())[:1]
        with self.assertRaises(gt.TempoError):
            gt.export_activities(lambda offset, limit: row, "2027-01-01", "2027-01-31")

    def test_invalid_dates_and_numbers(self):
        for start, end in [("2027-02-31", "2027-03-01"), ("2027-01-07", "2027-01-01")]:
            with self.assertRaises(gt.TempoError):
                gt.valid_range(start, end)
        row = json.loads(FIXTURE.read_text())[0]
        for bad in [float("nan"), float("inf"), -5, True, "1800"]:
            with self.assertRaises(gt.TempoError):
                gt.normalize_activity({**row, "duration": bad})

    def test_official_token_contract(self):
        with patch.object(
            gt, "request_bytes", return_value=b"synthetic-test-token"
        ) as request:
            self.assertEqual(gt.obtain_token("synthetic-key"), "synthetic-test-token")
            request.assert_called_once_with(
                gt.TOKEN_PATH, "ApiKey synthetic-key", method="POST"
            )

    def test_online_contract_without_network(self):
        rows = json.loads(FIXTURE.read_text())[:1]
        with patch.object(
            gt,
            "request_bytes",
            side_effect=[b"synthetic-token", json.dumps(rows).encode(), b"[]"],
        ) as request:
            result = gt.fetch_online("synthetic-key", "2027-01-01", "2027-01-31")
        self.assertEqual(len(result), 1)
        self.assertEqual(
            request.call_args_list[1].kwargs["params"],
            {
                "start": 0,
                "limit": 100,
                "startDate": "2027-01-01",
                "endDate": "2027-01-31",
            },
        )
        self.assertEqual(request.call_args_list[1].args[1], "Bearer synthetic-token")

    def test_json_output_no_overwrite(self):
        with tempfile.TemporaryDirectory(dir=Path(__file__).parent) as temp:
            path = Path(temp) / "test.json"
            gt.write_export(path, gt.fetch_fixture(FIXTURE, "2027-01-01", "2027-01-31"))
            data = json.loads(path.read_text())
            self.assertEqual(data["garminTempo"], 1)
            self.assertEqual(len(data["activities"]), 3)
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            with self.assertRaises(FileExistsError):
                gt.write_export(path, [])
            self.assertEqual(len(json.loads(path.read_text())["activities"]), 3)

    def test_cli_offline_never_authenticates(self):
        with tempfile.TemporaryDirectory(dir=Path(__file__).parent) as temp:
            output = Path(temp) / "demo.json"
            with (
                patch.object(
                    gt, "fetch_online", side_effect=AssertionError("Network forbidden")
                ),
                contextlib.redirect_stdout(io.StringIO()),
            ):
                code = gt.main(
                    [
                        "--demo",
                        "--from-date",
                        "2027-01-01",
                        "--to-date",
                        "2027-01-31",
                        "--output",
                        str(output),
                    ]
                )
            self.assertEqual(code, 0)
            self.assertEqual(json.loads(output.read_text())["garminTempo"], 1)

    def test_http_failure_never_exposes_body_or_key(self):
        class Opener:
            def open(self, *args, **kwargs):
                raise urllib.error.HTTPError(
                    "https://personal.connectapi.garmin.com",
                    401,
                    "body-secret",
                    Message(),
                    io.BytesIO(b"body-secret"),
                )

        with (
            patch("urllib.request.build_opener", return_value=Opener()),
            self.assertRaises(gt.TempoError) as error,
        ):
            gt.request_bytes(gt.TOKEN_PATH, "ApiKey synthetic-key", method="POST")
        self.assertNotIn("body-secret", str(error.exception))
        self.assertNotIn("synthetic-key", str(error.exception))


if __name__ == "__main__":
    unittest.main()
