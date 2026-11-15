"""Check project-only ownership and detached local-server lifecycle."""

import contextlib
import fcntl
import io
import json
import os
from pathlib import Path
import plistlib
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server_launcher as launcher


class LauncherTests(unittest.TestCase):
    def test_app_launches_from_finder_environment_without_terminal_input(self):
        bundle = launcher.PROJECT_ROOT / 'Start Server.app'
        info = plistlib.loads((bundle / 'Contents/Info.plist').read_bytes())
        self.assertEqual(info['CFBundlePackageType'], 'APPL')
        self.assertTrue(info['LSUIElement'])
        entry = bundle / 'Contents/MacOS' / info['CFBundleExecutable']
        self.assertTrue(os.access(entry, os.X_OK))
        with tempfile.TemporaryDirectory(prefix='Kisses launcher with spaces ') as directory:
            project = Path(directory)
            copied = project / 'Start Server.app'
            shutil.copytree(bundle, copied)
            shutil.copy2(launcher.PROJECT_ROOT / 'Kisses.command', project / 'Kisses.command')
            scripts = project / 'scripts'
            scripts.mkdir()
            # Replace only the server operation: execute the real app and shell
            # entry points, without opening a browser or using a real port.
            (scripts / 'server_launcher.py').write_text(
                'import json, os, sys\n'
                'print(json.dumps({"args": sys.argv[1:], "cwd": os.getcwd(), "input": sys.stdin.read()}))\n')
            result = subprocess.run([str(copied / 'Contents/MacOS' / info['CFBundleExecutable'])],
                                    cwd='/', env={'PATH': '/usr/bin:/bin'},
                                    input='This must not be read or need Enter.\n', text=True,
                                    capture_output=True, timeout=10)
            self.assertEqual(result.returncode, 0, result.stderr)
            output = json.loads((project / '.local/launcher.log').read_text())
            self.assertEqual(output, {'args': ['restart', '--open'],
                                     'cwd': str(project.resolve()), 'input': ''})

    def test_matches_only_our_exact_server_and_port(self):
        command = f"{sys.executable} {launcher.SCRIPT} serve --port 4173"
        self.assertTrue(launcher.command_matches(command, launcher.PROJECT_ROOT, 4173))
        self.assertFalse(launcher.command_matches(command, launcher.PROJECT_ROOT, 4174))
        self.assertFalse(launcher.command_matches(command, Path('/tmp/another-project'), 4173))
        self.assertFalse(launcher.command_matches(command.replace('serve', 'restart'), launcher.PROJECT_ROOT, 4173))
        self.assertFalse(launcher.command_matches(f'{sys.executable} -c "{command}"', launcher.PROJECT_ROOT, 4173))
        manual = f'{sys.executable} -m http.server 4173 --bind 127.0.0.1'
        self.assertTrue(launcher.command_matches(manual, launcher.PROJECT_ROOT, 4173))
        self.assertFalse(launcher.command_matches(manual.replace('127.0.0.1', '0.0.0.0'), launcher.PROJECT_ROOT, 4173))
        self.assertFalse(launcher.command_matches(manual + ' --directory /tmp', launcher.PROJECT_ROOT, 4173))

    def test_foreign_listener_is_never_signalled(self):
        with patch.object(launcher, 'listeners', return_value={123}), \
             patch.object(launcher, 'owned', return_value=False), \
             patch.object(launcher.os, 'kill') as kill:
            with self.assertRaisesRegex(launcher.LaunchError, 'another application'):
                launcher.stop(4173)
            kill.assert_not_called()

    def test_stale_pid_cannot_authorise_a_signal(self):
        with patch.object(launcher, 'listeners', return_value=set()), \
             patch.object(launcher, 'saved_pid', return_value=123), \
             patch.object(launcher, 'owned', return_value=False), \
             patch.object(launcher.os, 'kill') as kill:
            launcher.stop(4173)
            kill.assert_not_called()

    def test_ownership_is_rechecked_before_signal(self):
        with patch.object(launcher, 'managed_pids', return_value={123}), \
             patch.object(launcher, 'owned', return_value=False), \
             patch.object(launcher, 'clear_pid'), patch.object(launcher.os, 'kill') as kill:
            launcher.stop(4173)
            kill.assert_not_called()

    def test_running_start_does_not_spawn_duplicate(self):
        with patch.object(launcher, 'managed_pids', return_value={123}), \
             patch.object(launcher, 'healthy', return_value=True), \
             patch.object(launcher.subprocess, 'Popen') as spawn:
            launcher.start(4173)
            spawn.assert_not_called()

    def test_unhealthy_existing_server_requires_restart(self):
        with patch.object(launcher, 'managed_pids', return_value={123}), \
             patch.object(launcher, 'healthy', return_value=False), \
             patch.object(launcher.subprocess, 'Popen') as spawn:
            with self.assertRaisesRegex(launcher.LaunchError, 'restart'):
                launcher.start(4173)
            spawn.assert_not_called()

    def test_detached_launch_and_failed_start_cleanup(self):
        with tempfile.TemporaryDirectory() as directory, \
             patch.object(launcher, 'LOCAL_DIR', Path(directory)), \
             patch.object(launcher, 'managed_pids', return_value=set()), \
             patch.object(launcher, 'healthy', return_value=True), \
             patch.object(launcher.subprocess, 'Popen') as spawn:
            child = Mock(pid=123)
            child.poll.return_value = None
            spawn.return_value = child
            launcher.start(4173)
            options = spawn.call_args.kwargs
            self.assertTrue(options['start_new_session'])
            self.assertTrue(options['close_fds'])
            self.assertEqual(options['cwd'], launcher.PROJECT_ROOT)
            self.assertEqual(options['stdin'], subprocess.DEVNULL)
            self.assertEqual(launcher.saved_pid(4173), 123)
            child.poll.return_value = 1
            with self.assertRaisesRegex(launcher.LaunchError, 'could not start'):
                launcher.start(4173)
            self.assertFalse(launcher.pid_file(4173).exists())

    def test_lock_prevents_concurrent_launch(self):
        with tempfile.TemporaryDirectory() as directory, \
             patch.object(launcher, 'LOCAL_DIR', Path(directory)), \
             patch.object(launcher, 'start') as start:
            with (Path(directory) / 'launcher-4173.lock').open('a') as lock:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
                with contextlib.redirect_stderr(io.StringIO()):
                    self.assertEqual(launcher.main(['start']), 1)
                start.assert_not_called()

    def test_restart_opens_browser_only_after_success(self):
        with tempfile.TemporaryDirectory() as directory, \
             patch.object(launcher, 'LOCAL_DIR', Path(directory)), \
             patch.object(launcher, 'stop') as stop, patch.object(launcher, 'start') as start, \
             patch.object(launcher, 'tool', return_value='/usr/bin/open'), \
             patch.object(launcher.subprocess, 'run') as run, contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(launcher.main(['restart', '--open']), 0)
            stop.assert_called_once_with(4173)
            start.assert_called_once_with(4173)
            run.assert_called_once_with(['/usr/bin/open', 'http://127.0.0.1:4173/'], check=True)
            start.side_effect = launcher.LaunchError('failed')
            run.reset_mock()
            with contextlib.redirect_stderr(io.StringIO()):
                self.assertEqual(launcher.main(['restart', '--open']), 1)
            run.assert_not_called()


