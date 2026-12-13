> **Release Channel Note:** Latest releases (starting with v17) are published directly on [GitHub Releases](https://github.com/Epiphanius/Clipboard-Line-Cleaner/releases).

# Clipboard Line Cleaner

A modular GNOME Shell extension (GNOME 49–51) that automatically cleans copied text and provides an opt-in top-bar control center where only enabled actions appear.

> **Note on Distribution:** Versions up to v15 were published on `extensions.gnome.org`. Starting with **v16**, further development is hosted **exclusively on GitHub** (developed with AI assistance for personal workflow automation and shared here for anyone who finds it useful). See the manual installation instructions below.

### Symmetric GPG Encryption (v17)

Encrypt and decrypt clipboard contents directly from the top-bar menu using symmetric **AES256** (`gpg --batch --yes --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 --armor` / `--decrypt`), delivering the passphrase over an unlinked kernel file descriptor (`FD 3`) without touching disk:

- **Auto-detecting action button:** Switches automatically between **Encrypt** and **Decrypt** when the clipboard holds an armored `-----BEGIN PGP MESSAGE-----` block.
- **Three passphrase handling modes** (configured under **Configure... -> Symmetric GPG Encryption**):
  - **Ask every time (inline entry):** Prompts for a passphrase in the menu and clears the field immediately after use.
  - **Cache in memory for GNOME session:** Keeps the passphrase in memory for the current GNOME session (`x` button clears it immediately; locking the screen clears it automatically).
  - **Store in GNOME Keyring:** Saves the passphrase securely via `libsecret` (`GNOME Keyring`) for one-click encryption and decryption.

## Features (v16)
- **Core Text Cleaning:** Toggle **Remove empty lines** and **Convert to continuous text** (with hyphenation joining) directly from the top-bar menu.
- **Modular Opt-In UI:** Only configured features appear in the popup menu—unconfigured target documents, disabled utilities, and hidden web note services take zero menu space.
- **Live Word & Character Counter:** Optional compact status line in the popup menu showing real-time word and character counts for the current clipboard text.
- **Clipboard Utility Row:** Enable compact buttons for **Email** (`/mailto:`), **URLs** (extract and open up to 5 links), **Print** (open a print-ready preview), and **Search** (DuckDuckGo, Startpage, Google, Brave, Wikipedia, or custom URL).
- **Local Find, Replace & Redact:** Optional inline **Find** and **Replace** fields with opt-in **Regex (`.*`)** pattern matching and **Redact (`██`)** block-character masking.
- **Multi-Script & App Launchers:** Configure up to 3 custom Bash/Python scripts (piping cleaned text to `stdin` with argument support), 3 local desktop applications, and 3 social media quick-launch presets with automatic label truncation.
- **Auto-Save to `.txt` Documents & Blockchain Log:** Append, prepend, or write tamper-evident **SHA-256 hash-chained (`[Blockchain]`)** entries to up to 3 `.txt` files with customizable separators or timestamps.
- **Flexible Triggers & Silent Mode:** Choose between **Click** or **Hover open / Mouse-out close**, bind a global keyboard shortcut (default `Super+Alt+V`), and enable **Silent mode** to suppress routine notifications.

## Installation & Updating (GitHub)
Install directly from GitHub into your local GNOME Shell extensions directory:

 ```bash
 git clone https://github.com/Epiphanius/Clipboard-Line-Cleaner.git \
    ~/.local/share/gnome-shell/extensions/clipboard-line-cleaner@epiphanius.github.io
 glib-compile-schemas ~/.local/share/gnome-shell/extensions/clipboard-line-cleaner@epiphanius.github.io/schemas/
 gnome-extensions enable clipboard-line-cleaner@epiphanius.github.io
 ```

To update later:

 ```bash
 cd ~/.local/share/gnome-shell/extensions/clipboard-line-cleaner@epiphanius.github.io
 git pull && glib-compile-schemas schemas/
 ```

*Note: Log out and back in (Wayland) or reload GNOME Shell (X11) after installing or updating.*

## Companion Script Example: CherryTree Note Clipper (`examples/clip-to-cherrytree.py`)

This repository includes an example Python script (`examples/clip-to-cherrytree.py`) that appends clipboard text directly into a closed [CherryTree](https://www.giuspen.net/cherrytree/) SQLite (`.ctb`) notebook via Clipboard Line Cleaner's **Custom Script Runners**.

### 1. Setup
1. Place the script in `~/bin/` and make it executable:
   ```bash
   mkdir -p ~/bin
   cp examples/clip-to-cherrytree.py ~/bin/
   chmod +x ~/bin/clip-to-cherrytree.py
   ```
2. Open `~/bin/clip-to-cherrytree.py` and **enter the path to your CherryTree `.ctb` file** in `DEFAULT_DB` before first use (or pass `-f /path/to/your/file.ctb` as an argument).

### 2. Integration in Clipboard Line Cleaner
1. Open **Clipboard Line Cleaner → Configure... → Integrations → Custom Script Runners**.
2. Select `~/bin/clip-to-cherrytree.py` in one of the 3 script slots.
3. Clipboard Line Cleaner optional arguments:
   - **No parameter:** Appends the clipboard clip to the **top-level node** of your CherryTree document.
   - **Node parameter** (e.g., `-n Notes` or `"Research Notes"`): Appends the clipboard clip directly into the **stated node**.

### 3. Usage
Ensure CherryTree is closed (the script checks for a running `cherrytree` process to prevent SQLIte database locks), copy text, open the top-bar menu, and click your CherryTre script button.

### Hash-Chain Log Verification

Verify the integrity of SHA-256 hash-chained log files (`separator-mode: hash-chain`) using the standalone script in `examples/verify-hash-chain.py`:

```bash
python3 examples/verify-hash-chain.py /path/to/log.txt
```

### Extract Links on Copy

Enable **Extract links on copy** in the top-bar menu to inspect `text/html` clipboard data from browsers, email clients, and rich-text editors and expand hyperlinked phrases (`<a href="...">`) into plain-text URLs.

Configure the output style under **Preferences > General Behavior > Extracted link format**:
- **Append URL (default):** `Label (https://example.com)`
- **Markdown:** `[Label](https://example.com)`
- **Replace:** `https://example.com`

## Cryptographic Notice & Dependencies

- **Scope:** Optional cryptographic features include symmetric AES256 clipboard encryption/decryption (for confidentiality) and SHA-256 hash-chaining (for tamper-evident log integrity).
- **System Dependencies:** Symmetric encryption relies on your system's local `gpg` binary (and optional `libsecret` / GNOME Keyring integration) rather than bundling proprietary cryptographic libraries.
- **Export & Local Compliance:** This project is publicly available open-source software. However, because it interfaces with symmetric encryption tools (`gpg`), users are solely responsible for ensuring that the download, import, and use of cryptographic software comply with the local laws and regulations of their jurisdiction.

## Support

If this extension saves you time, you can support ongoing maintenance on [GitHub Sponsors](https://github.com/sponsors/Epiphanius).
