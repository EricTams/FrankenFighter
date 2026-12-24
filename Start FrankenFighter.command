#!/bin/zsh
# Double-click to run the game on this Mac. Close the window to stop it.
cd "$(dirname "$0")"
[ -d node_modules ] || npm install
# This Mac's Wi-Fi address, so that invite codes also work from phones.
address=$(ipconfig getifaddr en0 || ipconfig getifaddr en1 || echo localhost)
(sleep 2; open "http://$address:5180/FrankenFighter/") &
exec npm run dev
