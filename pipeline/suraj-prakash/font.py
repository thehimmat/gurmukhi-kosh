"""The two fonts of the Rara Sahib typed Suraj Prakash -> Unicode Gurmukhi.

Isher is an Identity-H font, so its text layer holds glyph ids (shown as Hangul: U+AC00 + id - 4);
ShriAngad/SriAngad are ASCII layouts. Both go to one set of typed codes (ascii_of), then to Unicode
with each letter's marks in canonical order (convert). Every code was checked against the printed
page. Easy to get wrong: ੴ is three codes (glyphs 260 and 263, and Angad @); glyph 305 and Angad L
are the one-glyph ਨੂੰ; Angad À is a bindi; Isher < is a question mark; „ and ‟ are note marks.
"""

import re

GID = {
    275: "a",
    276: "E",
    277: "A",
    278: "e",
    279: "s",
    280: "S",
    281: "h",
    282: "k",
    283: "K",
    284: "Þ",
    285: "g",
    286: "ß",
    287: "G",
    288: "ù",
    289: "c",
    290: "C",
    291: "j",
    292: "Z",
    293: "J",
    294: "ø",
    295: "t",
    296: "T",
    297: "f",
    298: "F",
    299: "N",
    300: "q",
    301: "Q",
    302: "d",
    303: "D",
    304: "n",
    305: "L",
    306: "p",
    307: "P",
    308: "ã",
    309: "b",
    310: "B",
    311: "m",
    312: "X",
    313: "Î",
    314: "r",
    315: "l",
    317: "v",
    318: "V",
    319: "w",
    320: "W",
    323: "i",
    324: "I",
    325: "u",
    326: "U",
    327: "y",
    328: "Y",
    329: "o",
    330: "O",
    331: "z",
    335: "z",
    336: "M",
    337: "M",
    338: "x",
    339: "x",
    342: "Ä",
    343: "H",
    345: "ö",
    346: "ç",
    347: "Ã",
    348: "Ñ",
    349: "œ",
    350: "Â",
    351: "Î",
    352: "R",
    353: "R",
    355: "Í",
    356: "æ",
    358: "sÄ",
    370: "ì",
    11: "।",
    12: "॥",
    10: ":",
    7: "ਃ",
    260: "ੴ",
    263: "ੴ",
    264: "",
    274: "",
    4: "",
    5: "",
    6: "",
    8: "*",
}
for g in range(249, 259):
    GID[g] = str(g - 249)
CONS = dict(
    zip(
        "aAeshkKgGùcCjJøtTfFNqQdDnpPbBmXrlvVSZÞßãE|\\&^",
        [
            "ੳ",
            "ਅ",
            "ੲ",
            "ਸ",
            "ਹ",
            "ਕ",
            "ਖ",
            "ਗ",
            "ਘ",
            "ਙ",
            "ਚ",
            "ਛ",
            "ਜ",
            "ਝ",
            "ਞ",
            "ਟ",
            "ਠ",
            "ਡ",
            "ਢ",
            "ਣ",
            "ਤ",
            "ਥ",
            "ਦ",
            "ਧ",
            "ਨ",
            "ਪ",
            "ਫ",
            "ਬ",
            "ਭ",
            "ਮ",
            "ਯ",
            "ਰ",
            "ਲ",
            "ਵ",
            "ੜ",
            "ਸ਼",
            "ਜ਼",
            "ਖ਼",
            "ਗ਼",
            "ਫ਼",
            "ਓ",
            "ਙ",
            "ਞ",
            "ਫ਼",
            "ਖ਼",
        ],
    )
)
SUB = {
    "R": "੍ਰ",
    "H": "੍ਹ",
    "Í": "੍ਵ",
    "Î": "੍ਯ",
    "Ã": "੍ਟ",
    "œ": "੍ਤ",
    "ç": "੍ਚ",
    "Ñ": "੍ਠ",
    "Â": "੍ਨ",
    "ì": "੍ਮ",
    "Å": "੍ਧ",
    "ö": "੍ਰ",
    "Ä": "੍",
    "æ": "਼",
}
SIGN = {
    "w": "ਾ",
    "W": "ਾਂ",
    "i": "ਿ",
    "I": "ੀ",
    "u": "ੁ",
    "ü": "ੁ",
    "U": "ੂ",
    "Á": "ੂ",
    "y": "ੇ",
    "Y": "ੈ",
    "o": "ੋ",
    "O": "ੌ",
    "M": "ੰ",
    "û": "ੰ",
    "x": "ਂ",
    "À": "ਂ",
    "z": "ੱ",
    "Ü": "ੱ",
    "`": "ੱ",
}
MARK = set("¹²³¼½£†‡„‟¢*")
OTHER = {"L": "ਨੂੰ", "―": "‘", "‖": "’", "[": "।", "]": "॥", "ï": "[", "ð": "]", "Ø": "", "¶": "", "\uf020": "", "\uf025": ""}
DIG = str.maketrans("0123456789", "੦੧੨੩੪੫੬੭੮੯")
IND = {
    ("ੳ", "ੁ"): "ਉ",
    ("ੳ", "ੂ"): "ਊ",
    ("ੳ", "ੋ"): "ਓ",
    ("ਅ", "ਾ"): "ਆ",
    ("ਅ", "ੈ"): "ਐ",
    ("ਅ", "ੌ"): "ਔ",
    ("ੲ", "ਿ"): "ਇ",
    ("ੲ", "ੀ"): "ਈ",
    ("ੲ", "ੇ"): "ਏ",
}
stats = {}


