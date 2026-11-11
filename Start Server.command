#!/bin/bash
set -eu

cd -- "$(dirname -- "$0")"
url='http://127.0.0.1:4173/'

if curl --silent --fail --max-time 2 "$url" | cmp -s index.html -; then
  printf 'The game server is already running at %s\n' "$url"
  exit 0
fi

printf 'Starting the game server at %s\n' "$url"
printf 'Leave this Terminal window open. Press Control-C to stop the server.\n'
exec python3 -m http.server 4173 --bind 127.0.0.1
