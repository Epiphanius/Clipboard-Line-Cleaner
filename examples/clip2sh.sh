#!/usr/bin/env bash
set -euo pipefail

default_dir="$HOME/bin"
default_base="output"
target="${1:-}"

next_available_path() {
    local dir="$1"
    local base="$2"
    if [[ ! -e "$dir/${base}.sh" ]]; then
        echo "$dir/${base}.sh"
        return
    fi
    local n=1
    while [[ -e "$dir/${base}_${n}.sh" ]]; do
        ((n++))
    done
    echo "$dir/${base}_${n}.sh"
}

if [[ -z "$target" ]]; then
    mkdir -p "$default_dir"
    target="$(next_available_path "$default_dir" "$default_base")"
elif [[ -d "$target" || "$target" == */ ]]; then
    mkdir -p "$target"
    target="$(next_available_path "${target%/}" "$default_base")"
elif [[ "$target" != */* ]]; then
    mkdir -p "$default_dir"
    target="$default_dir/$target"
else
    mkdir -p "$(dirname "$target")"
fi

tmp=$(mktemp) || exit 1
trap 'rm -f "$tmp"' EXIT

if [[ -n "${WAYLAND_DISPLAY:-}" ]] && command -v wl-paste &>/dev/null; then
    wl-paste --no-newline > "$tmp"
elif command -v xclip &>/dev/null; then
    xclip -o -selection clipboard > "$tmp"
elif command -v xsel &>/dev/null; then
    xsel -ob > "$tmp"
else
    echo "Error: No clipboard utility found (install xclip, xsel, or wl-clipboard)." >&2
    exit 1
fi

sed -i 's/\r$//' "$tmp"
[[ -n "$(tail -c1 "$tmp")" ]] && echo "" >> "$tmp"

if [[ "$(head -n 1 "$tmp")" != "#!"* ]]; then
    echo "Aborted: Clipboard does not start with a '#!' shebang (found: '$(head -n 1 "$tmp")')." >&2
    exit 1
fi

if [[ -e "$target" ]]; then
    read -rp "File '$target' already exists. Overwrite? [y/N] " confirm
    if [[ ! "$confirm" =~ ^[Yy]$ ]]; then
        echo "Aborted."
        exit 1
    fi
fi

mv "$tmp" "$target"
chmod +x "$target"

if bash -n "$target"; then
    echo "OK: Saved executable script to '$target' ($(wc -l < "$target") lines, syntax valid)."
    if command -v shellcheck &>/dev/null; then
        shellcheck "$target" || true
    fi
else
    echo "Warning: '$target' was saved, but 'bash -n' reported syntax errors above." >&2
    exit 1
fi
