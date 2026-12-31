// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript and can maintain this code. An older version is already residing there.

/* extension.js
 *
- This program is free software: you can redistribute it and/or modify
- it under the terms of the GNU General Public License as published by
- the Free Software Foundation, either version 2 of the License, or
- (at your option) any later version.
 *
- This program is distributed in the hope that it will be useful,
- but WITHOUT ANY WARRANTY; without even the implied warranty of
- MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
- GNU General Public License for more details.
 *
- You should have received a copy of the GNU General Public License
- along with this program.  If not, see <http://www.gnu.org/licenses/>.
 *
- SPDX-License-Identifier: GPL-2.0-or-later
 */
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import GObject from 'gi://GObject';
import Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';
import Secret from 'gi://Secret';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {Extension, gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';

const SEARCH_TEMPLATES = {
    duckduckgo: 'https://duckduckgo.com/?q={query}',
    startpage: 'https://www.startpage.com/sp/search?query={query}',
    google: 'https://www.google.com/search?q={query}',
    brave: 'https://search.brave.com/search?q={query}',
    wikipedia: 'https://en.wikipedia.org/w/index.php?search={query}',
};

const SOCIAL_CONFIGS = {
    mastodon: { label: 'Mastodon', iconName: 'mail-send-symbolic', maxChars: 500 },
    bluesky: { label: 'Bluesky', iconName: 'mail-send-symbolic', maxChars: 300 },
    x: { label: 'X', iconName: 'mail-send-symbolic', maxChars: 280 },
    linkedin: { label: 'LinkedIn', iconName: 'mail-send-symbolic', maxChars: 3000 },
    threads: { label: 'Threads', iconName: 'mail-send-symbolic', maxChars: 500 },
    custom: { label: 'Social', iconName: 'web-browser-symbolic', maxChars: 2000 },
};

const CLC_SECRET_SCHEMA = new Secret.Schema(
    'org.gnome.shell.extensions.clipboard-line-cleaner.passphrase',
    Secret.SchemaFlags.NONE,
    { slot: Secret.SchemaAttributeType.STRING }
);

const ClipboardLineCleaner = GObject.registerClass(
class ClipboardLineCleaner extends PanelMenu.Button {
    _init(extension) {
        this._extension = extension;
        super._init(0.0, _('Clipboard Line Cleaner'));

        this._saveQueues = new Map();
        this._encRefreshTimeoutId = null;

        const icon = new St.Icon({
            icon_name: 'edit-clear-symbolic',
            style_class: 'system-status-icon',
        });
        this.add_child(icon);
        this._settings = this._extension.getSettings();

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        this._removeEmptyLinesItem = new PopupMenu.PopupSwitchMenuItem(_('Remove empty lines'), false);
        this.menu.addMenuItem(this._removeEmptyLinesItem);

        this._removeNewlinesItem = new PopupMenu.PopupSwitchMenuItem(_('Convert to continuous text'), false);
        this.menu.addMenuItem(this._removeNewlinesItem);

        this._extractLinksItem = new PopupMenu.PopupSwitchMenuItem(_('Extract links on copy'), false);
        this.menu.addMenuItem(this._extractLinksItem);

        this._removeEmptyLines = this._settings.get_boolean('remove-empty-lines');
        this._removeNewlines = this._settings.get_boolean('remove-newlines');
        this._extractLinks = this._settings.get_boolean('extract-links-on-copy');

        this._removeEmptyLinesItem.setToggleState(this._removeEmptyLines);
        this._removeNewlinesItem.setToggleState(this._removeNewlines);
        this._extractLinksItem.setToggleState(this._extractLinks);

        this._removeEmptyLinesItem.connectObject('toggled', (item) => {
            this._removeEmptyLines = item.state;
            this._settings.set_boolean('remove-empty-lines', this._removeEmptyLines);
        }, this);

        this._removeNewlinesItem.connectObject('toggled', (item) => {
            this._removeNewlines = item.state;
            this._settings.set_boolean('remove-newlines', this._removeNewlines);
        }, this);

        this._extractLinksItem.connectObject('toggled', (item) => {
            this._extractLinks = item.state;
            this._settings.set_boolean('extract-links-on-copy', this._extractLinks);
        }, this);

        this._encRowItem = this._createEncryptionRow();
        this.menu.addMenuItem(this._encRowItem);
        this._updateEncryptionRowState();
        if (Main.screenShield)
            Main.screenShield.connectObject('locked-changed', (_shield, locked) => {
                if (locked && this._sessionPassphrase) {
                    this._sessionPassphrase = null;
                    this._updateEncryptionRowState();
                }
            }, this);
        this._settings.connectObject(
            'changed::encryption-enabled', () => this._updateEncryptionRowState(),
            'changed::encryption-passphrase-mode', () => {
                this._sessionPassphrase = null;
                this._updateEncryptionRowState();
            },
            'changed::remove-empty-lines', () => {
                this._removeEmptyLines = this._settings.get_boolean('remove-empty-lines');
                this._removeEmptyLinesItem.setToggleState(this._removeEmptyLines);
            },
            'changed::remove-newlines', () => {
                this._removeNewlines = this._settings.get_boolean('remove-newlines');
                this._removeNewlinesItem.setToggleState(this._removeNewlines);
            },
            'changed::extract-links-on-copy', () => {
                this._extractLinks = this._settings.get_boolean('extract-links-on-copy');
                this._extractLinksItem.setToggleState(this._extractLinks);
            },
            this
        );

        this._docsSepTop = new PopupMenu.PopupSeparatorMenuItem();
        this.menu.addMenuItem(this._docsSepTop);

        this._docsSubMenu = new PopupMenu.PopupSubMenuMenuItem(_('Documents'));
        this.menu.addMenuItem(this._docsSubMenu);

        this._docItems = [];
        this._docButtonItems = [];
        for (let i = 1; i <= 3; i++) {
            const prefix = `doc${i}`;
            const docSwitch = new PopupMenu.PopupSwitchMenuItem(
                this._getDocMenuLabel(i),
                this._settings.get_boolean(`${prefix}-enabled`)
            );
            const docSaveBtn = new PopupMenu.PopupMenuItem(
                _(`Save: ${this._getDocMenuLabel(i)}`)
            );
            docSaveBtn.connectObject('activate', async () => {
                const path = this._settings.get_string(`${prefix}-path`).trim();
                if (!path) {
                    Main.notify(_('Clipboard Line Cleaner'), _(`Set a .txt file path for Document ${i} first.`));
                    this._extension.openPreferences();
                    return;
                }
                this._withPreparedClipboardText(true, async (clipText) => {
                    try {
                        const decoder = new TextDecoder('utf-8');
                        const encoder = new TextEncoder();
                        const savedName = await this._writeToSingleDocument(i, clipText, decoder, encoder, true);
                        if (savedName && !this._settings.get_boolean('silent-mode'))
                            Main.notify(_('Clipboard Line Cleaner'), _(`Saved to ${savedName}`));
                    } catch (e) {
                        Main.notify(_('Clipboard Line Cleaner'), _(`Save failed: ${e.message}`));
                    }
                });
            }, this);
            const syncDocSaveMode = () => {
                const isBtn = this._settings.get_string(`${prefix}-save-mode`) === 'button';
                const hasPath = Boolean(this._settings.get_string(`${prefix}-path`).trim());
                docSwitch.visible = hasPath && !isBtn;
                docSaveBtn.visible = hasPath && isBtn;
                docSwitch.label.set_text(this._getDocMenuLabel(i));
                docSaveBtn.label.set_text(_(`Save: ${this._getDocMenuLabel(i)}`));
            };
            this._docButtonItems.push({ btn: docSaveBtn, sync: syncDocSaveMode });

            docSwitch.connectObject('toggled', (item) => {
                const path = this._settings.get_string(`${prefix}-path`).trim();
                if (item.state && !path) {
                    item.setToggleState(false);
                    Main.notify(_('Clipboard Line Cleaner'), _(`Set a .txt file path for Document ${i} first.`));
                    this._extension.openPreferences();
                    return;
                }
                this._settings.set_boolean(`${prefix}-enabled`, item.state);
            }, this);

            this._settings.connectObject(
                `changed::${prefix}-enabled`, () => {
                    docSwitch.setToggleState(this._settings.get_boolean(`${prefix}-enabled`));
                    this._updateDocumentsVisibility();
                },
                `changed::${prefix}-path`, () => {
                    syncDocSaveMode();
                    this._updateDocumentsVisibility();
                },
                `changed::${prefix}-save-mode`, () => {
                    if (this._settings.get_string(`${prefix}-save-mode`) === 'button' && this._settings.get_boolean(`${prefix}-enabled`)) {
                        this._settings.set_boolean(`${prefix}-enabled`, false);
                    }
                    syncDocSaveMode();
                    this._updateDocumentsVisibility();
                },
                `changed::${prefix}-prepend`, () => {
                    docSwitch.label.set_text(this._getDocMenuLabel(i));
                },
                this
            );

            this._docsSubMenu.menu.addMenuItem(docSwitch);
            this._docsSubMenu.menu.addMenuItem(docSaveBtn);
            syncDocSaveMode();
            this._docItems.push(docSwitch);
        }

        this._docsSepBottom = new PopupMenu.PopupSeparatorMenuItem();
        this.menu.addMenuItem(this._docsSepBottom);

        this._socialRowItem = this._createCompactRowItem();
        this.menu.addMenuItem(this._socialRowItem);
        this._rebuildSocialRow();

        this._appsRowItem = this._createCompactRowItem();
        this.menu.addMenuItem(this._appsRowItem);
        this._rebuildAppsRow();

        this._scriptsRowItem = this._createCompactRowItem();
        this.menu.addMenuItem(this._scriptsRowItem);
        this._rebuildScriptsRow();

        this._quickActionSep = new PopupMenu.PopupSeparatorMenuItem();
        this.menu.addMenuItem(this._quickActionSep);
        this._updateQuickActionSeparator();

        this._settings.connectObject(
            'changed::social-slot-1', () => { this._rebuildSocialRow(); this._updateQuickActionSeparator(); },
            'changed::social-slot-2', () => { this._rebuildSocialRow(); this._updateQuickActionSeparator(); },
            'changed::social-slot-3', () => { this._rebuildSocialRow(); this._updateQuickActionSeparator(); },
            'changed::social-custom-url-1', () => { this._rebuildSocialRow(); this._updateQuickActionSeparator(); },
            'changed::social-custom-url-2', () => { this._rebuildSocialRow(); this._updateQuickActionSeparator(); },
            'changed::social-custom-url-3', () => { this._rebuildSocialRow(); this._updateQuickActionSeparator(); },
            'changed::app-slot-1', () => { this._rebuildAppsRow(); this._updateQuickActionSeparator(); },
            'changed::app-slot-2', () => { this._rebuildAppsRow(); this._updateQuickActionSeparator(); },
            'changed::app-slot-3', () => { this._rebuildAppsRow(); this._updateQuickActionSeparator(); },
            'changed::app-slot-4', () => { this._rebuildAppsRow(); this._updateQuickActionSeparator(); },
            'changed::custom-script-path', () => { this._rebuildScriptsRow(); this._updateQuickActionSeparator(); },
            'changed::custom-script-2-path', () => { this._rebuildScriptsRow(); this._updateQuickActionSeparator(); },
            'changed::custom-script-3-path', () => { this._rebuildScriptsRow(); this._updateQuickActionSeparator(); },
            this
        );

        this._cleanNowItem = new PopupMenu.PopupMenuItem(_('Clean & save clipboard now'));
        this._cleanNowItem.connectObject('activate', () => { this._cleanClipboardNow(); }, this);
        this.menu.addMenuItem(this._cleanNowItem);

        this._utilityRowItem = this._createCompactRowItem();
        this.menu.addMenuItem(this._utilityRowItem);
        this._rebuildUtilityRow();

        this._srRowItem = this._createSearchReplaceRow();
        this.menu.addMenuItem(this._srRowItem);
        this._updateSearchReplaceVisibility();

        this._settings.connectObject(
            'changed::mailto-enabled', () => { this._rebuildUtilityRow(); },
            'changed::urls-enabled', () => { this._rebuildUtilityRow(); },
            'changed::print-enabled', () => { this._rebuildUtilityRow(); },
            'changed::search-enabled', () => { this._rebuildUtilityRow(); },
            'changed::search-replace-enabled', () => { this._updateSearchReplaceVisibility(); },
            this
        );

        this._webNoteItem = new PopupMenu.PopupMenuItem(_('Send clipboard to web note'));
        this._webNoteItem.connectObject('activate', () => { this._sendClipboardToWebNote(); }, this);
        this.menu.addMenuItem(this._webNoteItem);
        this._updateWebNoteVisibility();
        this._updateDocumentsVisibility();
        this._settings.connectObject('changed::webnote-provider', () => {
            this._updateWebNoteVisibility();
        }, this);

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        this._statsMenuItem = new PopupMenu.PopupBaseMenuItem({
            reactive: false,
            can_focus: false,
            style_class: 'clc-stats-row',
        });
        const statsBox = new St.BoxLayout({
            x_expand: true,
            style_class: 'clc-stats-box',
        });
        this._wordCountLabel = new St.Label({
            text: '',
            x_expand: true,
            x_align: Clutter.ActorAlign.START,
            y_align: Clutter.ActorAlign.CENTER,
            style_class: 'clc-stats-label',
        });
        statsBox.add_child(this._wordCountLabel);
        this._statsMenuItem.add_child(statsBox);
        this.menu.addMenuItem(this._statsMenuItem);
        this._updateStatsVisibility();

        this._settings.connectObject(
            'changed::doc1-separator-mode', () => { this._refreshDocLabels?.(); },
            'changed::doc2-separator-mode', () => { this._refreshDocLabels?.(); },
            'changed::doc3-separator-mode', () => { this._refreshDocLabels?.(); },
            'changed::separator-mode', () => {
                if (this._docItems) {
                    for (let i = 0; i < this._docItems.length; i++)
                        this._docItems[i].label.set_text(this._getDocMenuLabel(i + 1));
                }
            },
            'changed::word-count-enabled', () => {
                this._updateStatsVisibility();
                if (this.menu.isOpen)
                    this._refreshWordCount();
            },
            this
        );

        this._prefsItem = new PopupMenu.PopupMenuItem(_('Configure...'));
        this._prefsItem.connectObject('activate', () => { this._extension.openPreferences(); }, this);
        this.menu.addMenuItem(this._prefsItem);

        this._hoverOpenTimeoutId = null;
        this._hoverCloseTimeoutId = null;
        this._openedByHover = false;
        this._setupMenuTriggerBehavior();

        this._sessionPassphrase = null;
        this._clipboard = St.Clipboard.get_default();
        this._clipboardTimeoutId = null;
        this._lastClipboardText = '';
        this._startMonitoring();
    }

    _writePrivateTempFile(template, content) {
        const [fd, tmpPath] = GLib.file_open_tmp(template);
        GLib.close(fd);
        GLib.file_set_contents_full(
            tmpPath,
            content,
            GLib.FileSetContentsFlags.NONE,
            0o600
        );
        return tmpPath;
    }

    _enqueueFileWrite(filePath, taskFn) {
        const prev = this._saveQueues.get(filePath) ?? Promise.resolve();
        const next = prev
            .catch(() => {})
            .then(() => taskFn())
            .finally(() => {
                if (this._saveQueues.get(filePath) === next)
                    this._saveQueues.delete(filePath);
            });
        this._saveQueues.set(filePath, next);
        return next;
    }

    _cancelEncRefreshTimer() {
        if (this._encRefreshTimeoutId) {
            GLib.source_remove(this._encRefreshTimeoutId);
            this._encRefreshTimeoutId = null;
        }
    }

    _setupMenuTriggerBehavior() {
        this._lastHoverCloseTime = 0;
        this.connectObject(
            'enter-event', () => {
                if (this._settings.get_string('menu-trigger-mode') !== 'hover')
                    return Clutter.EVENT_PROPAGATE;
                if (GLib.get_monotonic_time() - this._lastHoverCloseTime < 400000)
                    return Clutter.EVENT_PROPAGATE;
                if (!this.menu.isOpen && !this._hoverOpenTimeoutId) {
                    this._hoverOpenTimeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 150, () => {
                        this._hoverOpenTimeoutId = null;
                        if (this._settings && this.menu &&
                            this._settings.get_string('menu-trigger-mode') === 'hover' &&
                            this.hover && !this.menu.isOpen && !this._inMenuOpen) {
                            this._inMenuOpen = true;
                            this._openedByHover = true;
                            try {
                                this.menu.open(false);
                            } finally {
                                this._inMenuOpen = false;
                            }
                        }
                        return GLib.SOURCE_REMOVE;
                    });
                }
                return Clutter.EVENT_PROPAGATE;
            },
            'leave-event', () => {
                this._cancelHoverOpenTimer();
                return Clutter.EVENT_PROPAGATE;
            },
            this
        );

        this.menu.connectObject('open-state-changed', (_menu, isOpen) => {
            if (isOpen) {
                this._updateEncryptionRowState();
                this._refreshWordCount();
                this._cancelEncRefreshTimer();
                this._encRefreshTimeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 50, () => {
                    this._encRefreshTimeoutId = null;
                    if (this.menu && this.menu.isOpen)
                        this._updateEncryptionRowState();
                    return GLib.SOURCE_REMOVE;
                });
            } else {
                this._openedByHover = false;
                this._cancelHoverOpenTimer();
                this._cancelEncRefreshTimer();
                this._lastHoverCloseTime = GLib.get_monotonic_time();
            }
        }, this);
    }

    vfunc_event(event) {
        if (this._inVfuncEvent)
            return Clutter.EVENT_PROPAGATE;
        if (this._settings && this.menu &&
            this._settings.get_string('menu-trigger-mode') === 'hover') {
            const type = event.type();
            if ((type === Clutter.EventType.BUTTON_PRESS || type === Clutter.EventType.TOUCH_BEGIN) &&
                this.menu.isOpen && this._openedByHover) {
                this._openedByHover = false;
                return Clutter.EVENT_STOP;
            }
        }
        this._inVfuncEvent = true;
        try {
            return Clutter.EVENT_PROPAGATE;
        } finally {
            this._inVfuncEvent = false;
        }
    }

    _cancelHoverOpenTimer() {
        if (this._hoverOpenTimeoutId) {
            GLib.source_remove(this._hoverOpenTimeoutId);
            this._hoverOpenTimeoutId = null;
        }
    }

    _cancelHoverCloseTimer() {
        if (this._hoverCloseTimeoutId) {
            GLib.source_remove(this._hoverCloseTimeoutId);
            this._hoverCloseTimeoutId = null;
        }
    }

    _createSearchReplaceRow() {
        const item = new PopupMenu.PopupBaseMenuItem({
            reactive: false,
            can_focus: false,
            style_class: 'clc-compact-row',
        });
        const box = new St.BoxLayout({ x_expand: true, style_class: 'clc-button-row' });

        this._findEntry = new St.Entry({
            hint_text: _('Find...'),
            text: this._settings.get_string('search-replace-find'),
            can_focus: true,
            x_expand: true,
            style_class: 'clc-sr-entry',
        });
        this._replaceEntry = new St.Entry({
            hint_text: _('Replace...'),
            text: this._settings.get_string('search-replace-with'),
            can_focus: true,
            x_expand: true,
            style_class: 'clc-sr-entry',
        });

        this._findEntry.clutter_text.connectObject('text-changed', () => {
            this._settings.set_string('search-replace-find', this._findEntry.get_text());
        }, this);
        this._replaceEntry.clutter_text.connectObject('text-changed', () => {
            this._settings.set_string('search-replace-with', this._replaceEntry.get_text());
        }, this);
        this._replaceEntry.clutter_text.connectObject('activate', () => {
            this._applySearchReplace();
        }, this);

        const applyBtn = new St.Button({
            style_class: 'button clc-mini-btn',
            can_focus: true,
        });
        const inner = new St.BoxLayout({
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
        });
        inner.add_child(new St.Icon({
            icon_name: 'edit-find-replace-symbolic',
            icon_size: 15,
            style_class: 'clc-btn-icon',
        }));
        inner.add_child(new St.Label({
            text: _('Replace'),
            y_align: Clutter.ActorAlign.CENTER,
        }));
        applyBtn.set_child(inner);
        applyBtn.connectObject('clicked', () => this._applySearchReplace(), this);

        this._regexToggleBtn = new St.Button({
            style_class: 'button clc-mini-btn clc-toggle-btn',
            can_focus: true,
            label: '.*',
        });
        this._regexToggleBtn.connectObject('clicked', () => {
            const next = !this._settings.get_boolean('search-replace-regex-active');
            this._settings.set_boolean('search-replace-regex-active', next);
            this._syncRegexButtonStyle();
        }, this);

        this._redactBtn = new St.Button({
            style_class: 'button clc-mini-btn',
            can_focus: true,
            label: '██',
        });
        this._redactBtn.connectObject('clicked', () => this._applySearchReplace(true), this);

        box.add_child(this._findEntry);
        box.add_child(this._regexToggleBtn);
        box.add_child(this._replaceEntry);
        box.add_child(applyBtn);
        box.add_child(this._redactBtn);
        item.add_child(box);

        this._syncRegexButtonStyle();
        this._settings.connectObject(
            'changed::search-replace-regex-enabled', () => this._updateSearchReplaceVisibility(),
            'changed::search-replace-regex-active', () => this._syncRegexButtonStyle(),
            'changed::search-replace-redact-enabled', () => this._updateSearchReplaceVisibility(),
            this
        );
        return item;
    }

    _syncRegexButtonStyle() {
        if (!this._regexToggleBtn)
            return;
        const active = this._settings.get_boolean('search-replace-regex-active');
        if (active)
            this._regexToggleBtn.add_style_class_name('clc-toggle-active');
        else
            this._regexToggleBtn.remove_style_class_name('clc-toggle-active');
        this._findEntry.set_hint_text(active ? _('Regex...') : _('Find...'));
    }

    _updateSearchReplaceVisibility() {
        this._srRowItem.visible = this._settings.get_boolean('search-replace-enabled');
        if (this._regexToggleBtn)
            this._regexToggleBtn.visible = this._settings.get_boolean('search-replace-regex-enabled');
        if (this._redactBtn)
            this._redactBtn.visible = this._settings.get_boolean('search-replace-redact-enabled');
    }

    _unescapeReplacement(str) {
        return str
            .replace(/\\n/g, '\n')
            .replace(/\\t/g, '\t')
            .replace(/\\r/g, '\r');
    }

    _applySearchReplace(redactMode = false) {
        const findStr = this._findEntry.get_text();
        if (!findStr) {
            Main.notify(_('Clipboard Line Cleaner'), _('Enter text to find first'));
            return;
        }
        const useRegex = this._settings.get_boolean('search-replace-regex-enabled') &&
            this._settings.get_boolean('search-replace-regex-active');

        let regex = null;
        if (useRegex) {
            try {
                regex = new RegExp(findStr, 'g');
            } catch (e) {
                Main.notify(_('Clipboard Line Cleaner'), _(`Invalid regex: ${e.message}`));
                return;
            }
        }

        const replaceStr = useRegex
            ? this._unescapeReplacement(this._replaceEntry.get_text())
            : this._replaceEntry.get_text();

        this._clipboard.get_text(St.ClipboardType.CLIPBOARD, (_cb, text) => {
            if (!text) {
                Main.notify(_('Clipboard Line Cleaner'), _('Clipboard is empty'));
                return;
            }

            let count = 0;
            let updated = text;

            if (useRegex) {
                updated = text.replace(regex, (match) => {
                    count++;
                    return redactMode ? '█'.repeat(match.length) : replaceStr;
                });
            } else {
                const parts = text.split(findStr);
                count = parts.length - 1;
                if (count > 0) {
                    const replacement = redactMode ? '█'.repeat(findStr.length) : replaceStr;
                    updated = parts.join(replacement);
                }
            }

            if (count === 0) {
                this._notifyInfo(_(`No occurrences of "${findStr}" found`));
                return;
            }
            this._clipboard.set_text(St.ClipboardType.CLIPBOARD, updated);
            this._lastClipboardText = updated;
            this.menu.close();
            const verb = redactMode ? 'Redacted' : 'Replaced';
            this._notifyInfo(_(`${verb} ${count} occurrence(s)`));
        });
    }

    _createCompactRowItem() {
        const item = new PopupMenu.PopupBaseMenuItem({
            reactive: false,
            can_focus: false,
            style_class: 'clc-compact-row',
        });
        const box = new St.BoxLayout({ x_expand: true, style_class: 'clc-button-row' });
        item._box = box;
        item.add_child(box);
        return item;
    }

    _truncateButtonLabel(text, slotCount) {
        const limits = { 1: 28, 2: 16, 3: 11, 4: 8 };
        const maxLen = limits[slotCount] ?? 8;
        if (!text || text.length <= maxLen)
            return text;
        return `${text.slice(0, Math.max(1, maxLen - 1))}…`;
    }

    _populateCompactRow(rowItem, slots) {
        rowItem._box.destroy_all_children();
        const count = slots.length;
        for (const slot of slots) {
            const btn = new St.Button({
                style_class: 'button clc-mini-btn',
                can_focus: true,
                x_expand: true,
            });
            const inner = new St.BoxLayout({
                x_align: Clutter.ActorAlign.CENTER,
                y_align: Clutter.ActorAlign.CENTER,
            });
            if (slot.gicon || slot.iconName) {
                inner.add_child(new St.Icon({
                    gicon: slot.gicon ?? null,
                    icon_name: slot.iconName ?? null,
                    icon_size: 15,
                    style_class: 'clc-btn-icon',
                }));
            }
            const label = new St.Label({
                text: this._truncateButtonLabel(slot.label, count),
                y_align: Clutter.ActorAlign.CENTER,
            });
            label.clutter_text.set_ellipsize(Pango.EllipsizeMode.END);
            inner.add_child(label);
            btn.set_child(inner);
            btn.connect('clicked', () => {
                this.menu.close();
                slot.onClick();
            });
            rowItem._box.add_child(btn);
        }
        rowItem.visible = slots.length > 0;
    }

    _rebuildSocialRow() {
        const slots = [];
        for (let i = 1; i <= 3; i++) {
            const id = this._settings.get_string(`social-slot-${i}`).trim();
            const cfg = SOCIAL_CONFIGS[id];
            if (cfg) {
                if (id === 'custom' && !this._settings.get_string(`social-custom-url-${i}`).trim())
                    continue;
                const btnLabel = id === 'custom' ? `cust-${i - 1}` : cfg.label;
                slots.push({ label: btnLabel, iconName: cfg.iconName, onClick: () => this._postToSocial(id, i) });
            }
        }
        this._populateCompactRow(this._socialRowItem, slots);
    }

    _rebuildUtilityRow() {
        const slots = [];
        if (this._settings.get_boolean('mailto-enabled'))
            slots.push({ label: _('Email'), iconName: 'mail-unread-symbolic', onClick: () => this._composeEmailFromClipboard() });
        if (this._settings.get_boolean('urls-enabled'))
            slots.push({ label: _('URLs'), iconName: 'web-browser-symbolic', onClick: () => this._openUrlsFromClipboard() });
        if (this._settings.get_boolean('print-enabled'))
            slots.push({ label: _('Print'), iconName: 'printer-symbolic', onClick: () => this._printClipboardPreview() });
        if (this._settings.get_boolean('search-enabled'))
            slots.push({ label: _('Search'), iconName: 'system-search-symbolic', onClick: () => this._searchClipboardInBrowser() });
        this._populateCompactRow(this._utilityRowItem, slots);
    }

    _rebuildAppsRow() {
        const slots = [];
        for (let i = 1; i <= 4; i++) {
            const desktopId = this._settings.get_string(`app-slot-${i}`).trim();
            if (!desktopId)
                continue;
            const appInfo = (GioUnix.DesktopAppInfo ?? Gio.DesktopAppInfo).new(desktopId);
            const displayName = appInfo ? appInfo.get_display_name() : desktopId.replace(/\.desktop$/i, '');
            slots.push({
                label: displayName,
                gicon: appInfo ? appInfo.get_icon() : null,
                iconName: appInfo ? null : 'application-x-executable-symbolic',
                onClick: () => this._launchLocalApp(desktopId),
            });
        }
        this._populateCompactRow(this._appsRowItem, slots);
    }

    _parseCustomScriptCommand(key = 'custom-script-path') {
        const rawCmd = this._settings.get_string(key).trim();
        if (!rawCmd)
            return null;
        try {
            const [ok, argv] = GLib.shell_parse_argv(rawCmd);
            if (!ok || !argv || argv.length === 0)
                return null;
            if (argv[0].startsWith('~/'))
                argv[0] = GLib.build_filenamev([GLib.get_home_dir(), argv[0].slice(2)]);
            return argv;
        } catch (e) {
            return null;
        }
    }

    _rebuildScriptsRow() {
        const keys = ['custom-script-path', 'custom-script-2-path', 'custom-script-3-path'];
        const slots = [];
        for (const key of keys) {
            const rawCmd = this._settings.get_string(key).trim();
            if (!rawCmd)
                continue;
            const argv = this._parseCustomScriptCommand(key);
            if (!argv) {
                slots.push({
                    label: _('(invalid)'),
                    iconName: 'dialog-warning-symbolic',
                    onClick: () => this._runCustomScript(key),
                });
            } else {
                slots.push({
                    label: GLib.path_get_basename(argv[0]),
                    iconName: 'utilities-terminal-symbolic',
                    onClick: () => this._runCustomScript(key),
                });
            }
        }
        this._populateCompactRow(this._scriptsRowItem, slots);
    }

    _notifyInfo(message) {
        if (!this._settings.get_boolean('silent-mode'))
            Main.notify(_('Clipboard Line Cleaner'), message);
    }

    _updateDocumentsVisibility() {
        this._refreshDocLabels?.();
        let anyConfigured = false;
        let autoEnabledCount = 0;
        for (let i = 1; i <= 3; i++) {
            const hasPath = this._settings.get_string(`doc${i}-path`).trim().length > 0;
            const isBtn = this._settings.get_string(`doc${i}-save-mode`) === 'button';
            if (hasPath) {
                anyConfigured = true;
                if (!isBtn && this._settings.get_boolean(`doc${i}-enabled`))
                    autoEnabledCount++;
            }
        }
        if (this._docsSubMenu) {
            this._docsSubMenu.visible = anyConfigured;
            const label = autoEnabledCount > 0
                ? _(`Documents (${autoEnabledCount} auto)`)
                : _('Documents');
            this._docsSubMenu.label.set_text(label);
        }
        this._docsSepTop.visible = anyConfigured;
        this._docsSepBottom.visible = anyConfigured;
        if (this._cleanNowItem)
            this._cleanNowItem.visible = anyConfigured;
    }

    _updateWebNoteVisibility() {
        const provider = this._settings.get_string('webnote-provider').trim();
        this._webNoteItem.visible = provider !== 'none' && provider !== '';
    }

    _updateQuickActionSeparator() {
        this._quickActionSep.visible =
            this._socialRowItem.visible || this._appsRowItem.visible || this._scriptsRowItem.visible;
    }

    _postToSocial(platformId, slotIndex = 1) {
        const cfg = SOCIAL_CONFIGS[platformId];
        if (!cfg)
            return;
        this._withPreparedClipboardText(this._settings.get_boolean('social-clean-first'), (postText) => {
            const encoded = encodeURIComponent(postText);
            let targetUrl = '';
            if (platformId === 'mastodon') {
                const instance = this._settings.get_string('social-mastodon-instance').trim().replace(/\/+$/, '');
                if (!/^https?:\/\//i.test(instance)) {
                    Main.notify(_('Clipboard Line Cleaner'), _('Please set a valid Mastodon instance URL in Preferences'));
                    return;
                }
                targetUrl = `${instance}/share?text=${encoded}`;
            } else if (platformId === 'bluesky') {
                targetUrl = `https://bsky.app/intent/compose?text=${encoded}`;
            } else if (platformId === 'x') {
                targetUrl = `https://x.com/intent/tweet?text=${encoded}`;
            } else if (platformId === 'linkedin') {
                targetUrl = `https://www.linkedin.com/feed/?shareActive=true&text=${encoded}`;
            } else if (platformId === 'threads') {
                targetUrl = `https://www.threads.net/intent/post?text=${encoded}`;
            } else if (platformId === 'custom') {
                const template = this._settings.get_string(`social-custom-url-${slotIndex}`).trim();
                if (!/^https?:\/\//i.test(template)) {
                    Main.notify(_('Clipboard Line Cleaner'), _('Please set a valid custom social URL in Preferences'));
                    return;
                }
                targetUrl = template.includes('{text}') ? template.replace(/\{text\}/g, encoded) : template;
            }
            try {
                Gio.AppInfo.launch_default_for_uri(targetUrl, null);
                const msg = postText.length > cfg.maxChars
                    ? _(`Opened ${cfg.label} (note: text is ${postText.length}/${cfg.maxChars} chars)`)
                    : _(`Opened ${cfg.label} composer`);
                this._notifyInfo(msg);
            } catch (e) {
                console.error(`[ClipboardLineCleaner] Failed to open social URL: ${e.message}`);
                Main.notify(_('Clipboard Line Cleaner'), _(`Could not open browser: ${e.message}`));
            }
        });
    }

    _launchLocalApp(desktopId) {
        const appInfo = (GioUnix.DesktopAppInfo ?? Gio.DesktopAppInfo).new(desktopId);
        if (!appInfo) {
            Main.notify(_('Clipboard Line Cleaner'), _(`Application not found: ${desktopId}`));
            return;
        }
        const passAsFile = this._settings.get_boolean('app-pass-file');
        this._withPreparedClipboardText(this._settings.get_boolean('app-clean-first'), (preparedText) => {
            try {
                if (passAsFile) {
                    const tmpPath = this._writePrivateTempFile('clc-clip-XXXXXX.txt', preparedText);
                    appInfo.launch([Gio.File.new_for_path(tmpPath)], null);
                    this._notifyInfo(_(`Opened text file in ${appInfo.get_display_name()}`));
                } else {
                    appInfo.launch([], null);
                    this._notifyInfo(_(`Opened ${appInfo.get_display_name()} — press Ctrl+V to paste`));
                }
            } catch (e) {
                console.error(`[ClipboardLineCleaner] Failed to launch app: ${e.message}`);
                Main.notify(_('Clipboard Line Cleaner'), _(`Could not launch ${appInfo.get_display_name()}: ${e.message}`));
            }
        });
    }

    _runCustomScript(key = 'custom-script-path') {
        const rawCmd = this._settings.get_string(key).trim();
        if (!rawCmd) {
            Main.notify(_('Clipboard Line Cleaner'), _('No custom script configured in Preferences'));
            return;
        }
        const argv = this._parseCustomScriptCommand(key);
        if (!argv) {
            Main.notify(_('Clipboard Line Cleaner'), _('Invalid script command syntax in Preferences'));
            return;
        }
        const binPath = argv[0];
        if (!GLib.file_test(binPath, GLib.FileTest.IS_REGULAR) ||
            !GLib.file_test(binPath, GLib.FileTest.IS_EXECUTABLE)) {
            Main.notify(_('Clipboard Line Cleaner'), _(`Script not found or not executable: ${binPath}`));
            return;
        }
        this._withPreparedClipboardText(this._settings.get_boolean('custom-script-clean-first'), (preparedText) => {
            try {
                const proc = Gio.Subprocess.new(
                    argv,
                    Gio.SubprocessFlags.STDIN_PIPE | Gio.SubprocessFlags.STDERR_PIPE
                );
                proc.communicate_utf8_async(preparedText, null, (subproc, res) => {
                    try {
                        const [, , stderr] = subproc.communicate_utf8_finish(res);
                        const scriptName = GLib.path_get_basename(binPath);
                        if (subproc.get_successful()) {
                            this._notifyInfo(_(`Sent clipboard to ${scriptName}`));
                        } else {
                            const firstErr = (stderr || '').trim().split('\n')[0] || `exit code ${subproc.get_exit_status()}`;
                            Main.notify(_('Clipboard Line Cleaner'), _(`${scriptName} failed: ${firstErr}`));
                        }
                    } catch (err) {
                        console.error(`[ClipboardLineCleaner] Script communicate error: ${err.message}`);
                    }
                });
            } catch (e) {
                console.error(`[ClipboardLineCleaner] Script spawn failed: ${e.message}`);
                Main.notify(_('Clipboard Line Cleaner'), _(`Could not run script: ${e.message}`));
            }
        });
    }

    _getDocMenuLabel(index) {
        const prefix = `doc${index}`;
        const path = this._settings.get_string(`${prefix}-path`).trim();
        const isHashChain = this._settings.get_string(`${prefix}-separator-mode`) === 'hash-chain';
        const modeTag = isHashChain
            ? _('Blockchain')
            : (this._settings.get_boolean(`${prefix}-prepend`) ? _('Prepend') : _('Append'));
        if (!path)
            return _(`Doc ${index}: (Not set)`);
        return _(`Doc ${index}: ${GLib.path_get_basename(path)} [${modeTag}]`);
    }

    _refreshDocLabels() {
        for (const entry of (this._docButtonItems || []))
            entry.sync();
    }

    _hasAnyDocumentEnabled() {
        for (let i = 1; i <= 3; i++) {
            if (this._settings.get_boolean(`doc${i}-enabled`) && this._settings.get_string(`doc${i}-save-mode`) === 'auto')
                return true;
        }
        return false;
    }

    _startMonitoring() {
        this._clipboardTimeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => {
            if (this._removeEmptyLines || this._removeNewlines || this._extractLinks || this._hasAnyDocumentEnabled())
                this._checkClipboard();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _decodeHtmlEntities(str) {
        return str
            .replace(/&nbsp;/gi, ' ')
            .replace(/&amp;/gi, '&')
            .replace(/&lt;/gi, '<')
            .replace(/&gt;/gi, '>')
            .replace(/&quot;/gi, '"')
            .replace(/&#39;|&apos;/gi, "'")
            .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(parseInt(dec, 10)))
            .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)));
    }

    _extractLinksFromHtml(plainText, html) {
        if (!html || !plainText)
            return plainText;
        const format = this._settings.get_string('extract-links-format');
        const anchorRe = /<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a>/gi;
        const replacements = [];
        let match;
        while ((match = anchorRe.exec(html)) !== null) {
            const rawHref = this._decodeHtmlEntities((match[1] ?? match[2] ?? match[3] ?? '').trim());
            if (!/^(https?:\/\/|mailto:)/i.test(rawHref))
                continue;
            const cleanHref = rawHref.replace(/^mailto:/i, '');
            const innerText = this._decodeHtmlEntities(match[4].replace(/<[^>]+>/g, ''))
                .replace(/\s+/g, ' ')
                .trim();
            if (!innerText || innerText.includes(cleanHref) || innerText === rawHref)
                continue;
            let formatted;
            if (format === 'markdown')
                formatted = `[${innerText}](${rawHref})`;
            else if (format === 'replace')
                formatted = cleanHref;
            else
                formatted = `${innerText} (${cleanHref})`;
            replacements.push({ label: innerText, formatted });
        }
        if (replacements.length === 0)
            return plainText;

        let result = plainText;
        let searchFrom = 0;
        for (const { label, formatted } of replacements) {
            const idx = result.indexOf(label, searchFrom);
            if (idx !== -1) {
                result = result.slice(0, idx) + formatted + result.slice(idx + label.length);
                searchFrom = idx + formatted.length;
            }
        }
        return result;
    }

    _processClipboardPayload(text, html = null) {
        const withLinks = this._extractLinks ? this._extractLinksFromHtml(text, html) : text;
        const cleanedText = this._cleanText(withLinks);
        if (cleanedText !== text) {
            this._clipboard.set_text(St.ClipboardType.CLIPBOARD, cleanedText);
            this._lastClipboardText = cleanedText;
            this._notifyInfo(
                withLinks !== text
                    ? _('Extracted links & cleaned clipboard text')
                    : _('Clipboard text cleaned')
            );
        }
        this._saveToEnabledDocuments(cleanedText);
    }

    _checkClipboard() {
        this._clipboard.get_text(St.ClipboardType.CLIPBOARD, (_clipboard, text) => {
            if (text && text !== this._lastClipboardText) {
                this._lastClipboardText = text;
                if (text.length > 1000000) {
                    Main.notify(_('Clipboard Line Cleaner'), _('Skipped clipboard text larger than 1 MB'));
                    return;
                }
                if (text.trim().startsWith('-----BEGIN PGP MESSAGE-----')) {
                    this._updateEncryptionRowState(text);
                    return;
                }
                if (this._extractLinks) {
                    this._clipboard.get_content(St.ClipboardType.CLIPBOARD, 'text/html', (_cb, bytes) => {
                        let html = null;
                        if (bytes) {
                            try {
                                const data = bytes.get_data();
                                if (data && data.length > 0 && data.length <= 2000000)
                                    html = new TextDecoder('utf-8').decode(data);
                            } catch (e) {
                                console.debug(`[ClipboardLineCleaner] HTML decode skipped: ${e.message}`);
                            }
                        }
                        this._processClipboardPayload(text, html);
                    });
                } else {
                    this._processClipboardPayload(text, null);
                }
            }
        });
    }

    _withPreparedClipboardText(cleanFirst, callback) {
        this._clipboard.get_text(St.ClipboardType.CLIPBOARD, (clipboard, text) => {
            if (!text || !text.trim()) {
                Main.notify(_('Clipboard Line Cleaner'), _('Clipboard is empty'));
                return;
            }
            if (text.length > 1000000) {
                Main.notify(_('Clipboard Line Cleaner'), _('Skipped clipboard text larger than 1 MB'));
                return;
            }
            const prepared = cleanFirst ? this._cleanText(text) : text;
            if (cleanFirst && prepared !== text) {
                this._clipboard.set_text(St.ClipboardType.CLIPBOARD, prepared);
                this._lastClipboardText = prepared;
            }
            callback(prepared);
        });
    }

    _cleanClipboardNow() {
        this._clipboard.get_text(St.ClipboardType.CLIPBOARD, (clipboard, text) => {
            if (text) {
                if (text.length > 1000000) {
                    Main.notify(_('Clipboard Line Cleaner'), _('Skipped clipboard text larger than 1 MB'));
                    return;
                }
                const cleanedText = this._cleanText(text);
                if (cleanedText !== text) {
                    this._clipboard.set_text(St.ClipboardType.CLIPBOARD, cleanedText);
                    this._lastClipboardText = cleanedText;
                    this._notifyInfo(_('Cleaned clipboard text manually'));
                } else {
                    this._notifyInfo(_('Clipboard text is already clean'));
                }
                this._saveToEnabledDocuments(cleanedText);
            } else {
                Main.notify(_('Clipboard Line Cleaner'), _('Clipboard is empty'));
            }
        });
    }

    _openUrlsFromClipboard() {
        this._withPreparedClipboardText(false, (text) => {
            const matches = text.match(/https?:\/\/[^\s<>"{}|\^`\[\]]+/gi) || [];
            const seen = new Set();
            const urls = [];
            for (const raw of matches) {
                const cleaned = raw.replace(/[),.;:!?]+$/, '');
                if (cleaned && !seen.has(cleaned)) {
                    seen.add(cleaned);
                    urls.push(cleaned);
                }
            }
            if (urls.length === 0) {
                Main.notify(_('Clipboard Line Cleaner'), _('No URLs found in clipboard'));
                return;
            }
            const limit = 5;
            const toOpen = urls.slice(0, limit);
            let opened = 0;
            for (const url of toOpen) {
                try {
                    Gio.AppInfo.launch_default_for_uri(url, null);
                    opened++;
                } catch (e) {
                    console.error(`[ClipboardLineCleaner] Failed to open URL ${url}: ${e.message}`);
                }
            }
            if (opened > 0) {
                const extra = urls.length > limit ? ` (${urls.length - limit} more skipped)` : '';
                this._notifyInfo(_(`Opened ${opened} URL(s) in browser${extra}`));
            }
        });
    }

    _printClipboardPreview() {
        this._withPreparedClipboardText(true, (preparedText) => {
            try {
                const tmpPath = this._writePrivateTempFile('clc-print-preview-XXXXXX.txt', preparedText);
                const uri = Gio.File.new_for_path(tmpPath).get_uri();
                Gio.AppInfo.launch_default_for_uri(uri, null);
                this._notifyInfo(_('Opened print-ready preview — press Ctrl+P to print'));
            } catch (e) {
                console.error(`[ClipboardLineCleaner] Failed to open print preview: ${e.message}`);
                Main.notify(_('Clipboard Line Cleaner'), _(`Could not open print preview: ${e.message}`));
            }
        });
    }

    _searchClipboardInBrowser() {
        this._withPreparedClipboardText(true, (preparedText) => {
            const query = preparedText.replace(/\s+/g, ' ').trim();
            if (!query) {
                Main.notify(_('Clipboard Line Cleaner'), _('Clipboard is empty'));
                return;
            }
            const engineId = this._settings.get_string('search-engine').trim();
            let template = SEARCH_TEMPLATES[engineId] || SEARCH_TEMPLATES.duckduckgo;
            if (engineId === 'custom') {
                template = this._settings.get_string('search-custom-url').trim();
                if (!/^https?:\/\//i.test(template)) {
                    Main.notify(_('Clipboard Line Cleaner'), _('Please set a valid custom search URL in Preferences'));
                    return;
                }
            }
            const encoded = encodeURIComponent(query);
            const targetUrl = template.includes('{query}')
                ? template.replace(/\{query\}/g, encoded)
                : `${template}${encoded}`;
            try {
                Gio.AppInfo.launch_default_for_uri(targetUrl, null);
                this._notifyInfo(_('Opened web search in browser'));
            } catch (e) {
                console.error(`[ClipboardLineCleaner] Failed to launch search URL: ${e.message}`);
                Main.notify(_('Clipboard Line Cleaner'), _(`Could not open browser: ${e.message}`));
            }
        });
    }

    _composeEmailFromClipboard() {
        this._withPreparedClipboardText(this._settings.get_boolean('mailto-clean-first'), (bodyText) => {
            if (bodyText.length > 3500) {
                Main.notify(_('Clipboard Line Cleaner'), _('Clipboard text exceeds 3,500 chars for mailto — please paste manually with Ctrl+V'));
                return;
            }
            const recipient = this._settings.get_string('mailto-recipient').trim();
            let subject = this._settings.get_string('mailto-subject').trim();
            if (!subject) {
                const firstLine = bodyText.split(/\r?\n/)[0].replace(/[\x00-\x1F\x7F]/g, '').trim();
                subject = firstLine.slice(0, 80);
            }
            const queryParts = [];
            if (subject)
                queryParts.push(`subject=${encodeURIComponent(subject)}`);
            queryParts.push(`body=${encodeURIComponent(bodyText)}`);
            try {
                Gio.AppInfo.launch_default_for_uri(`mailto:${encodeURIComponent(recipient)}?${queryParts.join('&')}`, null);
            } catch (e) {
                console.error(`[ClipboardLineCleaner] Failed to launch mailto URI: ${e.message}`);
                Main.notify(_('Clipboard Line Cleaner'), _(`Could not open mail client: ${e.message}`));
            }
        });
    }

    _sendClipboardToWebNote() {
        this._withPreparedClipboardText(this._settings.get_boolean('webnote-clean-first'), () => {
            const provider = this._settings.get_string('webnote-provider');
            let targetUrl = 'https://keep.google.com/';
            if (provider === 'onenote') {
                targetUrl = 'https://www.onenote.com/notebooks';
            } else if (provider === 'custom') {
                targetUrl = this._settings.get_string('webnote-custom-url').trim();
                if (!/^https?:\/\//i.test(targetUrl)) {
                    Main.notify(_('Clipboard Line Cleaner'), _('Please set a valid http:// or https:// URL in Preferences'));
                    return;
                }
            }
            try {
                Gio.AppInfo.launch_default_for_uri(targetUrl, null);
                const notifyMsg = provider === 'keep'
                    ? _('Opened Google Keep — click "Take a note..." and press Ctrl+V')
                    : _('Opened web note (cleaned text ready to paste)');
                this._notifyInfo(notifyMsg);
            } catch (e) {
                console.error(`[ClipboardLineCleaner] Failed to launch web note URL: ${e.message}`);
                Main.notify(_('Clipboard Line Cleaner'), _(`Could not open browser: ${e.message}`));
            }
        });
    }

    _cleanText(text) {
        if (text.length > 1000000)
            return text;
        let cleaned = text;
        if (this._removeEmptyLines) {
            cleaned = cleaned.split('\n')
                .filter(line => line.trim() !== '')
                .map(line => line.replace(/^\s+/, ''))
                .join('\n');
        }
        if (this._removeNewlines) {
            // Strip ASCII hyphen or soft hyphen (\u00AD) at line breaks to dehyphenate wrapped words
            cleaned = cleaned.replace(/[-\u00AD]\s*\r?\n\s*/g, '');
            cleaned = cleaned.replace(/\r?\n/g, ' ');
            cleaned = cleaned.replace(/\s+/g, ' ').trim();
        }
        return cleaned;
    }

    _computeSha256(payload) {
        const checksum = new GLib.Checksum(GLib.ChecksumType.SHA256);
        checksum.update(new TextEncoder().encode(payload));
        return checksum.get_string();
    }

    _formatHashChainEntry(text, existingContent) {
        const genesisHash = '0'.repeat(64);
        let prevHash = genesisHash;
        let nextIndex = 1;

        if (existingContent) {
            const headerMatches = [...existingContent.matchAll(/^=== BLOCK #(\d+) \| [^|]+ \| PREV: [0-9a-f]{64} \| HASH: ([0-9a-f]{64}) ===$/gm)];
            if (headerMatches.length > 0) {
                const last = headerMatches[headerMatches.length - 1];
                nextIndex = parseInt(last[1], 10) + 1;
                prevHash = last[2];
            }
        }

        const isoStamp = GLib.DateTime.new_now_local().format_iso8601();
        const blockHash = this._computeSha256(`${nextIndex}|${isoStamp}|${prevHash}|${text}`);
        const block = `=== BLOCK #${nextIndex} | ${isoStamp} | PREV: ${prevHash} | HASH: ${blockHash} ===\n${text}`;

        if (!existingContent)
            return `${block}\n`;
        const trimmedExisting = existingContent.replace(/\n+$/, '');
        return `${trimmedExisting}\n\n${block}\n`;
    }

    _formatEntryWithSeparator(text, existingContent, isPrepend, docIndex = null) {
        const mode = docIndex
            ? this._settings.get_string(`doc${docIndex}-separator-mode`)
            : this._settings.get_string('separator-mode');
        if (mode === 'hash-chain')
            return this._formatHashChainEntry(text, existingContent);
        if (mode === 'timestamp') {
            const stamp = GLib.DateTime.new_now_local().format('[%Y-%m-%d %H:%M:%S]');
            const stampedEntry = `${stamp}\n${text}`;
            if (!existingContent)
                return stampedEntry;
            if (isPrepend) {
                const gap = existingContent.startsWith('\n\n') ? '' : (existingContent.startsWith('\n') ? '\n' : '\n\n');
                return `${stampedEntry}${gap}${existingContent}`;
            }
            const gap = existingContent.endsWith('\n\n') ? '' : (existingContent.endsWith('\n') ? '\n' : '\n\n');
            return `${existingContent}${gap}${stampedEntry}`;
        }
        if (!existingContent)
            return text;
        let sep = '\n';
        if (mode === 'double-newline' || mode === 'blank')
            sep = '\n\n';
        else if (mode === 'custom') {
            const customSepKey = docIndex ? `doc${docIndex}-custom-separator` : 'custom-separator';
            sep = this._settings.get_string(customSepKey).replace(/\\n/g, '\n').replace(/\\t/g, '\t');
        }
        if (isPrepend)
            return `${text}${sep}${existingContent.replace(/^\n+/, '')}`;
        return `${existingContent.replace(/\n+$/, '')}${sep}${text}`;
    }

    async _writeToSingleDocument(index, text, decoder, encoder, forceManual = false) {
        const prefix = `doc${index}`;
        const enabled = this._settings.get_boolean(`${prefix}-enabled`);
        const saveMode = this._settings.get_string(`${prefix}-save-mode`);
        const path = this._settings.get_string(`${prefix}-path`).trim();
        const isPrepend = this._settings.get_boolean(`${prefix}-prepend`);
        if (!path)
            return null;
        if (!forceManual && (!enabled || saveMode !== 'auto'))
            return null;
        if (!path.toLowerCase().endsWith('.txt')) {
            Main.notify(_('Clipboard Line Cleaner'), _(`Skipped Document ${index}: File must be a .txt file.`));
            return null;
        }
        return this._enqueueFileWrite(path, async () => {
            const file = Gio.File.new_for_path(path);
            let existingContent = '';
            try {
                const [bytes] = await new Promise((resolve, reject) => {
                    file.load_contents_async(null, (source, res) => {
                        try {
                            const [ok, contents] = source.load_contents_finish(res);
                            resolve([ok ? contents : new Uint8Array()]);
                        } catch (err) {
                            reject(err);
                        }
                    });
                });
                existingContent = decoder.decode(bytes);
            } catch (e) {
                if (!e.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.NOT_FOUND))
                    throw e;
            }
            const updatedContent = this._formatEntryWithSeparator(text, existingContent, isPrepend, index);
            await new Promise((resolve, reject) => {
                file.replace_contents_async(
                    encoder.encode(updatedContent), null, false, Gio.FileCreateFlags.NONE, null,
                    (source, res) => {
                        try {
                            source.replace_contents_finish(res);
                            resolve();
                        } catch (err) {
                            reject(err);
                        }
                    }
                );
            });
            return GLib.path_get_basename(path);
        });
    }

    async _saveToEnabledDocuments(text) {
        if (!text)
            return;
        const decoder = new TextDecoder('utf-8');
        const encoder = new TextEncoder();
        const savedFiles = [];
        for (let i = 1; i <= 3; i++) {
            try {
                const savedName = await this._writeToSingleDocument(i, text, decoder, encoder);
                if (savedName)
                    savedFiles.push(savedName);
            } catch (e) {
                console.error(`[ClipboardLineCleaner] Failed writing to Document ${i}: ${e.message}`);
                Main.notify(_('Clipboard Line Cleaner'), _(`Error saving to Document ${i}: ${e.message}`));
            }
        }
        if (savedFiles.length > 0)
            this._notifyInfo(_(`Added text to ${savedFiles.join(', ')}`));
    }

    _updateStatsVisibility() {
        if (this._statsMenuItem)
            this._statsMenuItem.visible = this._settings.get_boolean('word-count-enabled');
    }

    _refreshWordCount() {
        if (!this._settings.get_boolean('word-count-enabled') || !this._wordCountLabel)
            return;
        this._clipboard.get_text(St.ClipboardType.CLIPBOARD, (_cb, text) => {
            if (!this._wordCountLabel)
                return;
            const content = text || '';
            const trimmed = content.trim();
            const words = trimmed ? trimmed.split(/\s+/).length : 0;
            const chars = content.length;
            this._wordCountLabel.set_text(_('Words: %d  ·  Chars: %d').format(words, chars));
        });
    }

    _createEncryptionRow() {
        const item = new PopupMenu.PopupBaseMenuItem({
            reactive: false,
            can_focus: false,
            style_class: 'clc-compact-row',
        });
        const box = new St.BoxLayout({ x_expand: true, style_class: 'clc-button-row' });

        this._passEntry = new St.Entry({
            hint_text: _('Passphrase...'),
            can_focus: true,
            x_expand: true,
            style_class: 'clc-pass-entry',
        });
        this._passEntry.clutter_text.set_password_char('\u25cf');
        this._passEntry.clutter_text.connectObject('activate', () => {
            this._runClipboardCrypto();
        }, this);

        this._encActionBtn = new St.Button({
            style_class: 'button clc-mini-btn',
            can_focus: true,
            label: _('Encrypt'),
        });
        this._encActionBtn.connectObject('clicked', () => {
            this._runClipboardCrypto();
        }, this);

        this._encClearBtn = new St.Button({
            style_class: 'button clc-mini-btn',
            can_focus: true,
            label: 'x',
        });
        this._encClearBtn.connectObject('clicked', () => {
            this._sessionPassphrase = null;
            this._passEntry.set_text('');
            this._updateEncryptionRowState();
            this._notifyInfo(_('Cleared cached session passphrase'));
        }, this);

        box.add_child(this._passEntry);
        box.add_child(this._encActionBtn);
        box.add_child(this._encClearBtn);
        item.add_child(box);
        return item;
    }

    _updateEncryptionRowState(knownText = null) {
        if (!this._encRowItem)
            return;
        const enabled = this._settings.get_boolean('encryption-enabled');
        this._encRowItem.visible = enabled;
        if (!enabled)
            return;

        const mode = this._settings.get_string('encryption-passphrase-mode');
        const hasSession = mode === 'session' && Boolean(this._sessionPassphrase);
        this._passEntry.visible = mode === 'prompt' || (mode === 'session' && !hasSession);
        this._encClearBtn.visible = hasSession;

        const applyLabel = (text) => {
            if (!this._encActionBtn)
                return;
            const trimmed = (text || '').trim();
            const isEncrypted = trimmed.startsWith('-----BEGIN PGP MESSAGE-----');
            this._encActionBtn.set_label(isEncrypted ? _('Decrypt') : _('Encrypt'));
        };

        if (typeof knownText === 'string') {
            applyLabel(knownText);
            return;
        }
        if (!this._clipboard)
            return;
        this._clipboard.get_text(St.ClipboardType.CLIPBOARD, (_cb, text) => applyLabel(text));
    }

    _resolvePassphrase() {
        const mode = this._settings.get_string('encryption-passphrase-mode');
        if (mode === 'keyring') {
            try {
                const stored = Secret.password_lookup_sync(CLC_SECRET_SCHEMA, { slot: 'default' }, null);
                if (!stored) {
                    Main.notify(_('Clipboard Line Cleaner'), _('No passphrase stored in GNOME Keyring — set one in Preferences'));
                    return null;
                }
                return stored;
            } catch (e) {
                Main.notify(_('Clipboard Line Cleaner'), _('Keyring lookup failed: %s').format(e.message));
                return null;
            }
        }
        if (mode === 'session' && this._sessionPassphrase)
            return this._sessionPassphrase;

        const entered = this._passEntry ? this._passEntry.get_text() : '';
        if (!entered) {
            if (this._passEntry && this._passEntry.visible)
                this._passEntry.grab_key_focus();
            Main.notify(_('Clipboard Line Cleaner'), _('Enter a passphrase first'));
            return null;
        }
        if (mode === 'session')
            this._sessionPassphrase = entered;
        if (this._passEntry)
            this._passEntry.set_text('');
        return entered;
    }

    _executeGpgSymmetricAsync(inputText, passphrase, decrypt) {
        return new Promise((resolve, reject) => {
            try {
                const argv = [
                    'gpg', '--batch', '--yes',
                    '--pinentry-mode', 'loopback',
                    '--passphrase-fd', '3',
                    ...(decrypt ? ['--decrypt'] : ['--symmetric', '--cipher-algo', 'AES256', '--armor']),
                ];
                const launcher = new Gio.SubprocessLauncher({
                    flags: Gio.SubprocessFlags.STDIN_PIPE |
                           Gio.SubprocessFlags.STDOUT_PIPE |
                           Gio.SubprocessFlags.STDERR_PIPE,
                });
                const [tmpFd, tmpPath] = GLib.file_open_tmp('clc-gpg-XXXXXX');
                GLib.close(tmpFd);
                const tmpFile = Gio.File.new_for_path(tmpPath);
                const ioStream = tmpFile.open_readwrite(null);
                GLib.unlink(tmpPath);
                const passOut = ioStream.get_output_stream();
                passOut.write_all(new TextEncoder().encode(`${passphrase}\n`), null);
                passOut.flush(null);
                ioStream.seek(0, GLib.SeekType.SET, null);
                const readFd = ioStream.get_input_stream().get_fd();
                launcher.take_fd(readFd, 3);

                const proc = launcher.spawnv(argv);
                proc.communicate_utf8_async(inputText, null, (_p, res) => {
                    try {
                        const [, stdout, stderr] = proc.communicate_utf8_finish(res);
                        ioStream.close(null);
                        if (!proc.get_successful()) {
                            reject(new Error((stderr || '').trim() || _('GPG operation failed')));
                            return;
                        }
                        resolve(stdout);
                    } catch (err) {
                        try { ioStream.close(null); } catch (_e) {}
                        reject(err);
                    }
                });
            } catch (err) {
                reject(err);
            }
        });
    }

    _runClipboardCrypto() {
        this._clipboard.get_text(St.ClipboardType.CLIPBOARD, (_cb, text) => {
            if (!text || !text.trim()) {
                Main.notify(_('Clipboard Line Cleaner'), _('Clipboard is empty'));
                return;
            }
            const passphrase = this._resolvePassphrase();
            if (!passphrase)
                return;

            const trimmed = text.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').trim();
            const decrypt = trimmed.startsWith('-----BEGIN PGP MESSAGE-----');
            if (this.menu && this.menu.isOpen)
                this.menu.close();

            GLib.timeout_add(GLib.PRIORITY_DEFAULT, 80, () => {
                this._executeGpgSymmetricAsync(decrypt ? trimmed : text, passphrase, decrypt)
                    .then((output) => {
                        const result = decrypt ? output : output.trim();
                        this._lastClipboardText = result;
                        this._clipboard.set_text(St.ClipboardType.CLIPBOARD, result);
                        this._updateEncryptionRowState(result);
                        this._notifyInfo(decrypt ? _('Decrypted clipboard text') : _('Encrypted clipboard text (AES256)'));
                    })
                    .catch((e) => {
                        if (this._settings.get_string('encryption-passphrase-mode') === 'session')
                            this._sessionPassphrase = null;
                        this._updateEncryptionRowState();
                        Main.notify(_('Clipboard Line Cleaner'), _('GPG error: %s').format(e.message));
                    });
                return GLib.SOURCE_REMOVE;
            });
        });
    }

    destroy() {
        if (this._clipboardTimeoutId) {
            GLib.source_remove(this._clipboardTimeoutId);
            this._clipboardTimeoutId = null;
        }
        this._removeEmptyLinesItem.disconnectObject(this);
        this._removeNewlinesItem.disconnectObject(this);
        this._prefsItem.disconnectObject(this);
        this._cleanNowItem.disconnectObject(this);
        this._webNoteItem.disconnectObject(this);
        for (const item of this._docItems)
            item.disconnectObject(this);
        this._cancelHoverOpenTimer();
        this._cancelHoverCloseTimer();
        this._cancelEncRefreshTimer();
        this.disconnectObject(this);
        this.menu.box.disconnectObject(this);
        this.menu.disconnectObject(this);
        this._settings.disconnectObject(this);
        this._sessionPassphrase = null;
        if (Main.screenShield)
            Main.screenShield.disconnectObject(this);
        super.destroy();
    }
});

export default class ClipboardLineCleanerExtension extends Extension {
    enable() {
        this._indicator = new ClipboardLineCleaner(this);
        Main.panel.addToStatusArea(this.uuid, this._indicator);

        Main.wm.addKeybinding(
            'toggle-menu-shortcut',
            this.getSettings(),
            Meta.KeyBindingFlags.NONE,
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW,
            () => {
                if (this._indicator)
                    this._indicator.menu.toggle();
            }
        );
    }

    disable() {
        Main.wm.removeKeybinding('toggle-menu-shortcut');
        if (this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
    }
}
