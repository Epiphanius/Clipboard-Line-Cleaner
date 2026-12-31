# Clipboard Line Cleaner

A modular GNOME Shell extension for cleaning copied text automatically, extracting links, and providing an opt-in top-bar control center for saving, encrypting, sharing, and scripting clipboard contents.

## What's New in v20
- **Collapsible Documents submenu:** Configured documents (Doc 1–3) now sit inside a single **Documents** submenu (showing an active count like `Documents (1 auto)` when auto-save is enabled) to keep the panel menu compact.
- **Safer temp files:** Clipboard temp files created for *Print preview* and *Open in app* are now written with `0600` permissions (readable/writable only by your user).
- **Serialized document saves:** Added a per-file async write queue so auto-save polling and manual **Save** clicks cannot race or drop entries.
- **Predictable regex replace:** Simplified search/replace to a single pass that treats replacements as literal text by default (avoiding accidental `$&` / `$1` expansion).
- **Cleanup:** Cancelled pending menu timers on destroy, removed an unused label, and used explicit `connectObject` handlers.

## Installation & Updating (GitHub)

Install directly from GitHub into your local GNOME Shell extensions directory:

```bash
git clone https://github.com/Epiphanius/Clipboard-Line-Cleaner.git \
  ~/.local/share/gnome-shell/extensions/clipboard-line-cleaner@epiphanius.github.io
glib-compile-schemas ~/.local/share/gnome-shell/extensions/clipboard-line-cleaner@epiphanius.github.io/schemas/
gnome-extensions enable clipboard-line-cleaner@epiphanius.github.io
 ```
Log out and back in (Wayland) or reload GNOME Shell (X11: Alt+F2 → r), then enable it:

Bash
gnome-extensions enable clipboard-line-cleaner@epiphanius.github.io

To update later:
Bash

cd ~/.local/share/gnome-shell/extensions/clipboard-line-cleaner@epiphanius.github.io
git pull && glib-compile-schemas schemas/

*Note: Log out and back in (Wayland) or reload GNOME Shell (X11) after installing or updating.*

## Features & Panel Layout

Pinned at the top of the panel menu:
- **Remove empty lines**
- **Convert to continuous text**
- **Extract links on copy** (`Append URL`, `Markdown`, or `Replace`)

Optional integrations (displayed in the same order configured in **Preferences**):
- **Quick-action utilities** (`URLs`, `Print`, `Search`, `Email`)
- **Symmetric GPG encryption** (AES256 via local `gpg`)
- **Web Note** quick-open button
- **Social Media** quick-launch buttons (including per-slot custom URL templates labeled `cust-0` … `cust-2`; empty custom slots stay hidden)
- **Local Applications** (up to 4 apps in a row; pass via clipboard or temporary `.txt` file)
- **Inline Find & Replace** (with optional Regex and Redact actions)
- **Clipboard Status Line** (word & character count)
- **Custom Bash Scripts**

## Target Documents (`.txt`)

Configure up to 3 independent target documents under **Preferences > Target Documents**:
- **Save mode:** Choose between **Autosave** (panel toggle switch) or **Button save** (one-shot Save button in the panel).
- **Entry separator:** Choose per document (`Single newline`, `Blank line`, `Timestamp header`, `Hash-chain audit header`, or `Custom separator` supporting `\n` and `\t`).
- **Direction:** Append to end of file or prepend to top (disabled for hash-chain logs).

## Helper Example: `clip2sh.sh`

`clip2sh.sh` is an optional companion script for turning clipboard text starting with a `#!` shebang into a syntax-verified (`bash -n`) executable script.

- **Default output:** Saves to `~/bin/output.sh`.
- **Auto-incrementing:** If `output.sh` already exists and no output filename is passed, it automatically counts upward (`output_1.sh`, `output_2.sh`, …).
- **Custom output:** Append a filename (saved in `~/bin/`), a directory path (uses `output.sh` / `output_x.sh` in that directory), or a full file path when invoking the script in **Preferences > Custom Bash Scripts** (for example: `~/bin/clip2sh.sh /path/to/entry.sh`). To change the default directory permanently, edit `default_dir` inside the script itself.

## Notes & Maintenance

> **AI / EGO Notice:** Generated with AI for personal use.
> Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript and can maintain this code. An older version is already residing there.

## Cryptographic Notice & Dependencies

- **Scope:** Optional cryptographic features include symmetric AES256 clipboard encryption/decryption (for confidentiality) and SHA-256 hash-chaining (for tamper-evident log integrity).
- **System Dependencies:** Symmetric encryption relies on your system's local `gpg` binary (and optional `libsecret` / GNOME Keyring integration) rather than bundling proprietary cryptographic libraries.
- **Export & Local Compliance:** This project is publicly available open-source software. However, because it interfaces with symmetric encryption tools (`gpg`), users are solely responsible for ensuring that the download, import, and use of cryptographic software comply with the local laws and regulations of their jurisdiction.

## Support

If this extension saves you time, you can support ongoing maintenance on [GitHub Sponsors](https://github.com/sponsors/Epiphanius).
