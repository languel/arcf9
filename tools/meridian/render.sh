#!/bin/bash
set -eo pipefail
cd "$(dirname "$0")"
clang++ -std=c++17 -O3 -ffast-math -fblocks meridian.cpp -o meridian
./meridian 3072 0 864 1 | ffmpeg -v error -y -threads 6 -f rawvideo -pixel_format rgb24 -video_size 3072x1536 -framerate 24 -i - -vf 'scale=out_color_matrix=bt709,format=yuv420p' -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libx264 -threads 10 -preset veryfast -crf 17 -movflags +faststart ../../assets/demos/meridian/meridian.mp4