def bump(k, x):
    stats.setdefault(k, {})
    stats[k][x] = stats[k].get(x, 0) + 1


def ascii_of(t, font):
    if font == "Isher":
        o = []
        for ch in t:
            c = ord(ch)
            if 0xAC00 <= c < 0xD7A4:
                g = c - 0xAC00 + 4
                if g not in GID:
                    bump("unmapped", g)
                o.append(GID.get(g, ""))
            elif ch == "<":
                o.append("?")
            elif ch == "[":
                o.append("⟦")
            elif ch == "]":
                o.append("⟧")
            else:
                o.append(ch)
        return "".join(o)
    t = t.replace("@", "ੴ")
    return t.translate(str.maketrans("aA", "Aa"))  # Angad types a for ਅ, Isher's codes for ੳ


TYPO = {"ਸਤੁਗਰ": "ਸਤਿਗੁਰ", "ਸਤਗੁਿਰ": "ਸਤਿਗੁਰ", "ਹਰਗੋਬਿੰਦ": "ਹਰਿਗੋਬਿੰਦ"}


def convert(s, keep_marks=False):
    """typed codes -> Unicode with each cluster's marks in canonical order"""
    out = []
    i = 0
    n = len(s)
    pend = ""
    base = None
    nuk = ""
    sub = ""
    vow = []
    nas = ""
    add = ""

    def flush():
        nonlocal base, nuk, sub, vow, nas, add
        if base is None:
            return
        v = []
        for x in vow:
            if x not in v:
                v.append(x)
        if len(v) > 1:
            if set(v) == {"ੋ", "ੁ"}:
                v = ["ੋ", "ੁ"]
            else:
                bump("multivowel", base + sub + "".join(v))
                S = set(v)
                if "ਿ" in S and len(S) == 2:
                    v = [x for x in v if x != "ਿ"]
                elif S == {"ੇ", "ੈ"}:
                    v = ["ੈ"]
                elif S == {"ੋ", "ੌ"}:
                    v = ["ੌ"]
                elif S == {"ੁ", "ੂ"}:
                    v = ["ੁ"] if sub and base == "ਸ਼" else ["ੂ"]
                elif S == {"ੋ", "ੂ"}:
                    v = ["ੂ"]
                elif "ੀ" in S:
                    v = ["ੀ"]
                else:
                    v = v[-1:]
        b = base
        vv = "".join(v)
        if v and (b, v[0]) in IND and not sub:
            b = IND[(b, v[0])]
            vv = "".join(v[1:])
        elif b in "ੳੲ" and not v:
            bump("bare", b)
        out.append(b + nuk + sub + vv + nas + add)
        base = None
        nuk = sub = nas = add = ""
        vow = []

    while i < n:
        ch = s[i]
        i += 1
        if ch in MARK:
            if keep_marks:
                flush()
                out.append(ch)
            continue
        if ch == "i":
            flush()
            pend = "ਿ"
            continue
        if ch in CONS:
            flush()
            base = CONS[ch]
            if pend:
                vow.append(pend)
                pend = ""
            continue
        if ch in SUB:
            if base is None:
                bump("orphan", ch)
                continue
            if ch == "Î" and "ਾ" in vow:
                flush()
                base = "ਯ"
                continue
            x = SUB[ch]
            if ch == "æ":
                nuk = "਼" if "਼" not in base else ""
            else:
                if ch == "ö" and base in ("ਖ਼", "ਖ"):
                    x = "੍ਕ"
                sub += x
            continue
        if ch in SIGN:
            if base is None:
                bump("orphan", ch)
                continue
            x = SIGN[ch]
            for y in x:
                if y in "ੰਂ":
                    nas = nas or y
                elif y == "ੱ":
                    add = "ੱ"
                else:
                    vow.append(y)
            continue
        if ch == "ਃ":
            flush()
            out.append("ਃ")
            continue
        if pend:
            bump("straysihari", s[max(0, i - 6) : i + 4])
            pend = ""
        if ch == "Ø":
            continue
        flush()
        out.append(OTHER.get(ch, ch.translate(DIG)))
    flush()
    r = "".join(out).replace("⟦", "[").replace("⟧", "]")
    return re.sub(r"\s+", " ", r)
