"""Compare convert.js with the layouts installed on this system (needs libxkbcommon)."""
import ctypes, re, pathlib
x = ctypes.CDLL('libxkbcommon.so.0')
P = ctypes.c_void_p
class Names(ctypes.Structure):
    _fields_ = [(n, ctypes.c_char_p) for n in ('rules', 'model', 'layout', 'variant', 'options')]
x.xkb_context_new.restype = x.xkb_keymap_new_from_names.restype = P
x.xkb_keymap_new_from_names.argtypes = [P, ctypes.POINTER(Names), ctypes.c_int]
x.xkb_keymap_key_get_syms_by_level.argtypes = [P, ctypes.c_uint32, ctypes.c_uint32, ctypes.c_uint32, ctypes.POINTER(ctypes.POINTER(ctypes.c_uint32))]
x.xkb_keysym_to_utf32.restype = ctypes.c_uint32
km = x.xkb_keymap_new_from_names(x.xkb_context_new(0), ctypes.byref(Names(b'evdev', b'pc105', b'us,ara', b',', b'')), 0)
def char(code, layout, level):
    s = ctypes.POINTER(ctypes.c_uint32)()
    return chr(x.xkb_keysym_to_utf32(s[0])) if x.xkb_keymap_key_get_syms_by_level(km, code, layout, level, ctypes.byref(s)) else ''
want = {char(c, 0, l): char(c, 1, l) for l in (0, 1) for r in ((49, 49), (10, 21), (24, 35), (38, 48), (51, 61)) for c in range(r[0], r[1] + 1)}
src = pathlib.Path(__file__).parent.parent / 'convert.js'
got = {}
for us, ara in re.findall(r"^    \['(.*)', '(.*)'\],$", src.read_text(), re.M):
    un = lambda s: re.sub(r'\\(u[0-9a-f]{4}|.)', lambda m: chr(int(m[1][1:], 16)) if len(m[1]) == 5 else m[1], s)
    us, ara = un(us), un(ara)
    assert len(us) == len(ara), (us, ara)
    got.update(zip(us, ara))
bad = {k: (got.get(k), want.get(k)) for k in want.keys() | got.keys() if got.get(k) != want.get(k)}
print(len(want), 'keys,', 'all match' if not bad else bad)
raise SystemExit(bool(bad))
