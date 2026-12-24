#!/usr/bin/env bash
# Takes the sounds the theatre uses from the first game's assets and turns
# them into mp3 (Safari does not read ogg). Sources and licences: ../CREDITS.md
set -euo pipefail
cd "$(dirname "$0")/.."; src=../assets; mkdir -p public/sfx public/music
for n in splat:3 squish:5 thud:5 breach:5 clank:5 metal:5 wood:5 knock:5 burst:5 release:2 twang:2 whoosh:3 creak:3 click:4 panel:3 tease:3 streak:3 intro:1 clear:1 lose:1 record:1 reveal:1 boss:1 pause:1 resume:1 count:2 reload:1 harp:6; do
  k=${n%:*}; for ((i = 0; i < ${n#*:}; i++)); do ffmpeg -v error -y -i "$src/sfx/${k}_$i.ogg" -ac 1 -ar 44100 -c:a libmp3lame -q:a 5 "public/sfx/${k}_$i.mp3"; done
done
ffmpeg -v error -y -i "$src/music/menu.ogg" -c:a libmp3lame -b:a 96k public/music/menu.mp3
du -ch public/sfx/*.mp3 public/music/*.mp3 | tail -1
