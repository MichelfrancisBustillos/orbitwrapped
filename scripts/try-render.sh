#!/bin/sh
# Creates one video from the invented sample year, offline, and checks that it has a picture and sound.
set -eu
cd "$(dirname "$0")/.."
docker run --rm --network none --shm-size 1g -v "$PWD/data:/app/data:ro" orbitwrapped sh -euc '
  node src/build-video.ts data/sample /tmp/project --theme cosmic
  hyperframes render /tmp/project --no-browser-gpu --output /tmp/video.mp4 > /tmp/log 2>&1 || { tail -50 /tmp/log; exit 1; }
  found=$(ffprobe -v error -show_entries stream=codec_name,width,height -of csv=p=0 /tmp/video.mp4 | tr "\n" " ")
  echo "$found"
  [ "$found" = "h264,1080,1920 aac " ]'
