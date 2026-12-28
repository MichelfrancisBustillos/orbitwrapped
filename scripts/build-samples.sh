#!/bin/sh
# Rebuilds every sample project for every theme into work/<theme>-<sample>.
set -eu
cd "$(dirname "$0")/.."
docker run --rm --network none -v "$PWD:/project" -w /project orbitwrapped sh -c '
  node scripts/make-samples.ts
  for t in $(ls -d themes/*/ | xargs -n 1 basename); do for d in sample light extreme; do printf "$t $d: "; node src/build-video.ts data/$d work/$t-$d --theme $t; done; done'
