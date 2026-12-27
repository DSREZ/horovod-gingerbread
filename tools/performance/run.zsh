#!/bin/zsh
set -eu
if (( $# != 2 )); then
  echo 'Usage: zsh run.zsh <html> <new directory>' >&2
  exit 2
fi
here=${0:A:h}
input=${1:A}
out=${2:A}
py=${PYTHON:-python3}
"$py" -c 'import numpy'
command -v ffmpeg ffprobe node
if [[ ${EXPORT_ONLY:-0} != 1 ]]; then
  export PIN="$(shasum -a 256 "$input" | cut -d ' ' -f1)"
  echo "Source $PIN"
  node "$here/record.cjs" "$input" "$out"
  if [[ ${CHECK_SCORE:-0} == 1 ]]; then exit 0; fi
fi
"$py" "$here/measure-sync.py" "$out"
"$py" "$here/export.py" "$out"
echo "Video encoded: $out"
if [[ ${SKIP_PLAYBACK:-0} != 1 ]]; then
  node "$here/playback.cjs" "$out/Хоровод — След на снегу.mp4" "$out/воспроизведение.json"
fi
