// SPDX-License-Identifier: GPL-2.0-or-later
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {getInputSourceManager} from 'resource:///org/gnome/shell/ui/status/keyboard.js';

import {convert} from './convert.js';

// evdev key codes: physical keys, so this also works on the Arabic layout.
const KEY_LEFTCTRL = 29;
const KEY_LEFTSHIFT = 42;
const KEY_C = 46;
const KEY_V = 47;

const CLIPBOARD = St.ClipboardType.CLIPBOARD;
const MODIFIERS = Clutter.ModifierType.SHIFT_MASK | Clutter.ModifierType.CONTROL_MASK |
    Clutter.ModifierType.MOD1_MASK | Clutter.ModifierType.MOD4_MASK |
    Clutter.ModifierType.SUPER_MASK;

const RELEASE_TIMEOUT = 2000;
const COPY_TIMEOUT = 600;
// Long enough for slow apps to read the clipboard before it is put back.
const RESTORE_DELAY = 800;

// Terminals use Ctrl+Shift+C, and pasting there cannot replace the selection.
const TERMINAL = /ptyxis|terminal|console|kgx|konsole|tilix|terminator|alacritty|kitty|ghostty|wezterm|foot|xterm/i;
// Password managers set this so clipboard tools skip the content.
const SECRET_TYPE = 'x-kde-passwordManagerHint';
// What to put back, best first. Copied files also offer their paths as text.
const KEEP_TYPES = ['x-special/gnome-copied-files', 'text/plain;charset=utf-8',
    'UTF8_STRING', 'text/plain', 'image/png', 'image/jpeg', 'image/bmp', 'image/webp'];