@unittest.skipUnless(os.environ.get('KISSES_LAUNCHER_INTEGRATION') == '1', 'Opt in to real local-port lifecycle check')
class LifecycleTests(unittest.TestCase):
    def test_detached_start_reuse_restart_stop_and_foreign_port(self):
        with socket.socket() as probe:
            probe.bind(('127.0.0.1', 0))
            port = probe.getsockname()[1]
        command = [sys.executable, str(launcher.SCRIPT)]

        def invoke(action):
            return subprocess.run([*command, action, '--port', str(port)], cwd='/tmp',
                                  text=True, capture_output=True, timeout=25)

        first = second = None
        try:
            result = invoke('start')
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            first = launcher.saved_pid(port)
            self.assertIsNotNone(first)
            self.assertTrue(launcher.owned(first, port))
            self.assertNotEqual(os.getsid(first), os.getsid(0), 'Server survives its launching Terminal session.')
            self.assertTrue(launcher.healthy(port))
            with launcher.OPENER.open(f'http://127.0.0.1:{port}/') as response:
                self.assertEqual(response.read(), (launcher.PROJECT_ROOT / 'index.html').read_bytes())
            self.assertEqual(invoke('start').returncode, 0)
            self.assertEqual(launcher.saved_pid(port), first)
            self.assertEqual(invoke('status').returncode, 0)
            result = invoke('restart')
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            second = launcher.saved_pid(port)
            self.assertNotEqual(first, second)
            self.assertTrue(launcher.healthy(port))
            self.assertEqual(invoke('stop').returncode, 0)
            self.assertFalse(launcher.pid_file(port).exists())
            self.assertEqual(invoke('status').returncode, 1)
            # A real, unrelated listener must survive an attempted restart.
            with socket.socket() as foreign:
                foreign.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
                foreign.bind(('127.0.0.1', port))
                foreign.listen()
                result = invoke('restart')
                self.assertEqual(result.returncode, 1)
                self.assertIn('another application', result.stderr)
                self.assertGreater(foreign.fileno(), 0)
        finally:
            invoke('stop')
            for pid in (first, second):
                if pid and launcher.owned(pid, port):
                    os.kill(pid, signal.SIGTERM)


if __name__ == '__main__':
    unittest.main()
