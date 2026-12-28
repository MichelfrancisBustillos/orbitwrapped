#!/bin/sh
# usage: bench.sh <project dir> <cpus> [render flags]   Renders offline with a CPU limit and prints wall time.
set -eu
project=$1; cpus=$2; shift 2
cd "$(dirname "$0")/.."
name=$(basename "$project")
start=$(date +%s)
docker run --rm --network none --shm-size 1g --cpus "$cpus" -v "$PWD/$project:/project" -v "$PWD/out:/out" \
  orbitwrapped hyperframes render /project --no-browser-gpu --output "/out/$name.mp4" "$@" > "out/$name.log" 2>&1
echo "$name cpus=$cpus seconds=$(($(date +%s) - start)) size=$(stat -c %s "out/$name.mp4")"
