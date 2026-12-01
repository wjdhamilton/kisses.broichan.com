"""Local-only, atomic persistence for the independent story authoring brief."""

import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
from urllib.parse import urlsplit

STORY_PLAN_PATH = "/__kisses_story_plan__"
PLAN_FILE = "story/plan.json"
MAX_BYTES = 20_000_000
ID = re.compile(r"[a-z0-9][a-z0-9-]{0,63}\Z")
ARTWORK = {"house", "rug", "furniture", "lego", "family", "dyson", "hoover", "kisses", "stilton"}
REFERENCES = {"", "rug", "furniture", "lego", "family", "dyson", "hoover", "finish"}


def validate_plan(plan):
    """Mirror story-plan.js v1 bounds; never accept executable mission wiring."""
    def keys(value, allowed):
        if not isinstance(value, dict) or set(value) != set(allowed):
            raise ValueError("Invalid plan fields.")

    def text(value, maximum, required=False):
        # JavaScript measures UTF-16 code units, including paired emoji.
        if not isinstance(value, str) or len(value.encode("utf-16-le", "surrogatepass")) // 2 > maximum or (required and not value.strip()):
            raise ValueError("Invalid or overlong plan text.")

    def array(value, maximum):
        if not isinstance(value, list) or len(value) > maximum:
            raise ValueError("Invalid plan list.")

    keys(plan, ["kind", "version", "title", "notes", "tasks"])
    if plan["kind"] != "kisses-story-plan" or type(plan["version"]) is not int or plan["version"] != 1:
        raise ValueError("Use a version 1 Kisses story plan.")
    text(plan["title"], 120, True)
    text(plan["notes"], 10000)
    array(plan["tasks"], 16)
    task_ids = set()
    fields = ["id", "label", "objective", "when", "doneWhen", "notes", "gameTaskId", "hints", "intro", "completion"]

    def identifier(value, used):
        if not isinstance(value, str) or not ID.fullmatch(value) or value in used:
            raise ValueError("Invalid or duplicate plan ID.")
        used.add(value)

    def node(value, major):
        keys(value, fields + (["subtasks"] if major else []))
        identifier(value["id"], task_ids)
        if len(task_ids) > 40 or not isinstance(value["gameTaskId"], str) or value["gameTaskId"] not in REFERENCES:
            raise ValueError("Invalid task count or game reference.")
        for key, maximum in [("label", 120), ("objective", 1000), ("when", 2000), ("doneWhen", 2000), ("notes", 10000)]:
            text(value[key], maximum, key == "label")
        array(value["hints"], 3)
        if len(value["hints"]) != 3:
            raise ValueError("Provide three hint fields.")
        for hint in value["hints"]:
            text(hint, 2000)
        panel_ids = set()
        for beat in ["intro", "completion"]:
            array(value[beat], 8)
            for panel in value[beat]:
                keys(panel, ["id", "title", "speaker", "text", "artwork"])
                identifier(panel["id"], panel_ids)
                if not isinstance(panel["artwork"], str) or panel["artwork"] not in ARTWORK:
                    raise ValueError("Unknown placeholder artwork.")
                for key, maximum in [("title", 120), ("speaker", 80), ("text", 2400)]:
                    text(panel[key], maximum)
        if major:
            array(value["subtasks"], 24)
            for subtask in value["subtasks"]:
                node(subtask, False)

    for task in plan["tasks"]:
        node(task, True)
    return plan


def parse_plan(raw):
    def invalid_constant(_value):
        raise ValueError("Invalid JSON number.")
    return validate_plan(json.loads(raw, parse_constant=invalid_constant))


class StoryPlanRequestMixin:
    def plan_response(self, code, value):
        body = json.dumps(value, ensure_ascii=True).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def plan_origin_allowed(self):
        host = self.headers.get("Host", "")
        allowed = {f"127.0.0.1:{self.server.server_port}", f"localhost:{self.server.server_port}"}
        return host in allowed and self.headers.get("Origin", f"http://{host}") == f"http://{host}"

    def plan_snapshot(self):
        path = Path(self.directory) / PLAN_FILE
        if not path.exists():
            return {"file": PLAN_FILE, "revision": "missing", "plan": None}
        if path.stat().st_size > MAX_BYTES:
            raise ValueError("Project plan is larger than 20 MB; it was left untouched.")
        raw = path.read_bytes()
        return {"file": PLAN_FILE, "revision": hashlib.sha256(raw).hexdigest(), "plan": parse_plan(raw)}

    def do_GET(self):
        if urlsplit(self.path).path != STORY_PLAN_PATH:
            return super().do_GET()
        if not self.plan_origin_allowed():
            return self.plan_response(403, {"error": "Use the local game origin."})
        try:
            self.plan_response(200, self.plan_snapshot())
        except (ValueError, OSError, RecursionError) as error:
            self.plan_response(422, {"error": f"Cannot read project plan: {error}"})

    def do_PUT(self):
        if urlsplit(self.path).path != STORY_PLAN_PATH:
            return self.plan_response(404, {"error": "Unknown save endpoint."})
        if not self.plan_origin_allowed():
            return self.plan_response(403, {"error": "Use the local game origin."})
        expected = self.headers.get("If-Match")
        if not expected:
            return self.plan_response(428, {"error": "Read the project revision before saving."})
        if self.headers.get_content_type() != "application/json" or self.headers.get("Transfer-Encoding"):
            return self.plan_response(415, {"error": "Send a JSON plan with Content-Length."})
        try:
            length = int(self.headers.get("Content-Length", "-1"))
            if not 0 <= length <= MAX_BYTES:
                return self.plan_response(413, {"error": "Plan must be no larger than 20 MB."})
            self.connection.settimeout(10)
            raw = self.rfile.read(length)
            if len(raw) != length:
                raise ValueError("Incomplete plan upload.")
            plan = parse_plan(raw)
            root = Path(self.directory)
            (root / ".local").mkdir(exist_ok=True)
            with (root / ".local/story-plan.lock").open("a") as lock:
                fcntl.flock(lock, fcntl.LOCK_EX)
                current = self.plan_snapshot()
                if expected != f'"{current["revision"]}"':
                    return self.plan_response(409, current)
                target = root / PLAN_FILE
                target.parent.mkdir(exist_ok=True)
                temporary = None
                try:
                    with tempfile.NamedTemporaryFile(dir=target.parent, prefix=".plan-", suffix=".tmp", delete=False) as output:
                        temporary = output.name
                        output.write((json.dumps(plan, indent=2, ensure_ascii=True) + "\n").encode())
                        output.flush()
                        os.fsync(output.fileno())
                    os.replace(temporary, target)
                finally:
                    if temporary and os.path.exists(temporary):
                        os.unlink(temporary)
                self.plan_response(200, self.plan_snapshot())
        except (ValueError, OSError, RecursionError) as error:
            self.plan_response(422, {"error": f"Project plan was not saved: {error}"})
