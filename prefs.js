// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript and can maintain this code. An older version is already residing there.

import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';
import Secret from 'gi://Secret';

const CLC_SECRET_SCHEMA = new Secret.Schema(
    'org.gnome.shell.extensions.clipboard-line-cleaner.passphrase',
    Secret.SchemaFlags.NONE,
    { slot: Secret.SchemaAttributeType.STRING }
);
import {ExtensionPreferences, gettext as _} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const SEPARATOR_MODES = ['newline', 'double-newline', 'timestamp', 'hash-chain', 'custom'];

const SEARCH_ENGINES = [
    { id: 'duckduckgo', label: 'DuckDuckGo', template: 'https://duckduckgo.com/?q={query}' },
    { id: 'startpage', label: 'Startpage', template: 'https://www.startpage.com/sp/search?query={query}' },
    { id: 'google', label: 'Google', template: 'https://www.google.com/search?q={query}' },
    { id: 'brave', label: 'Brave Search', template: 'https://search.brave.com/search?q={query}' },
    { id: 'wikipedia', label: 'Wikipedia', template: 'https://en.wikipedia.org/w/index.php?search={query}' },
    { id: 'custom', label: 'Custom URL', template: '' },
];

const SOCIAL_PRESETS = [
    { id: '', label: 'None (hidden)' },
    { id: 'mastodon', label: 'Mastodon' },
    { id: 'bluesky', label: 'Bluesky' },
    { id: 'x', label: 'X (Twitter)' },
    { id: 'linkedin', label: 'LinkedIn' },
    { id: 'threads', label: 'Threads' },
    { id: 'custom', label: 'Custom URL' },
];

