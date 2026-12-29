// Run: gjs -m tests/convert.test.js
import {convert} from '../convert.js';
import System from 'system';

let failed = 0;
function check(input, text, layout) {
    const got = convert(input);
    const ok = text === null ? got === null : got?.text === text && got.layout === layout;
    if (!ok)
        failed++;
    print(`${ok ? 'ok  ' : 'FAIL'} ${input} -> ${got?.text}`);
}
check('hgsghl ugd;l', 'السلام عليكم', 'ara');
check('HGSGHL UGD;L', 'السلام عليكم', 'ara');
check('lvpfh', 'مرحبا', 'ara');
check(';dt phg; hgd,l?', 'كيف حالك اليوم؟', 'ara');
check('Hpl]', 'أحمد', 'ara');
check('bfHs', 'لابأس', 'ara');
check('اثممخ صخقمي', 'hello world', 'us');
check('شﻻخعف', 'about', 'us');
check('line hgsghl\n123', 'مهىث السلام\n123', 'ara');
check('123 - 45', null);
// Every English key survives a round trip, apart from the four two-letter keys.
const keys = '`1234567890-=~!@#$%^&*()_+qwertyuiop[]\\QWERYUIOP{}|asdfghjkl;\'ASDFHJKL:"zxcvnm,./ZXCVNM<>?';
check(convert(keys).text, keys, 'us');
System.exit(failed ? 1 : 0);
