# Arabic Layout Fix

Typed a whole sentence with the wrong keyboard layout? Select it and press your shortcut. This GNOME Shell extension retypes it in Arabic or English, right where it is.

| You typed | You get |
| --- | --- |
| `hgsghl ugd;l` | السلام عليكم |
| `اثممخ صخقمي` | hello world |

## Features

- Works both ways, and finds the direction by itself
- Switches the keyboard to the right layout, so you can keep typing (can be turned off)
- Puts back what was on the clipboard
- Understands text typed with Caps Lock on

![Before and after](docs/screenshot.png)

## Requirements

GNOME Shell 50, with the standard Arabic (`ara`) and English (US) layouts. Tested on Ubuntu 26.04 with Wayland.

## Install

Download the latest release and install it:

```bash
wget -O arabic-layout-fix.zip https://github.com/abdullahSaleh47/arabic-layout-fix/releases/latest/download/arabic-layout-fix.zip
gnome-extensions install --force arabic-layout-fix.zip
```

Log out and back in, then enable it:

```bash
gnome-extensions enable layout-fix@abdullahSaleh47.github.io
```

### Choose a shortcut

There is no default shortcut. Open the settings and choose one, or press **Use** next to *Use Super+Z*:

```bash
gnome-extensions prefs layout-fix@abdullahSaleh47.github.io
```

### Build from source

```bash
git clone https://github.com/abdullahSaleh47/arabic-layout-fix.git
cd arabic-layout-fix
./build.sh
gnome-extensions install --force layout-fix@abdullahSaleh47.github.io.shell-extension.zip
```

Then log out and enable it as above.

## Good to know

- **Terminals** can't replace selected text, so the fixed text is copied instead. Paste it with <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd>. Terminals inside other apps, such as VS Code, are not recognised.
- **Clipboard:** the extension copies and pastes for you, so clipboard history tools will list both texts. Formatted text that was on the clipboard comes back as plain text. A password marked with `x-kde-passwordManagerHint` is not put back.
- **"لا"** written as two letters becomes `gh`. Typed with the <kbd>B</kbd> key it is a single character, and becomes `b`.
- **Privacy:** nothing is saved or sent over the network.

## Tests

```bash
gjs -m tests/convert.test.js
python3 tests/check_xkb.py
```

## License

[GPL-2.0-or-later](LICENSE)
