// SPDX-License-Identifier: GPL-2.0-or-later
import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const KEY = 'fix-selected-layout';
const SUGGESTED = '<Super>z';

export default class LayoutFixPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage();
        window.add(page);
        const group = new Adw.PreferencesGroup();
        page.add(group);

        const row = new Adw.ActionRow({title: 'Fix the selected text'});
        const label = new Gtk.ShortcutLabel({
            disabled_text: 'Not set',
            valign: Gtk.Align.CENTER,
        });
        const change = new Gtk.Button({label: 'Change…', valign: Gtk.Align.CENTER});
        change.connect('clicked', () => this._capture(window, settings));
        row.add_suffix(label);
        row.add_suffix(change);
        row.activatable_widget = change;
        group.add(row);

        const suggestion = new Adw.ActionRow({title: 'Use Super+Z'});
        const use = new Gtk.Button({label: 'Use', valign: Gtk.Align.CENTER});
        use.connect('clicked', () => settings.set_strv(KEY, [SUGGESTED]));
        suggestion.add_suffix(use);
        suggestion.activatable_widget = use;
        group.add(suggestion);

        const update = () => {
            const [accel = ''] = settings.get_strv(KEY);
            label.accelerator = accel;
            use.sensitive = accel !== SUGGESTED;
        };
        const updateId = settings.connect(`changed::${KEY}`, update);
        window.connect('close-request', () => {
            settings.disconnect(updateId);
            return false;
        });
        update();

        const layout = new Adw.SwitchRow({
            title: 'Switch the keyboard layout too',
            subtitle: 'Continue typing in the language of the fixed text',
        });
        settings.bind('switch-layout', layout, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(layout);
    }

    _capture(window, settings) {
        const dialog = new Adw.AlertDialog({
            heading: 'Set Shortcut',
            body: 'Press the new shortcut, Backspace to remove it, or Esc to cancel.',
        });
        dialog.add_response('cancel', 'Cancel');

        const keys = new Gtk.EventControllerKey({
            propagation_phase: Gtk.PropagationPhase.CAPTURE,
        });
        keys.connect('key-pressed', (_c, keyval, keycode, state) => {
            const mask = state & Gtk.accelerator_get_default_mod_mask();
            if (mask === 0 && keyval === Gdk.KEY_Escape) {
                dialog.close();
            } else if (mask === 0 && keyval === Gdk.KEY_BackSpace) {
                settings.set_strv(KEY, []);
                dialog.close();
            } else if ((mask & ~Gdk.ModifierType.SHIFT_MASK) !== 0 &&
                Gtk.accelerator_valid(keyval, mask)) {
                settings.set_strv(KEY,
                    [Gtk.accelerator_name_with_keycode(null, keyval, keycode, mask)]);
                dialog.close();
            }
            return Gdk.EVENT_STOP;
        });
        dialog.add_controller(keys);
        dialog.present(window);
    }
}
