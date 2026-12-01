#!/bin/bash
# The newest glibc a set of Linux programs and libraries needs, and a check that it is no newer
# than the oldest the app supports (alpha 9.1: ffmpeg built on CI's newest Ubuntu needed glibc
# 2.43, so speech and media failed on most distributions).
#
#   bash scripts/check-glibc.sh <highest allowed, e.g. 2.28> <file>...
#   bash scripts/check-glibc.sh - <file>...      only reports
#
# Reads the versioned symbols each file asks of glibc (objdump -T, from binutils).
set -euo pipefail

MAX=${1:-}
[ -n "$MAX" ] && [ $# -ge 2 ] || { echo "usage: check-glibc.sh <highest allowed|-> <file>..." >&2; exit 2; }
shift

newest=$(for f in "$@"; do objdump -T "$f"; done | grep -oE 'GLIBC_[0-9]+(\.[0-9]+)+' | sed 's/GLIBC_//' | sort -u -V | tail -1)
[ -n "$newest" ] || { echo "No glibc symbols found in: $*" >&2; exit 1; }
echo "Newest glibc needed: $newest ($# file(s))."
if [ "$MAX" != - ] && [ "$(printf '%s\n%s\n' "$MAX" "$newest" | sort -V | tail -1)" != "$MAX" ]; then
  echo "That is newer than glibc $MAX, the oldest supported. What needs it:" >&2
  for f in "$@"; do
    need=$(objdump -T "$f" | grep -oE 'GLIBC_[0-9]+(\.[0-9]+)+' | sed 's/GLIBC_//' | sort -u -V | tail -1)
    [ "$(printf '%s\n%s\n' "$MAX" "$need" | sort -V | tail -1)" = "$MAX" ] || echo "  $f: $need" >&2
  done
  exit 1
fi