export default class LayoutFixExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._clipboard = St.Clipboard.get_default();
        this._selection = global.display.get_selection();
        this._timers = new Set();
        this._ownerId = 0;
        this._busy = false;

        const seat = global.stage.context.get_backend().get_default_seat();
        this._keyboard = seat.create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);

        Main.wm.addKeybinding('fix-selected-layout', this._settings,
            Meta.KeyBindingFlags.IGNORE_AUTOREPEAT, Shell.ActionMode.NORMAL,
            () => this._fix().catch(e => console.error(`layout-fix: ${e}`)));

        this._showHint();
    }

    disable() {
        Main.wm.removeKeybinding('fix-selected-layout');
        // Whatever _fix() was waiting for never comes, so it stops there.
        this._timers.forEach(id => GLib.source_remove(id));
        this._timers = null;
        this._stopWatching();
        this._keyboard = null;
        this._selection = null;
        this._clipboard = null;
        this._settings = null;
    }

    // There is no default shortcut, so say once where to set it.
    _showHint() {
        if (this._settings.get_boolean('hint-shown') ||
            this._settings.get_strv('fix-selected-layout').length > 0)
            return;
        this._settings.set_boolean('hint-shown', true);
        Main.notify(this.metadata.name, 'Choose a shortcut in the extension settings to use it.');
    }

    async _fix() {
        const win = global.display.focus_window;
        if (this._busy || !win)
            return;
        this._busy = true;
        try {
            await this._fixWindow(win);
        } finally {
            this._busy = false;
        }
    }

    async _fixWindow(win) {
        // While Super is still held the app would see Super+Ctrl+C.
        if (!await this._modifiersReleased())
            return;

        const terminal = TERMINAL.test(`${win.get_wm_class()} ${win.get_gtk_application_id()}`);
        const before = await this._saveClipboard();
        if (!this._settings)
            return;

        const copied = this._nextCopy();
        this._press(terminal ? [KEY_LEFTCTRL, KEY_LEFTSHIFT, KEY_C] : [KEY_LEFTCTRL, KEY_C]);
        let text = await copied && await this._getText();
        if (!this._settings)
            return;
        // Selecting a full terminal line includes its newline, which would run
        // the command when pasted.
        if (terminal)
            text = text && text.trimEnd();

        // With nothing selected, code editors copy the whole line. Pasting that
        // would add a second line instead of replacing the first.
        const wholeLine = text && /^[^\n]*\r?\n$/.test(text);
        const fixed = text && !wholeLine ? convert(text) : null;
        if (!fixed || global.display.focus_window !== win) {
            if (text)
                this._restore(before);
            if (!fixed)
                this._tell('Select the text to fix first');
            return;
        }

        this._clipboard.set_text(CLIPBOARD, fixed.text);
        if (this._settings.get_boolean('switch-layout'))
            this._switchLayout(fixed.layout);
        if (terminal) {
            this._tell('Fixed text copied, paste it with Ctrl+Shift+V');
            return;
        }

        this._press([KEY_LEFTCTRL, KEY_V]);
        await this._sleep(RESTORE_DELAY);
        // Leave the clipboard alone if something else was copied meanwhile.
        if (await this._getText() === fixed.text && this._settings)
            this._restore(before);
    }

    _tell(message) {
        const icon = Gio.ThemedIcon.new('input-keyboard-symbolic');
        Main.osdWindowManager.showAll(icon, message, null, null);
    }

    _sleep(ms) {
        return new Promise(resolve => {
            const id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
                this._timers.delete(id);
                resolve();
                return GLib.SOURCE_REMOVE;
            });
            this._timers.add(id);
        });
    }

    async _modifiersReleased() {
        for (let waited = 0; waited < RELEASE_TIMEOUT; waited += 20) {
            if ((global.get_pointer()[2] & MODIFIERS) === 0)
                return true;
            await this._sleep(20);
        }
        return false;
    }

    /** Resolves to whether an app put something on the clipboard in time. */
    _nextCopy() {
        return new Promise(resolve => {
            this._stopWatching();
            const id = this._selection.connect('owner-changed', (_s, type, source) => {
                if (type !== Meta.SelectionType.SELECTION_CLIPBOARD || !source)
                    return;
                this._stopWatching();
                resolve(true);
            });
            this._ownerId = id;
            this._sleep(COPY_TIMEOUT).then(() => {
                // A later run may be watching by now.
                if (this._ownerId === id)
                    this._stopWatching();
                resolve(false);
            });
        });
    }

    _stopWatching() {
        if (this._ownerId)
            this._selection.disconnect(this._ownerId);
        this._ownerId = 0;
    }

    _getText() {
        return new Promise(resolve =>
            this._clipboard.get_text(CLIPBOARD, (_c, text) => resolve(text)));
    }

    _saveClipboard() {
        const types = this._clipboard.get_mimetypes(CLIPBOARD);
        const mime = KEEP_TYPES.find(t => types.includes(t));
        // Putting a password back would lose the hint that keeps it private.
        if (!mime || types.includes(SECRET_TYPE))
            return null;
        return new Promise(resolve => {
            this._clipboard.get_content(CLIPBOARD, mime, (_c, bytes) => {
                // The shell frees its bytes after this callback, so keep a copy.
                resolve(bytes?.get_size() ? {mime, bytes: new GLib.Bytes(bytes.toArray())} : null);
            });
        });
    }

    _restore(saved) {
        if (!saved)
            return;
        if (saved.mime.startsWith('text/plain') || saved.mime === 'UTF8_STRING')
            this._clipboard.set_text(CLIPBOARD, new TextDecoder().decode(saved.bytes.toArray()));
        else
            this._clipboard.set_content(CLIPBOARD, saved.mime, saved.bytes);
    }

    _switchLayout(layout) {
        const sources = Object.values(getInputSourceManager().inputSources);
        // Ids look like "ara" or "us+intl". Any other Latin layout stands in for "us".
        const isArabic = s => s.id.split('+')[0] === 'ara';
        const source = layout === 'ara'
            ? sources.find(isArabic)
            : sources.find(s => s.id.split('+')[0] === 'us') ?? sources.find(s => !isArabic(s));
        source?.activate(false);
    }

    _press(keys) {
        let time = GLib.get_monotonic_time();
        for (const key of keys)
            this._keyboard.notify_key(time++, key, Clutter.KeyState.PRESSED);
        for (const key of keys.toReversed())
            this._keyboard.notify_key(time++, key, Clutter.KeyState.RELEASED);
    }
}
