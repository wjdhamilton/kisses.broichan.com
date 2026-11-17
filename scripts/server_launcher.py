"""Run the local Kisses server independently of a Terminal or Codex session."""

from __future__ import annotations

import argparse
import fcntl
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import signal
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import ProxyHandler, build_opener
from story_plan_api import StoryPlanRequestMixin


SCRIPT = Path(__file__).resolve()
PROJECT_ROOT = SCRIPT.parent.parent
LOCAL_DIR = PROJECT_ROOT / ".local"
HEALTH_PATH = "/__kisses_health__"
OPENER = build_opener(ProxyHandler({}))


class LaunchError(Exception):
    pass


def tool(name: str) -> str:
    found = shutil.which(name)
    if not found:
        raise LaunchError(f"Cannot find the system {name} command.")
    return found


def capture(*command: str) -> str:
    return subprocess.run(command, text=True, capture_output=True, timeout=5).stdout.strip()


def pid_file(port: int) -> Path:
    return LOCAL_DIR / f"server-{port}.pid"


def log_file(port: int) -> Path:
    return LOCAL_DIR / f"server-{port}.log"


def listeners(port: int) -> set[int]:
    output = capture(tool("lsof"), "-nP", f"-iTCP:{port}", "-sTCP:LISTEN", "-t")
    return {int(line) for line in output.splitlines() if line.isdigit()}


def command_matches(command: str, directory: Path, port: int) -> bool:
    """Identify only this checkout's server, including the old manual command."""
    if directory.resolve() != PROJECT_ROOT:
        return False
    try:
        args = shlex.split(command)
    except ValueError:
        return False
    if not args or not re.fullmatch(r"python(?:\d+(?:\.\d+)*)?", Path(args[0]).name, re.IGNORECASE):
        return False
    if len(args) == 5 and Path(args[1]).resolve() == SCRIPT:
        return args[2:] == ["serve", "--port", str(port)]
    # Do not adopt arbitrary Python scripts, --directory overrides, remote
    # binds or servers in another checkout just because the port matches.
    return args[1:] == ["-m", "http.server", str(port), "--bind", "127.0.0.1"]


def owned(pid: int, port: int) -> bool:
    if pid <= 1:
        return False
    command = capture(tool("ps"), "-p", str(pid), "-o", "command=")
    directory = capture(tool("lsof"), "-a", "-p", str(pid), "-d", "cwd", "-Fn")
    paths = [Path(line[1:]) for line in directory.splitlines() if line.startswith("n/")]
    return bool(paths) and command_matches(command, paths[0], port)


def saved_pid(port: int) -> int | None:
    try:
        saved = json.loads(pid_file(port).read_text())
        if saved["port"] == port:
            return int(saved["pid"])
    except (OSError, ValueError, KeyError, TypeError):
        pass
    return None


def managed_pids(port: int) -> set[int]:
    active = listeners(port)
    if any(not owned(pid, port) for pid in active):
        raise LaunchError(f"Port {port} is being used by another application; it has been left running.")
    saved = saved_pid(port)
    if saved is not None and owned(saved, port):
        active.add(saved)
    return active


def healthy(port: int) -> bool:
    url = f"http://127.0.0.1:{port}"
    try:
        with OPENER.open(url + HEALTH_PATH, timeout=1) as response:
            data = json.load(response)
            return isinstance(data, dict) and data.get("service") == "kisses-greybox" and data.get("root") == str(PROJECT_ROOT)
    except (URLError, OSError, ValueError):
        # Recognise this project's earlier python -m http.server for a safe
        # one-time restart. Process ownership is checked separately above.
        try:
            with OPENER.open(url + "/", timeout=1) as response:
                return response.read() == (PROJECT_ROOT / "index.html").read_bytes()
        except (URLError, OSError):
            return False


def clear_pid(port: int, pid: int) -> None:
    if saved_pid(port) == pid:
        pid_file(port).unlink(missing_ok=True)


def stop(port: int) -> None:
    pids = managed_pids(port)
    for pid in pids:
        if owned(pid, port):
            try:
                os.kill(pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
    deadline = time.monotonic() + 6
    while any(owned(pid, port) for pid in pids):
        if time.monotonic() >= deadline:
            raise LaunchError("The server is still shutting down. Wait a moment and try again.")
        time.sleep(0.1)
    for pid in pids:
        clear_pid(port, pid)


def start(port: int) -> None:
    if managed_pids(port):
        if healthy(port):
            return
        raise LaunchError("The game server is not responding. Use restart instead of start.")
    with log_file(port).open("ab") as log:
        process = subprocess.Popen(
            [sys.executable, str(SCRIPT), "serve", "--port", str(port)],
            cwd=PROJECT_ROOT, stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT,
            start_new_session=True, close_fds=True,
        )
    try:
        pid_file(port).write_text(json.dumps({"pid": process.pid, "port": port}))
        deadline = time.monotonic() + 12
        while time.monotonic() < deadline:
            if process.poll() is not None:
                raise LaunchError(f"The server could not start. Details: {log_file(port)}")
            if healthy(port):
                return
            time.sleep(0.15)
        raise LaunchError(f"The server did not become ready. Details: {log_file(port)}")
    except BaseException:
        if process.poll() is None:
            process.terminate()
        process.wait(timeout=5)
        clear_pid(port, process.pid)
        raise


class GameHandler(StoryPlanRequestMixin, SimpleHTTPRequestHandler):
    def do_GET(self) -> None:
        if urlsplit(self.path).path != HEALTH_PATH:
            return super().do_GET()
        body = json.dumps({"service": "kisses-greybox", "root": str(PROJECT_ROOT)}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("start", "stop", "restart", "status", "serve"), nargs="?", default="restart")
    parser.add_argument("--port", type=int, default=4173)
    parser.add_argument("--open", action="store_true", help="Open the game in the default browser")
    args = parser.parse_args(argv)
    if not 1 <= args.port <= 65535:
        parser.error("port must be between 1 and 65535")
    try:
        if args.action == "serve":
            with ThreadingHTTPServer(("127.0.0.1", args.port), partial(GameHandler, directory=str(PROJECT_ROOT))) as server:
                server.serve_forever()
            return 0
        LOCAL_DIR.mkdir(parents=True, exist_ok=True)
        with (LOCAL_DIR / f"launcher-{args.port}.lock").open("a") as lock:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError as reason:
                raise LaunchError("Another game launcher is running. Please wait for it to finish.") from reason
            if args.action == "status":
                running = bool(managed_pids(args.port)) and healthy(args.port)
                print("Kisses is running." if running else "Kisses is stopped.")
                return 0 if running else 1
            if args.action in ("restart", "stop"):
                stop(args.port)
            if args.action != "stop":
                start(args.port)
                url = f"http://127.0.0.1:{args.port}/"
                print(f"Kisses is running: {url}")
                print("You can close this Terminal window; the game server will keep running.")
                if args.open:
                    subprocess.run([tool("open"), url], check=True)
            else:
                print("Kisses is stopped.")
        return 0
    except (LaunchError, OSError, subprocess.SubprocessError) as reason:
        print(f"Kisses: {reason}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
