#!/bin/sh
# Serve dist with vite preview, take screenshots + video, stop server.
cd "$(dirname "$0")/.." && pkill -f "vite preview" ; ./node_modules/.bin/vite preview --port 4173 --strictPort >/tmp/uge-preview.log 2>&1 &
sleep 2; node scripts/shots.mjs "$@"; pkill -f "vite preview"; true
