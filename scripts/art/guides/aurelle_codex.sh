#!/usr/bin/env bash
# Runs one Codex painter step for Aurelle: aurelle_codex.sh <log> <prompt_file> [images...]
# (docs/ART.md 0: ChatGPT login, gpt-6.1-sol, effort max, --image= form, stdin from /dev/null)
log="$1"; pf="$2"; shift 2
args=()
for f in "$@"; do args+=("--image=$f"); done
cd D:/Repositories/starci-league
codex exec -m gpt-6.1-sol -c model_reasoning_effort="max" --skip-git-repo-check --sandbox workspace-write "${args[@]}" -C D:/Repositories/starci-league "$(cat "$pf")" < /dev/null > "$log" 2>&1
echo "exit $? $log"