export default class ClipboardLineCleanerPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();

        const docsPage = new Adw.PreferencesPage({
            title: _('Target Documents'),
            icon_name: 'document-edit-symbolic',
        });
        window.add(docsPage);

        const behaviorGroup = new Adw.PreferencesGroup({
            title: _('General Behavior'),
        });
        docsPage.add(behaviorGroup);

        const silentRow = new Adw.SwitchRow({
            title: _('Silent mode'),
            subtitle: _('Suppress routine notifications after clipboard actions (errors are still shown)'),
        });
        settings.bind('silent-mode', silentRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        behaviorGroup.add(silentRow);

        const triggerMode = settings.get_string('menu-trigger-mode');
        const clickTriggerRow = new Adw.ActionRow({
            title: _('Open/close menu on panel icon click'),
            subtitle: _('Standard GNOME Shell behavior (mutually exclusive with hover mode)'),
            activatable: true,
        });
        const clickRadio = new Gtk.CheckButton({
            active: triggerMode !== 'hover',
            valign: Gtk.Align.CENTER,
        });
        clickTriggerRow.add_prefix(clickRadio);
        clickTriggerRow.set_activatable_widget(clickRadio);

        const hoverTriggerRow = new Adw.ActionRow({
            title: _('Open menu on mouse-over / close on mouse-out'),
            subtitle: _('Opens when hovering over the top-bar icon and closes automatically when moving away'),
            activatable: true,
        });
        const hoverRadio = new Gtk.CheckButton({
            group: clickRadio,
            active: triggerMode === 'hover',
            valign: Gtk.Align.CENTER,
        });
        hoverTriggerRow.add_prefix(hoverRadio);
        hoverTriggerRow.set_activatable_widget(hoverRadio);

        clickRadio.connect('toggled', () => {
            if (clickRadio.get_active())
                settings.set_string('menu-trigger-mode', 'click');
        });
        hoverRadio.connect('toggled', () => {
            if (hoverRadio.get_active())
                settings.set_string('menu-trigger-mode', 'hover');
        });

        behaviorGroup.add(clickTriggerRow);
        behaviorGroup.add(hoverTriggerRow);

        const shortcutRow = new Adw.ActionRow({
            title: _('Keyboard shortcut to toggle menu'),
            subtitle: _('Click Set Shortcut and press your desired key combination'),
        });
        const currentAccel = settings.get_strv('toggle-menu-shortcut')[0] ?? '';
        const shortcutLabel = new Gtk.ShortcutLabel({
            accelerator: currentAccel,
            disabled_text: _('Disabled'),
            valign: Gtk.Align.CENTER,
        });
        const setShortcutBtn = new Gtk.Button({
            label: _('Set Shortcut...'),
            valign: Gtk.Align.CENTER,
        });
        setShortcutBtn.connect('clicked', () => {
            this._openShortcutDialog(window, settings, shortcutLabel);
        });
        const clearShortcutBtn = new Gtk.Button({
            icon_name: 'edit-clear-symbolic',
            valign: Gtk.Align.CENTER,
            tooltip_text: _('Disable keyboard shortcut'),
        });
        clearShortcutBtn.connect('clicked', () => {
            settings.set_strv('toggle-menu-shortcut', []);
            shortcutLabel.set_accelerator('');
        });
        shortcutRow.add_suffix(shortcutLabel);
        shortcutRow.add_suffix(setShortcutBtn);
        shortcutRow.add_suffix(clearShortcutBtn);
        behaviorGroup.add(shortcutRow);

        const linkFormats = ['append', 'markdown', 'replace'];
        const linkFormatModel = new Gtk.StringList();
        linkFormatModel.append(_('Append URL: Text (https://...)'));
        linkFormatModel.append(_('Markdown: [Text](https://...)'));
        linkFormatModel.append(_('Replace text with URL only'));
        const linkFormatRow = new Adw.ComboRow({
            title: _('Link extraction format'),
            subtitle: _('How hyperlinks from HTML emails or web pages appear when "Extract links on copy" is enabled'),
            model: linkFormatModel,
        });
        const currentLinkFmt = settings.get_string('extract-links-format');
        const linkFmtIdx = linkFormats.indexOf(currentLinkFmt);
        linkFormatRow.set_selected(linkFmtIdx >= 0 ? linkFmtIdx : 0);
        linkFormatRow.connect('notify::selected', () => {
            const idx = linkFormatRow.get_selected();
            if (idx >= 0 && idx < linkFormats.length)
                settings.set_string('extract-links-format', linkFormats[idx]);
        });
        behaviorGroup.add(linkFormatRow);

        const infoGroup = new Adw.PreferencesGroup({
            title: _('Auto-Save Clipboard to .txt Files'),
            description: _('Only plain text (.txt) files are supported. When enabled, cleaned clipboard text is automatically written to all active documents.'),
        });
        docsPage.add(infoGroup);

        for (let i = 1; i <= 3; i++)
            this._buildDocumentGroup(docsPage, window, settings, i);

        const integrationsPage = new Adw.PreferencesPage({
            title: _('Integrations'),
            icon_name: 'send-to-symbolic',
        });
        window.add(integrationsPage);

        this._buildUtilitiesGroup(integrationsPage, settings);
        this._buildEncryptionGroup(integrationsPage, settings);
        this._buildWebNoteGroup(integrationsPage, settings);
        this._buildSocialGroup(integrationsPage, settings);
        this._buildLocalAppsGroup(integrationsPage, window, settings);
        this._buildEmailGroup(integrationsPage, settings);
        this._buildCustomScriptGroup(integrationsPage, window, settings);
    }

    _buildSocialGroup(page, settings) {
        const socialGroup = new Adw.PreferencesGroup({
            title: _('Social Media Quick-Launch Buttons'),
            description: _('Configure up to three social media presets shown as compact buttons in the top-bar menu.'),
        });
        page.add(socialGroup);

        const mastodonRow = new Adw.EntryRow({ title: _('Mastodon Instance URL') });
        settings.bind('social-mastodon-instance', mastodonRow, 'text', Gio.SettingsBindFlags.DEFAULT);

        const customSocialRows = [];
        for (let i = 1; i <= 3; i++) {
            const cRow = new Adw.EntryRow({ title: _(`Custom Social URL Template (cust-${i - 1}, use {text})`) });
            settings.bind(`social-custom-url-${i}`, cRow, 'text', Gio.SettingsBindFlags.DEFAULT);
            customSocialRows.push(cRow);
        }

        const updateConditionalRows = () => {
            const activeIds = [1, 2, 3].map(i => settings.get_string(`social-slot-${i}`));
            mastodonRow.set_visible(activeIds.includes('mastodon'));
            for (let j = 0; j < customSocialRows.length; j++) {
                customSocialRows[j].set_visible(activeIds[j] === 'custom');
            }
        };

        for (let i = 1; i <= 3; i++) {
            const model = new Gtk.StringList();
            for (const preset of SOCIAL_PRESETS)
                model.append(_(preset.label));

            const row = new Adw.ComboRow({ title: _(`Social Button ${i}`), model });
            const currentId = settings.get_string(`social-slot-${i}`);
            row.set_selected(Math.max(0, SOCIAL_PRESETS.findIndex(p => p.id === currentId)));

            row.connect('notify::selected', () => {
                const chosen = SOCIAL_PRESETS[row.get_selected()] ?? SOCIAL_PRESETS[0];
                settings.set_string(`social-slot-${i}`, chosen.id);
                updateConditionalRows();
            });
            socialGroup.add(row);
        }

        updateConditionalRows();
        socialGroup.add(mastodonRow);
        for (const cRow of customSocialRows)
            socialGroup.add(cRow);

        const cleanSocialRow = new Adw.SwitchRow({
            title: _('Clean text before posting'),
            subtitle: _('Apply active empty-line and continuous-text rules first'),
        });
        settings.bind('social-clean-first', cleanSocialRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        socialGroup.add(cleanSocialRow);
    }

    _buildLocalAppsGroup(page, window, settings) {
        const appsGroup = new Adw.PreferencesGroup({
            title: _('Local Applications'),
            description: _('Choose up to three favorite applications to open with cleaned clipboard text.'),
        });
        page.add(appsGroup);

        for (let i = 1; i <= 4; i++) {
            const key = `app-slot-${i}`;
            const row = new Adw.ActionRow({ title: _(`Application ${i}`) });

            const updateSubtitle = () => {
                const desktopId = settings.get_string(key).trim();
                if (!desktopId) {
                    row.set_subtitle(_('Not set'));
                    return;
                }
                const info = (GioUnix.DesktopAppInfo ?? Gio.DesktopAppInfo).new(desktopId);
                row.set_subtitle(info ? `${info.get_display_name()} (${desktopId})` : desktopId);
            };
            updateSubtitle();

            const chooseBtn = new Gtk.Button({ label: _('Choose...'), valign: Gtk.Align.CENTER });
            chooseBtn.connect('clicked', () => {
                this._openAppPickerDialog(window, (appId) => {
                    settings.set_string(key, appId);
                    updateSubtitle();
                });
            });

            const clearBtn = new Gtk.Button({
                icon_name: 'edit-clear-symbolic',
                valign: Gtk.Align.CENTER,
                tooltip_text: _('Clear application slot'),
            });
            clearBtn.connect('clicked', () => {
                settings.set_string(key, '');
                updateSubtitle();
            });

            row.add_suffix(chooseBtn);
            row.add_suffix(clearBtn);
            appsGroup.add(row);
        }

        const passFileRow = new Adw.SwitchRow({
            title: _('Pass temporary .txt file argument'),
            subtitle: _('Off: Copy cleaned text and press Ctrl+V in app  |  On: Pass temporary .txt file path'),
        });
        settings.bind('app-pass-file', passFileRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        appsGroup.add(passFileRow);

        const cleanAppRow = new Adw.SwitchRow({
            title: _('Clean text before launching app'),
            subtitle: _('Apply active empty-line and continuous-text rules first'),
        });
        settings.bind('app-clean-first', cleanAppRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        appsGroup.add(cleanAppRow);
    }

    _openAppPickerDialog(parentWindow, onSelected) {
        const dialog = new Adw.Window({
            title: _('Select Application'),
            transient_for: parentWindow,
            modal: true,
            default_width: 420,
            default_height: 520,
        });

        const toolbarView = new Adw.ToolbarView();
        const headerBar = new Adw.HeaderBar();
        toolbarView.add_top_bar(headerBar);

        const searchEntry = new Gtk.SearchEntry({
            placeholder_text: _('Search applications...'),
            margin_start: 12,
            margin_end: 12,
            margin_top: 8,
            margin_bottom: 8,
        });
        toolbarView.add_top_bar(searchEntry);

        const listBox = new Gtk.ListBox({
            selection_mode: Gtk.SelectionMode.NONE,
            css_classes: ['boxed-list'],
            margin_start: 12,
            margin_end: 12,
            margin_top: 6,
            margin_bottom: 12,
        });

        const seenIds = new Set();
        const apps = Gio.AppInfo.get_all()
            .filter(app => {
                const id = app.get_id();
                if (!id || !app.should_show() || seenIds.has(id))
                    return false;
                seenIds.add(id);
                return true;
            })
            .sort((a, b) => a.get_display_name().localeCompare(b.get_display_name()));

        for (const app of apps) {
            const row = new Adw.ActionRow({
                title: app.get_display_name(),
                subtitle: app.get_id(),
                activatable: true,
            });
            row._searchText = `${app.get_display_name()} ${app.get_id()}`.toLowerCase();

            const icon = app.get_icon();
            const image = icon
                ? Gtk.Image.new_from_gicon(icon)
                : Gtk.Image.new_from_icon_name('application-x-executable');
            image.set_pixel_size(24);
            row.add_prefix(image);

            row.connect('activated', () => {
                onSelected(app.get_id());
                dialog.close();
            });
            listBox.append(row);
        }

        listBox.set_filter_func((row) => {
            const query = searchEntry.get_text().trim().toLowerCase();
            return !query || row._searchText.includes(query);
        });
        searchEntry.connect('search-changed', () => listBox.invalidate_filter());

        const scrolled = new Gtk.ScrolledWindow({
            hscrollbar_policy: Gtk.PolicyType.NEVER,
            vexpand: true,
            child: listBox,
        });
        toolbarView.set_content(scrolled);
        dialog.set_content(toolbarView);
        dialog.present();
    }

    _buildCustomScriptGroup(page, window, settings) {
        const scriptGroup = new Adw.PreferencesGroup({
            title: _('Custom Bash Scripts'),
            description: _('Configure up to three executable scripts (with optional arguments) shown in a single compact row. Cleaned clipboard text is piped to stdin.'),
        });
        page.add(scriptGroup);

        const scriptKeys = ['custom-script-path', 'custom-script-2-path', 'custom-script-3-path'];
        for (let i = 0; i < scriptKeys.length; i++) {
            const key = scriptKeys[i];
            const slotNum = i + 1;
            const scriptRow = new Adw.EntryRow({
                title: _(`Script ${slotNum} command (e.g. ~/bin/ct-append-closed.py -n Notes)`),
            });
            settings.bind(key, scriptRow, 'text', Gio.SettingsBindFlags.DEFAULT);

            const browseBtn = new Gtk.Button({
                icon_name: 'document-open-symbolic',
                valign: Gtk.Align.CENTER,
                tooltip_text: _(`Select executable for Script ${slotNum}`),
            });
            browseBtn.connect('clicked', () => {
                const dialog = new Gtk.FileDialog({ title: _(`Select Executable for Script ${slotNum}`) });
                dialog.open(window, null, (dlg, res) => {
                    try {
                        const selectedPath = dlg.open_finish(res)?.get_path();
                        if (selectedPath) {
                            const quoted = selectedPath.includes(' ') ? `"${selectedPath}"` : selectedPath;
                            settings.set_string(key, quoted);
                        }
                    } catch (e) {}
                });
            });

            const clearBtn = new Gtk.Button({
                icon_name: 'edit-clear-symbolic',
                valign: Gtk.Align.CENTER,
                tooltip_text: _(`Clear Script ${slotNum}`),
            });
            clearBtn.connect('clicked', () => settings.set_string(key, ''));

            scriptRow.add_suffix(browseBtn);
            scriptRow.add_suffix(clearBtn);
            scriptGroup.add(scriptRow);
        }

        const cleanScriptRow = new Adw.SwitchRow({
            title: _('Clean text before running script'),
            subtitle: _('Apply active empty-line and continuous-text rules before piping to stdin'),
        });
        settings.bind('custom-script-clean-first', cleanScriptRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        scriptGroup.add(cleanScriptRow);
    }

    _buildUtilitiesGroup(page, settings) {
        const utilGroup = new Adw.PreferencesGroup({
            title: _('Clipboard Utilities (URLs, Print & Web Search)'),
            description: _('Enable quick-action buttons shown alongside Email in a single compact row in the top-bar menu.'),
        });
        page.add(utilGroup);

        const urlsRow = new Adw.SwitchRow({
            title: _('Show "URLs" button'),
            subtitle: _('Find http/https links in the clipboard and open them in your browser'),
        });
        settings.bind('urls-enabled', urlsRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        utilGroup.add(urlsRow);

        const printRow = new Adw.SwitchRow({
            title: _('Show "Print" button'),
            subtitle: _('Open cleaned clipboard text in a print-ready preview window'),
        });
        settings.bind('print-enabled', printRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        utilGroup.add(printRow);

        const searchRow = new Adw.SwitchRow({
            title: _('Show "Search" button'),
            subtitle: _('Search the web for the cleaned clipboard text'),
        });
        settings.bind('search-enabled', searchRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        utilGroup.add(searchRow);

        const engineModel = new Gtk.StringList();
        for (const eng of SEARCH_ENGINES)
            engineModel.append(_(eng.label));

        const engineRow = new Adw.ComboRow({
            title: _('Search engine'),
            model: engineModel,
        });
        const currentEngine = settings.get_string('search-engine');
        const initEngineIdx = Math.max(0, SEARCH_ENGINES.findIndex(e => e.id === currentEngine));
        engineRow.set_selected(initEngineIdx);

        const customSearchRow = new Adw.EntryRow({
            title: _('Custom Search URL Template (use {query})'),
            visible: SEARCH_ENGINES[initEngineIdx].id === 'custom',
        });
        settings.bind('search-custom-url', customSearchRow, 'text', Gio.SettingsBindFlags.DEFAULT);

        engineRow.connect('notify::selected', () => {
            const chosen = SEARCH_ENGINES[engineRow.get_selected()] ?? SEARCH_ENGINES[0];
            settings.set_string('search-engine', chosen.id);
            customSearchRow.set_visible(chosen.id === 'custom');
        });

        utilGroup.add(engineRow);
        utilGroup.add(customSearchRow);

        const srGroup = new Adw.PreferencesGroup({
            title: _('Local Clipboard Find & Replace'),
            description: _('Add inline Find and Replace text fields in the top-bar menu to modify clipboard contents locally.'),
        });
        page.add(srGroup);

        const srEnableRow = new Adw.SwitchRow({
            title: _('Enable Local Find & Replace row'),
            subtitle: _('Shows Find and Replace inputs directly below the utility buttons'),
        });
        settings.bind('search-replace-enabled', srEnableRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        srGroup.add(srEnableRow);

        const srRegexRow = new Adw.SwitchRow({
            title: _('Show Regex (.*) toggle button'),
            subtitle: _('Adds an inline .* button to interpret Find patterns as regular expressions'),
        });
        settings.bind('search-replace-regex-enabled', srRegexRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        srGroup.add(srRegexRow);

        const srRedactRow = new Adw.SwitchRow({
            title: _('Show Redact (██) button'),
            subtitle: _('Adds an inline button to blacken matched text with █ block characters'),
        });
        settings.bind('search-replace-redact-enabled', srRedactRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        srGroup.add(srRedactRow);

        const statsGroup = new Adw.PreferencesGroup({
            title: _('Clipboard Status Line'),
            description: _('Display live text statistics inside the top-bar popup menu.'),
        });
        page.add(statsGroup);

        const wordCountRow = new Adw.SwitchRow({
            title: _('Show word & character count'),
            subtitle: _('Adds a dedicated status line with space reserved for future metrics'),
        });
        settings.bind('word-count-enabled', wordCountRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        statsGroup.add(wordCountRow);
    }

    _openShortcutDialog(parentWindow, settings, shortcutLabel) {
        const dialog = new Adw.Window({
            title: _('Set Toggle Shortcut'),
            transient_for: parentWindow,
            modal: true,
            default_width: 360,
            default_height: 180,
        });
        const box = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 12,
            margin_top: 24,
            margin_bottom: 24,
            margin_start: 24,
            margin_end: 24,
            valign: Gtk.Align.CENTER,
        });
        box.append(new Gtk.Label({
            label: _('Press the new key combination now (or Esc to cancel).'),
            wrap: true,
        }));
        dialog.set_content(box);

        const keyController = new Gtk.EventControllerKey();
        keyController.connect('key-pressed', (_ctrl, keyval, _keycode, state) => {
            const mask = state & Gtk.accelerator_get_default_mod_mask();
            if (keyval === Gdk.KEY_Escape && mask === 0) {
                dialog.close();
                return Gdk.EVENT_STOP;
            }
            if (!Gtk.accelerator_valid(keyval, mask) || mask === 0)
                return Gdk.EVENT_STOP;

            const accel = Gtk.accelerator_name(keyval, mask);
            settings.set_strv('toggle-menu-shortcut', [accel]);
            shortcutLabel.set_accelerator(accel);
            dialog.close();
            return Gdk.EVENT_STOP;
        });
        dialog.add_controller(keyController);
        dialog.present();
    }

    _buildEmailGroup(page, settings) {
        const emailGroup = new Adw.PreferencesGroup({
            title: _('Email Compose'),
            description: _('Configure defaults for composing an email from clipboard text. Leave subject empty to use the first line.'),
        });
        page.add(emailGroup);

        const enableEmailRow = new Adw.SwitchRow({
            title: _('Show "Email" button'),
            subtitle: _('Display the Email quick-action button in the top-bar utility row'),
        });
        settings.bind('mailto-enabled', enableEmailRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        emailGroup.add(enableEmailRow);

        const recipientRow = new Adw.EntryRow({ title: _('Default Recipient (To)') });
        settings.bind('mailto-recipient', recipientRow, 'text', Gio.SettingsBindFlags.DEFAULT);
        emailGroup.add(recipientRow);

        const subjectRow = new Adw.EntryRow({ title: _('Default Subject (optional)') });
        settings.bind('mailto-subject', subjectRow, 'text', Gio.SettingsBindFlags.DEFAULT);
        emailGroup.add(subjectRow);

        const cleanFirstRow = new Adw.SwitchRow({
            title: _('Clean text before composing'),
            subtitle: _('Apply active empty-line and continuous-text rules first'),
        });
        settings.bind('mailto-clean-first', cleanFirstRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        emailGroup.add(cleanFirstRow);
    }

    _buildWebNoteGroup(page, settings) {
        const webnoteGroup = new Adw.PreferencesGroup({
            title: _('Web Note'),
            description: _('Clean clipboard text so it is ready to paste, then open your preferred note service. For Google Keep, click "Take a note..." and press Ctrl+V.'),
        });
        page.add(webnoteGroup);

        const providers = [
            { id: 'none', label: _('None (hidden)') },
            { id: 'keep', label: _('Google Keep') },
            { id: 'onenote', label: _('Microsoft OneNote') },
            { id: 'custom', label: _('Custom URL') },
        ];

        const providerModel = new Gtk.StringList();
        for (const p of providers)
            providerModel.append(p.label);

        const providerRow = new Adw.ComboRow({ title: _('Note Service'), model: providerModel });
        const currentProvider = settings.get_string('webnote-provider');
        const initialIdx = Math.max(0, providers.findIndex(p => p.id === currentProvider));
        providerRow.set_selected(initialIdx);

        const customUrlRow = new Adw.EntryRow({
            title: _('Custom Note URL (https://...)'),
            sensitive: providers[initialIdx].id === 'custom',
        });
        settings.bind('webnote-custom-url', customUrlRow, 'text', Gio.SettingsBindFlags.DEFAULT);

        providerRow.connect('notify::selected', () => {
            const selected = providers[providerRow.get_selected()] || providers[0];
            settings.set_string('webnote-provider', selected.id);
            customUrlRow.set_sensitive(selected.id === 'custom');
        });

        webnoteGroup.add(providerRow);
        webnoteGroup.add(customUrlRow);

        const webnoteCleanRow = new Adw.SwitchRow({
            title: _('Clean text before opening'),
            subtitle: _('Updates the clipboard with cleaned text so Ctrl+V pastes cleanly'),
        });
        settings.bind('webnote-clean-first', webnoteCleanRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        webnoteGroup.add(webnoteCleanRow);
    }

    _buildDocumentGroup(page, window, settings, index) {
        const prefix = `doc${index}`;
        const group = new Adw.PreferencesGroup({ title: _(`Document ${index}`) });
        page.add(group);

        const enableRow = new Adw.SwitchRow({ title: _('Enable autosave / button save') });
        settings.bind(`${prefix}-enabled`, enableRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(enableRow);

        const pathRow = new Adw.EntryRow({ title: _('File path (.txt)') });
        settings.bind(`${prefix}-path`, pathRow, 'text', Gio.SettingsBindFlags.DEFAULT);

        const browseButton = new Gtk.Button({
            icon_name: 'document-open-symbolic',
            valign: Gtk.Align.CENTER,
            tooltip_text: _('Choose a .txt file'),
        });

        browseButton.connect('clicked', () => {
            const filter = new Gtk.FileFilter();
            filter.set_name(_('Text files (*.txt)'));
            filter.add_pattern('*.txt');
            filter.add_mime_type('text/plain');

            const filterList = new Gio.ListStore({item_type: Gtk.FileFilter});
            filterList.append(filter);

            const dialog = new Gtk.FileDialog({
                title: _(`Select .txt File for Document ${index}`),
                filters: filterList,
                default_filter: filter,
            });

            dialog.open(window, null, (dlg, res) => {
                try {
                    const selectedPath = dlg.open_finish(res)?.get_path();
                    if (selectedPath) {
                        if (selectedPath.toLowerCase().endsWith('.txt')) {
                            settings.set_string(`${prefix}-path`, selectedPath);
                        } else {
                            const alert = new Adw.AlertDialog({
                                heading: _('Invalid File Type'),
                                body: _('Please select a valid .txt file.'),
                            });
                            alert.add_response('ok', _('OK'));
                            alert.present(window);
                        }
                    }
                } catch (e) {}
            });
        });

        pathRow.add_suffix(browseButton);
        group.add(pathRow);
        const saveModeModel = new Gtk.StringList();
        saveModeModel.append(_('Autosave (toggle switch)'));
        saveModeModel.append(_('Button save (one-shot button)'));
        const saveModeRow = new Adw.ComboRow({
            title: _('Save mode'),
            subtitle: _('Autosave keeps a toggle switch in the panel; Button save shows a Save button'),
            model: saveModeModel,
        });
        const saveModes = ['auto', 'button'];
        const curSaveMode = settings.get_string(`doc${index}-save-mode`);
        saveModeRow.set_selected(Math.max(0, saveModes.indexOf(curSaveMode)));
        saveModeRow.connect('notify::selected', () => {
            settings.set_string(`doc${index}-save-mode`, saveModes[saveModeRow.get_selected()] ?? 'auto');
        });
        group.add(saveModeRow);

        const sepModes = ['newline', 'blank', 'timestamp', 'hash-chain', 'custom'];
        const sepModel = new Gtk.StringList();
        sepModel.append(_('Single newline'));
        sepModel.append(_('Blank line'));
        sepModel.append(_('Timestamp header'));
        sepModel.append(_('Hash-chain audit header'));
        sepModel.append(_('Custom separator'));
        const sepModeRow = new Adw.ComboRow({
            title: _('Entry separator'),
            model: sepModel,
        });
        const curSepMode = settings.get_string(`doc${index}-separator-mode`);
        sepModeRow.set_selected(Math.max(0, sepModes.indexOf(curSepMode)));
        const customSepRow = new Adw.EntryRow({
            title: _('Custom separator (use \\n for newline, \\t for tab)'),
        });
        settings.bind(`doc${index}-custom-separator`, customSepRow, 'text', Gio.SettingsBindFlags.DEFAULT);
        customSepRow.set_visible(curSepMode === 'custom');
        sepModeRow.connect('notify::selected', () => {
            const sel = sepModes[sepModeRow.get_selected()] ?? 'newline';
            settings.set_string(`doc${index}-separator-mode`, sel);
            customSepRow.set_visible(sel === 'custom');
        });
        group.add(sepModeRow);
        group.add(customSepRow);


        const modeRow = new Adw.SwitchRow({
            title: _('Prepend to top of file'),
            subtitle: _('Off: Append to end of file  |  On: Prepend to beginning of file'),
        });
        settings.bind(`${prefix}-prepend`, modeRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        const syncPrependSensitivity = () => {
            const isHashChain = settings.get_string(`doc${index}-separator-mode`) === 'hash-chain';
            modeRow.set_sensitive(!isHashChain);
            modeRow.set_subtitle(isHashChain
                ? _('Disabled in Hash-chained (Blockchain) mode — entries always append chronologically')
                : _('Off: Append to end of file  |  On: Prepend to beginning of file'));
        };
        syncPrependSensitivity();
        settings.connect(`changed::doc${index}-separator-mode`, syncPrependSensitivity);
        group.add(modeRow);
    }

    _buildEncryptionGroup(page, settings) {
        const group = new Adw.PreferencesGroup({
            title: _('Symmetric GPG Encryption'),
            description: _('Adds an Encrypt / Decrypt control to the top-bar menu using AES256 over GPG --passphrase-fd.'),
        });
        page.add(group);

        const enableRow = new Adw.SwitchRow({
            title: _('Enable symmetric GPG encryption'),
            subtitle: _('Hidden from the menu when disabled'),
        });
        settings.bind('encryption-enabled', enableRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(enableRow);

        const modes = ['prompt', 'session', 'keyring'];
        const modeList = new Gtk.StringList();
        modeList.append(_('Ask every time (inline entry)'));
        modeList.append(_('Cache in memory for GNOME session'));
        modeList.append(_('Store in GNOME Keyring'));

        const modeRow = new Adw.ComboRow({
            title: _('Passphrase handling'),
            model: modeList,
        });
        modeRow.set_selected(Math.max(0, modes.indexOf(settings.get_string('encryption-passphrase-mode'))));
        group.add(modeRow);

        const keyringRow = new Adw.PasswordEntryRow({
            title: _('Keyring passphrase'),
        });
        try {
            const existing = Secret.password_lookup_sync(CLC_SECRET_SCHEMA, { slot: 'default' }, null);
            if (existing)
                keyringRow.set_text(existing);
        } catch (e) {}

        keyringRow.connect('changed', () => {
            const val = keyringRow.get_text();
            try {
                if (val) {
                    Secret.password_store_sync(
                        CLC_SECRET_SCHEMA,
                        { slot: 'default' },
                        Secret.COLLECTION_DEFAULT,
                        'Clipboard Line Cleaner GPG Passphrase',
                        val,
                        null
                    );
                } else {
                    Secret.password_clear_sync(CLC_SECRET_SCHEMA, { slot: 'default' }, null);
                }
            } catch (e) {
                console.error('Failed to update GNOME Keyring:', e);
            }
        });
        group.add(keyringRow);

        const syncVisibility = () => {
            const enabled = settings.get_boolean('encryption-enabled');
            const mode = modes[modeRow.get_selected()] || 'prompt';
            modeRow.set_sensitive(enabled);
            keyringRow.set_visible(enabled && mode === 'keyring');
        };

        modeRow.connect('notify::selected', () => {
            const mode = modes[modeRow.get_selected()] || 'prompt';
            settings.set_string('encryption-passphrase-mode', mode);
            syncVisibility();
        });
        settings.connect('changed::encryption-enabled', syncVisibility);
        syncVisibility();
    }
}
