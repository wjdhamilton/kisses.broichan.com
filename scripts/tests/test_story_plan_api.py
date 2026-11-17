"""Exercise actual HTTP persistence against an isolated project directory."""
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from threading import Thread
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from server_launcher import GameHandler
from story_plan_api import MAX_BYTES, PLAN_FILE, STORY_PLAN_PATH, validate_plan


class QuietHandler(GameHandler):
    def log_message(self, *_args):
        pass


def plan(title="Author's plan"):
    return {"kind": "kisses-story-plan", "version": 1, "title": title, "notes": "Literal notes 🐈", "tasks": []}


class StoryPlanAPI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temporary = TemporaryDirectory()
        cls.root = Path(cls.temporary.name)
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=cls.temporary.name))
        cls.thread = Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()
        cls.temporary.cleanup()

    def setUp(self):
        self.path = self.root / PLAN_FILE
        self.path.unlink(missing_ok=True)

    def request(self, method="GET", value=None, revision="missing", headers=None, path=STORY_PLAN_PATH):
        connection = HTTPConnection("127.0.0.1", self.server.server_port, timeout=3)
        request_headers = {"Content-Type": "application/json", "If-Match": f'"{revision}"'}
        request_headers.update(headers or {})
        body = None if value is None else json.dumps(value).encode()
        connection.request(method, path, body, request_headers)
        response = connection.getresponse()
        result = response.status, json.loads(response.read()), dict(response.getheaders())
        connection.close()
        return result

    def test_read_write_round_trip_and_revision(self):
        code, initial, headers = self.request()
        self.assertEqual(code, 200)
        self.assertEqual(initial, {"file": PLAN_FILE, "revision": "missing", "plan": None})
        self.assertEqual(headers["Cache-Control"], "no-store")
        code, saved, _ = self.request("PUT", plan())
        self.assertEqual(code, 200)
        self.assertEqual(json.loads(self.path.read_text()), plan())
        self.assertEqual(self.request()[1], saved)
        code, updated, _ = self.request("PUT", plan("Edited"), saved["revision"])
        self.assertEqual(code, 200)
        self.assertNotEqual(updated["revision"], saved["revision"])
        code, current, _ = self.request("PUT", plan("Stale tab"), saved["revision"])
        self.assertEqual(code, 409)
        self.assertEqual(current, updated)
        self.assertEqual(json.loads(self.path.read_text())["title"], "Edited")

    def test_concurrent_creates_only_one_wins(self):
        with ThreadPoolExecutor(max_workers=2) as pool:
            responses = list(pool.map(lambda title: self.request("PUT", plan(title)), ["One", "Two"]))
        self.assertEqual(sorted(response[0] for response in responses), [200, 409])
        self.assertIn(json.loads(self.path.read_text())["title"], ["One", "Two"])

    def test_external_edits_and_corrupt_file_are_preserved(self):
        saved = self.request("PUT", plan())[1]
        self.path.write_text(json.dumps(plan("External writing")))
        self.assertEqual(self.request("PUT", plan("Old tab"), saved["revision"])[0], 409)
        self.path.write_text("damaged file; preserve for recovery")
        self.assertEqual(self.request()[0], 422)
        self.assertEqual(self.request("PUT", plan())[0], 422)
        self.assertEqual(self.path.read_text(), "damaged file; preserve for recovery")

    def test_validation_origin_and_fixed_path(self):
        for value in [{}, {**plan(), "wireGameplay": True}, plan(""), {**plan(), "tasks": [{}]}, {**plan(), "notes": "x" * 10001}]:
            self.assertEqual(self.request("PUT", value)[0], 422)
        self.assertFalse(self.path.exists())
        self.assertEqual(self.request("PUT", plan(), headers={"Origin": "https://elsewhere.example"})[0], 403)
        self.assertEqual(self.request("PUT", plan(), headers={"Host": "elsewhere.example"})[0], 403)
        self.assertEqual(self.request("PUT", plan(), path="/elsewhere.json")[0], 404)
        self.assertEqual(self.request("PUT", plan(), headers={"If-Match": ""})[0], 428)
        self.assertEqual(self.request("PUT", plan(), headers={"Content-Type": "text/plain"})[0], 415)
        self.assertEqual(self.request("PUT", plan(), headers={"Content-Length": str(MAX_BYTES + 1)})[0], 413)
        self.assertFalse(self.path.exists())

    def test_atomic_write_failure_keeps_previous_plan(self):
        saved = self.request("PUT", plan())[1]
        with patch("story_plan_api.os.replace", side_effect=OSError("Disk failure")):
            self.assertEqual(self.request("PUT", plan("Failed"), saved["revision"])[0], 422)
        self.assertEqual(json.loads(self.path.read_text()), plan())
        self.assertEqual(list(self.path.parent.glob(".plan-*.tmp")), [])

    def test_unicode_bounds_match_javascript(self):
        validate_plan(plan("🐈" * 60))
        with self.assertRaises(ValueError):
            validate_plan(plan("🐈" * 61))


if __name__ == "__main__":
    unittest.main()
