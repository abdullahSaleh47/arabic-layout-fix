// SPDX-License-Identifier: GPL-2.0-or-later
// The same physical keys on the "us" and "ara" layouts of xkeyboard-config.
// Both strings of a pair list the keys in the same order.
const KEYS = [
    ['`1234567890-=', 'ذ1234567890-='],
    ['~!@#$%^&*()_+', '\u0651!@#$%^&*)(_+'],
    ['qwertyuiop[]\\', 'ضصثقفغعهخحجد\\'],
    ['QWERTYUIOP{}|', '\u064e\u064b\u064f\u064c\ufef9إ`÷×؛<>|'],
    ['asdfghjkl;\'', 'شسيبلاتنمكط'],
    ['ASDFGHJKL:"', '\u0650\u064d][\ufef7أـ،/:"'],
    ['zxcvbnm,./', 'ئءؤر\ufefbىةوزظ'],
    ['ZXCVBNM<>?', '~\u0652}{\ufef5آ\',.؟'],
];

// Keys that type two letters. The layout sends them as one ligature character,
// but plain letters are what search and spell checking expect.
const LIGATURES = {
    '\ufefb': 'لا',
    '\ufef7': 'لأ',
    '\ufef9': 'لإ',
    '\ufef5': 'لآ',
};

const toArabic = new Map();
const toEnglish = new Map();
for (const [us, ara] of KEYS) {
    [...us].forEach((key, i) => {
        toArabic.set(key, LIGATURES[ara[i]] ?? ara[i]);
        toEnglish.set(ara[i], key);
    });
}

const count = (text, regex) => text.match(regex)?.length ?? 0;

/**
 * Retype text as if the other keyboard layout had been active.
 *
 * @param {string} text - what was typed
 * @returns {?{text: string, layout: string}} the fixed text and the xkb layout
 *   it belongs to, or null when there are no letters to go by
 */
export function convert(text) {
    const arabic = count(text, /\p{Script=Arabic}/gu);
    const latin = count(text, /[a-z]/gi);
    if (arabic === 0 && latin === 0)
        return null;

    if (arabic >= latin)
        return {text: map(text, toEnglish), layout: 'us'};

    // Only capitals means Caps Lock was on, which Arabic letters ignore.
    if (latin > 2 && !/[a-z]/.test(text))
        text = text.toLowerCase();
    return {text: map(text, toArabic), layout: 'ara'};
}

function map(text, table) {
    return [...text].map(c => table.get(c) ?? c).join('');
}
