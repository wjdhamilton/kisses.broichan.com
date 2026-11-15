#!/bin/sh
set -eu
cd "$(dirname "$0")"
# Finder-launched apps have a minimal PATH; choose a real Python executable
# directly rather than depending on an interactive shell's aliases or setup.
for kisses_python in /opt/homebrew/bin/python3 /usr/local/bin/python3 /usr/bin/python3; do
  if [ -x "$kisses_python" ]; then
    exec "$kisses_python" scripts/server_launcher.py restart --open
  fi
done
printf '%s\n' 'Kisses could not find Python 3.' >&2
exit 1
