# Clipboard Line Cleaner

A modular GNOME Shell extension (GNOME 49–51) that automatically cleans copied text and provides an opt-in top-bar control center where only enabled actions appear.

## Features (v15)
- **Core Text Cleaning:** Toggle **Remove empty lines** and **Convert to continuous text** (with hyphenation joining) directly from the top-bar menu.
- **Modular Opt-In UI:** Only configured features appear in the popup menu—unconfigured target documents, disabled utilities, and hidden web note services take zero menu space.
- **Clipboard Utility Row:** Enable compact buttons for **Email** (`mailto:`), **URLs** (extract and open up to 5 links), **Print** (open a print-ready preview), and **Search** (DuckDuckGo, Startpage, Google, Brave, Wikipedia, or custom URL).
- **Local Find & Replace:** Optional inline **Find** and **Replace** fields in the top-bar menu to modify clipboard contents in place.
- **Multi-Script & App Launchers:** Configure up to 3 custom Bash/Python scripts (piping cleaned text to `stdin` with argument support), 3 local desktop applications, and 3 social media quick-launch presets with automatic label truncation.
- **Auto-Save to `.txt` Documents:** Append or prepend cleaned clipboard entries to up to 3 `.txt` files with customizable separators or timestamps.
- **Flexible Triggers & Silent Mode:** Choose between **Click** or **Hover open / Mouse-out close**, bind a global keyboard shortcut (default `Super+Alt+V`), and enable **Silent mode** to suppress routine notifications.

## Installation
Install from [extensions.gnome.org](https://extensions.gnome.org/) or clone into `~/.local/share/gnome-shell/extensions/clipboard-line-cleaner@epiphanius.github.io/`, compile `schemas/`, and re-enable the extension.
