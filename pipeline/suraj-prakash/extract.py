"""Extract the Suraj Prakash (Nanak Prakash + Gur Pratap Suraj Granth) from the Rara Sahib typed PDF.

    python3 pipeline/suraj-prakash/extract.py <Suraj Granth.pdf> <outdir>

Needs pymupdf. Writes, none of it committed (README.md, Rights):
  master.jsonl          one aṇshū per line: its items in reading order, text and commentary typed apart
  report.json           numbering breaks, verses restored from quotation type, dandas supplied
  text-only.txt         the Suraj Prakash alone
  with-commentary.txt   the same with Bhai Vir Singh's commentary, each line indented and marked ("»")
  out/suraj-prakash-teeka/pages/NNNN.json   both, in scan-text-layer's format, for /admin/scans

The edition sets each kind of text in its own size and colour: verse 16 pt black, chhand labels red,
headings and colophons maroon, quoted Gurbani navy 14 pt, commentary green or 14 pt black. kind_of
reads those; nothing is told apart by its wording except the cases tidy() names.
"""

import collections
import json
import os
import re
import sys
from multiprocessing import Pool

import pymupdf

from font import MARK, ascii_of, convert

SECTIONS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "structure.json")))
R = {}


def read_pages(args):
    """page -> [(bbox, spans)], spans as (text, font, size, x0, x1, colour)"""
    pdf, pages = args
    doc = pymupdf.open(pdf)
    out = {}
    for p in pages:
        out[p] = [
            (l["bbox"], [(s["text"], s["font"], round(s["size"], 1), s["bbox"][0], s["bbox"][2], s["color"]) for s in l["spans"]])
            for b in doc[p - 1].get_text("dict")["blocks"]
            for l in b.get("lines", [])
        ]
    return out


D2 = str.maketrans("੦੧੨੩੪੫੬੭੮੯", "0123456789")


def kind_of(z, co):
    """what a span is, from its size and colour"""
    z = round(z)
    c = "%06x" % co
    if z >= 20:
        return "title"
    if z in (16, 17) and c in ("000000",):
        return "v"
    if c == "ff0000" and z in (14, 15):
        return "label"
    if c == "800000" and z in (14, 15, 16):
        return "head"
    if c in ("000080",) and z in (14, 16):
        return "quote"
    if c == "000080":
        return "note"
    if c == "0000ff":
        return "nav"
    if z <= 11:
        return "note" if c == "008000" else "small"
    return "note"


def rows(p):
    """page -> rows top to bottom; each row a list of (class, x, text-code)"""
    items = []
    for bb, sp in R[p]:
        if bb[1] < 38 or bb[1] > 745:
            continue
        base = bb[3]
        run = []
        for t, f, z, x0, x1, co in sp:
            if not t:
                continue
            if f.startswith(("Times", "Arial")):
                a = t if t.strip() else " "
                if all(ch in MARK or ch == " " for ch in a):
                    c = None
                else:
                    c = "latin"
            else:
                a = ascii_of(t, f)
                c = kind_of(z, co) if t.strip() else None
                if all(ch in MARK or ch in " " for ch in a):
                    c = None
            if f == "Isher" and t[0] == "," and round(z) >= 20:
                a = "ੴ " + a[1:]
            run.append([c, x0, a, f])
        # class-less pieces (spaces, note marks) join the piece before them (or after, at the start)
        prev = None
        for r in run:
            if r[0] is None:
                r[0] = prev
            else:
                prev = r[0]
        nxt = None
        for r in reversed(run):
            if r[0] is None:
                r[0] = nxt
            else:
                nxt = r[0]
        cur = None
        for c, x, a, f in run:
            if c is None:
                continue
            if cur and cur[0] == c:
                cur[2] += a
            else:
                cur = [c, x, a]
                items.append((base, x, cur, bb[1]))
    items.sort(key=lambda t: (t[0], t[1]))
    out = []
    for base, x, cur, y0 in items:
        if out and abs(out[-1][0] - base) <= 7 and (x >= 300 or cur[0] != "note" or out[-1][0] == base):
            out[-1][1].append((x, cur))
        else:
            out.append([base, [(x, cur)]])
    res = []
    for base, cs in out:
        cs.sort(key=lambda t: t[0])
        m = []
        for x, (c, _, a) in cs:
            if m and m[-1][0] == c and not (c == "note" and x >= 300 and m[-1][1] < 300):
                m[-1][2] += " " + a
            else:
                m.append([c, x, a])
        res.append((base, [(c, x, (a if c == "latin" else convert(a, True)).strip()) for c, x, a in m]))
    return res


CHH = re.compile(
    "ਦੋਹ|ਚੌ?ਪਈ|ਚੋਪਈ|ਸ੍ਵੈ|ਸਵੈ|ਕਬਿ|ਸੋਰਠ|ਛੰਦ|ਅੜਿ|ਛਪ|ਕੁੰਡਲ|ਬੈਂਤ|ਸਲੋਕ|ਸ਼ਲੋਕ|ਪਉੜੀ|ਪੌੜੀ|ਰੇਖਤਾ|ਝੂਲ|ਤ੍ਰਿਭੰਗੀ|ਤੋਟਕ|ਨਰਾਜ|ਭੁਜੰਗ|ਪੁਨਾ|ਚਉਪਈ|ਕਵਿੱਤ|ਮਾਝ|ਡਿਉਢ|ਫਾਰਸੀ"
)
SPK = re.compile("ਵਾਚ|ਮੁਖ ?ਵਾਕ|ਬਾਚ")
MK = "¹²³¼½£†‡„‟¢*⁴⁵⁶"
SUP = str.maketrans({"¼": "⁴", "½": "⁵", "£": "⁶", "„": "†", "‟": "‡", "¢": "*"})
nomark = lambda t: re.sub(r"\s+", " ", re.sub("[" + re.escape(MK) + "+]", "", t)).strip()
num = lambda x: int(x.translate(D2))
rep = collections.defaultdict(list)


def quotes(t):
    t = re.sub(r"(^|[\s(\-:“‘])'", r"\1‘", t)
    return t.replace("'", "’")


def sections():
    for s in SECTIONS:
        k = s["key"]
        cs = [dict(n=j + 1, pg=pg) for j, pg in enumerate(s["chapters"])]
        rr = [(p, b, r) for p in range(s["start"], s["end"] + 1) for b, r in rows(p)]
        start = []
        at = 0
        for c in cs:
            hit = None
            for j in range(at, len(rr)):
                p, _, r = rr[j]
                if p < c["pg"]:
                    continue
                if p > c["pg"] + 1:
                    break
                t = " ".join(x[2] for x in r if x[0] in ("head", "label", "note", "latin"))
                m = re.match(r"^(?:ਅੰਸੂ?\s*|ਅਧ੍ਯਾਯ\s*)?([੦-੯]+)\s*[.।]?\s*\.?\s*(\[|\S)", t)
                if m and num(m.group(1)) == c["n"] and any(x[0] in ("head", "label") for x in r):
                    hit = j
                    break
            if hit is None:
                rep["nohead"].append((k, c["n"], c["pg"]))
                hit = next(j for j, x in enumerate(rr) if x[0] >= c["pg"] and j >= at)
            start.append(hit)
            at = hit + 1
        # what stands between a heading and the row before it (an invocation) goes with the first chapter
        for q, c in enumerate(cs):
            lo = start[q]
            if q == 0:
                while lo > 0 and rr[lo - 1][0] >= c["pg"]:
                    lo -= 1
            yield k, c, rr[lo : start[q + 1] if q + 1 < len(cs) else len(rr)]


def chapter(k, c, seg):
    """-> ordered items: invocation, label, tuk(v,printed), quote, note, colophon"""
    it = []
    exp = 1
    prn = 0
    buf = ""
    bpg = None
    col = False
    hold = []
    editor = False

    def close(n=None):
        nonlocal buf, exp, bpg, hold, prn
        t = re.sub(r"\s+", " ", buf).strip()
        if t:
            parts = [x.strip() for x in re.findall(r'[^।॥]+(?:[।॥]+(?:[’”"\'\-¹²³⁴⁵⁶†‡*]+(?=\s|$))?)?', t)]
            parts = [x for x in parts if re.search("[\u0a05-\u0a39ੴ]", x)]
            # a danda the printer left out: three lines where the verse has four, or a line closing in ! or ?
            if len(parts) in (1, 3):
                best = None
                for j, x in enumerate(parts):
                    for m in re.finditer("¦", x):
                        l, r_ = x[: m.start()].strip(" ¦"), x[m.end() :].strip(" ¦।॥")
                        if len(l) < 9 or len(r_) < 9 or (len(parts) == 1 and not re.search("[!?][’”'\"]*$", l)):
                            continue
                        d = abs(len(l) - len(r_)) / max(len(l), len(r_))
                        if d < 0.35 and (best is None or d < best[0]):
                            best = (d, j, l, x[m.end() :].strip())
                if best:
                    o_ = [len(y) for z, y in enumerate(parts) if z != best[1]]
                    if len(parts) == 1 or len(best[2]) >= 0.6 * (sum(o_) / len(o_)):
                        parts[best[1] : best[1] + 1] = [best[2], best[3]]
                        rep["split"].append((k, c["n"], bpg))
            for j, x in enumerate(parts):
                x = x.replace("¦", " ")
                x = re.sub(
                    r'\s*[।॥]+\s*([’”"\'\-¹²³⁴⁵⁶†‡*\s]*)$', lambda m: m.group(1).replace(" ", ""), re.sub(r"\s+", " ", x).strip()
                ).strip()
                x = quotes(re.sub(r"(?:(?<=\s)|^)[¹²³⁴⁵⁶†‡*]+(?=\s|$)", "", re.sub(r"(?<=\S)'$", "’", x)).strip())
                x = re.sub(r"\s+", " ", x)
                y = (
                    re.sub(r"(?<![॥੦-੯])[੦-੯]+(?=[ਅ-ੴ])|(?<=\s)[੦-੯](?=\s)", "", nomark(x))
                    if n is None or j < len(parts) - 1
                    else nomark(x)
                )
                it.append(
                    dict(
                        k="tuk",
                        t=re.sub(r"\s+", " ", y).strip(),
                        m=x,
                        pg=bpg,
                        v=exp if n is not None else None,
                        n=n if j == len(parts) - 1 else None,
                    )
                )
        elif n is not None:
            for x in reversed(it):
                if x["k"] == "tuk":
                    x["n"] = n
                    x["v"] = exp
                    break
        if n is not None:
            j = len(it) - 1
            while j >= 0 and it[j]["k"] != "label" and not (it[j]["k"] == "tuk" and it[j]["v"] not in (None, exp)):
                if it[j]["k"] == "tuk":
                    it[j]["v"] = exp
                j -= 1
            grp = [x for x in it if x["k"] == "tuk" and x["v"] == exp]
            pre = [x for x in it if x["k"] == "tuk" and x["v"] == exp - 1]
            if n == prn + 2 and pre and len(grp) == 2 * len(pre):
                h = len(pre)
                for x in grp[h:]:
                    x["v"] = exp + 1
                grp[h - 1]["n"] = n - 1
                grp[h - 1]["added"] = True
                exp += 1
                rep["unmarked"].append((k, c["n"], grp[0]["pg"], n - 1))
            prn = n if n in (prn + 1, prn + 2) else prn + 1
            exp += 1
        buf = ""
        bpg = None
        it.extend(hold)
        hold = []

    for p, base, r in seg:
        for cl, x, t in r:
            t = t.strip()
            if not nomark(t):
                continue
            if cl in ("nav", "small", "latin", "title"):
                continue
            if cl == "note" and re.fullmatch(r"(ਪਿਛਲਾ|ਅਗਲਾ)\s*(ਅੰਸੂ|ਅਧਿਆਇ|ਅਧ੍ਯਾਯ).*|[-–]|<+|>+|ਤਤਕਰਾ.*|ਸੰਖੇਪ ਲਿੰਕ", nomark(t)):
                continue
            if cl == "note" and nomark(t).startswith("ਇਤਿ ਸ੍ਰੀ"):
                cl = "head"
            if cl == "v" and re.match(r"ਇਤਿ (ਸ੍ਰੀ|ਸ਼੍ਰੀ)($| ?ਗੁਰ ?(ਪ੍ਰਤਾਪ|ਪਰਤਾਪ|ਨਾਨਕ ਪ੍ਰਕਾਸ਼))", nomark(t)):
                cl = "head"
            if cl == "label" and re.match(r"^[੦-੯]+\s*[.।]?\s*\[", nomark(t)):
                cl = "head"
            if cl == "head":
                n = nomark(t)
                if (
                    re.match("^ਇਤਿ? ", n)
                    and "ਮੰਗਲ" not in n[:12]
                    or (col and it and it[-1]["k"] == "colophon" and not re.search("॥$", it[-1]["t"]))
                ):
                    close()
                    if it and it[-1]["k"] == "colophon":
                        it[-1]["t"] += " " + n
                    else:
                        it.append(dict(k="colophon", t=n, pg=p))
                    col = True
                else:
                    close()
                    it.append(dict(k="heading", t=n, pg=p))
                continue
            if cl == "label":
                n = nomark(t).strip(" :")
                if not n:
                    continue
                close()
                if SPK.search(n):
                    it.append(dict(k="speaker", t=n.strip(" ॥"), pg=p))
                    editor = False
                elif CHH.search(n) and len(n) < 34:
                    it.append(dict(k="label", t=n.strip(" ॥"), pg=p))
                    editor = False
                else:
                    it.append(dict(k="note", t=n + ":", pg=p, block=True))
                    editor = True
                continue
            if cl == "quote":
                n = nomark(t)
                if "ੴ" in n and not any(z["k"] in ("tuk", "heading") for z in it):
                    it.append(dict(k="invocation", t=n, pg=p))
                    continue
                if SPK.search(n) and len(n) < 24:
                    close()
                    it.append(dict(k="speaker", t=n.strip(" ॥:"), pg=p))
                    editor = False
                    continue
                close()
                it.append(dict(k="note" if editor else "quote", t=n, pg=p, block=editor))
                continue
            if cl == "note":
                side = x >= 300 or any(z[0] == "v" for z in r)
                t2 = quotes(t.translate(SUP))
                tgt = hold if buf else it
                if side:
                    pr = next((z for z in reversed(it + hold) if z["k"] == "note" and z.get("side")), None)
                    if pr and pr["pg"] == p and 0 <= base - pr["b"] <= 24 and not re.search(r"[।\])]$", pr["t"]):
                        pr["t"] += " " + t2
                        pr["b"] = base
                    else:
                        tgt.append(dict(k="note", t=t2, pg=p, side=True, b=base))
                else:
                    editor = True
                    pr = tgt[-1] if tgt else None
                    if pr and pr["k"] == "note" and pr.get("block") and not re.search(r"[।:\]]$", pr["t"]):
                        pr["t"] += " " + t2
                    else:
                        tgt.append(dict(k="note", t=t2, pg=p, block=True))
                continue
            # verse
            editor = False
            if (
                "ੴ" in t
                and not any(z["k"] == "tuk" for z in it)
                and "ਸਤਿ" in t
                or re.match("ੴ ", t)
                or re.match("^ਅਥ ", nomark(t))
                and exp == 1
            ):
                close()
                it.append(dict(k="invocation", t=nomark(t), pg=p))
                continue
            n = re.sub(r"\s+", " ", t.translate(SUP)).strip()
            n = re.sub(r"(?<=[ਁ-ੴ])[੦-੯](?=[\s,])", "", n)
            if bpg is None:
                bpg = p
            while True:
                m = re.search(r'(॥|।)?\s*([੦-੯]+)\s*(॥|।|$)([\s’”"\'\-¹²³⁴⁵⁶†‡*]*)', n)
                if m and (m.group(1) == "॥" or num(m.group(2)) in (exp, prn + 1) and m.end() == len(n)):
                    buf += " " + n[: m.start()] + m.group(4).strip()
                    q = num(m.group(2))
                    if col:
                        rep["extra"].append((k, c["n"], p, q))
                    close(q)
                    n = n[m.end() :].strip()
                    if not n:
                        break
                    bpg = p
                else:
                    break
            if n:
                buf += " " + n + " ¦"
    close()
    return it


def tidy(k, c, it):
    """one heading an aṇshū, and the few passages whose type misleads"""
    out = []
    seen = False
    last = max([j for j, i in enumerate(it) if i["k"] == "colophon"], default=len(it))
    for j, i in enumerate(it):
        t = i["t"]
        if i["k"] == "heading":
            if seen or not re.match("^(ਅੰਸੂ?|ਅਧ੍ਯਾਯ)? ?[੦-੯]+ ?[.।]? ?[.]? ?\\[?", t):
                i.update(k="note", block=True)
            else:
                seen = True
        if i["k"] == "tuk":
            if re.fullmatch("ਵਿੱਪ੍ਰੋਵਾਚ:", t):
                i.update(k="speaker", t=t.strip(":"))
            elif t == "ਪੁਨਾ:":
                i.update(k="label", t="ਪੁਨਾ")
            elif "ਵਾਹਿਗੁਰੂ ਜੀ ਕੀ ਫ" in t and i["v"] is None:
                i["k"] = "invocation"
            elif "ਧੰਨੁ ਸੁ ਮਾਣਸ ਨਾਨਕਾ" in t and i["v"] is None:
                i["k"] = "quote"
            elif (k, c) == ("NP1", 1) and t.startswith("ਮੰਗਲਾ ਚਰਨ, ਨਾਮ"):
                i.update(k="note", block=True)
            elif (k, c) == ("A2", 36) and j > last:
                i.update(k="note", block=True, epilogue=True)
            elif (k, c) == ("A2", 14) and i["v"] and i["v"] > 46:
                i["k"] = "interpolated"
        elif (
            (k, c) == ("A2", 14)
            and i["k"] in ("label", "speaker", "quote")
            and i["pg"] >= 11691
            or (k, c) == ("A2", 14)
            and i["k"] == "label"
            and i["pg"] == 11690
            and any(x["k"] == "interpolated" for x in out)
        ):
            i["k"] = "interpolated"
        elif (k, c) == ("A2", 36) and j > last and i["k"] in ("label", "quote"):
            i.update(k="note", block=True)
        out.append(i)
    return out


PROSE = re.compile(r"(^|\s)(ਹੈ|ਹਨ|ਨੂੰ|ਵਿਚ|ਦੀ|ਦਾ|ਕਰੇਗਾ)([\s।)]|$)")
NUMR = re.compile(r"॥\s*([੦-੯]+)\s*॥")


def rescue(k, c, it):
    """restore verses set as quotations: where the count skips, the block that carries the missing numbers is text"""
    out = []
    prev = 0
    lastpos = 0
    j = 0
    while j < len(it):
        i = it[j]
        if i["k"] == "tuk" and i["n"] is not None:
            n = i["n"]
            if prev + 1 < n <= prev + 13 and not k.startswith("NP"):
                miss = set(range(prev + 1, n))
                # block items set as notes or quotations since the last verse that carry the missing numbers
                span = [q for q in range(lastpos, len(out)) if out[q]["k"] in ("note", "quote") and not out[q].get("side")]
                hits = [q for q in span if {num(x) for x in NUMR.findall(out[q]["t"])} & miss]
                if hits:
                    q = hits[0]
                    while q - 1 >= lastpos:
                        w = out[q - 1]
                        if w.get("side") or w["k"] == "note" and w["t"][0] in "¹†" and PROSE.search(w["t"]):
                            q -= 1
                            continue
                        if w["k"] in ("note", "quote") and len(w["t"]) < 75 and not re.search(r"[:॥]\s*$", w["t"]):
                            q -= 1
                        else:
                            break
                    if (
                        q - 1 >= lastpos
                        and out[q - 1]["k"] == "note"
                        and len(out[q - 1]["t"]) < 20
                        and re.search("ਵਾਕ|ਬਚਨ", out[q - 1]["t"])
                    ):
                        out[q - 1].update(k="speaker", t=out[q - 1]["t"].strip(" ॥:"))
                    new = []
                    for w in out[q : hits[-1] + 1]:
                        if w.get("side") or w["k"] not in ("note", "quote") or w["t"][0] in "¹†" and PROSE.search(w["t"]):
                            new.append(w)
                            continue
                        t = w["t"]
                        tail = re.search(r"॥\s*([¹†‡*].*)$", t)
                        if tail:
                            t = t[: tail.start() + 1]
                        t = nomark(t)
                        for a, d, e in re.findall(r"([^।॥]+)([।॥]*)(?:\s*([੦-੯]+)\s*॥)?", t):
                            if not re.search("[\u0a05-\u0a39]", a):
                                continue
                            m = re.match(r"^(.*?)\s*$", a)
                            new.append(dict(k="tuk", t=m.group(1).strip(), pg=w["pg"], v=None, n=num(e) if e else None, embedded=True))
                        if tail:
                            new.append(dict(k="note", t=tail.group(1), pg=w["pg"], side=True))
                    out[q : hits[-1] + 1] = new
                    rep["rescued"].append((k, c, sorted(miss), new[0]["t"][:40] if new else ""))
                    prev = max([x["n"] for x in new if x.get("n")] or [prev])
                else:
                    rep["gap"].append((k, c, i["pg"], prev, n))
            prev = n if n in (prev + 1, prev + 2) else prev + 1
            out.append(i)
            lastpos = len(out)
        else:
            out.append(i)
        j += 1
    v = 1
    openv = False
    for i in out:
        if i["k"] == "tuk" and i["v"] is None and i["n"] is None:
            m = re.search(r" ([੦-੯]+)$", i["t"])
            if m:
                i["n"] = num(m.group(1))
                i["t"] = i["t"][: m.start()]
        if i["k"] == "tuk":
            i["v"] = v
            openv = True
            if i["n"] is not None:
                v += 1
                openv = False
        elif i["k"] == "label" and openv:
            v += 1
            openv = False
    # the number to show: as printed, unless the count carries on as if it were a misprint
    L = [i for i in out if i["k"] == "tuk" and i["n"] is not None]
    p = 0
    for q, i in enumerate(L):
        n = i["n"]
        nx = L[q + 1]["n"] if q + 1 < len(L) else None
        d = n if n == p + 1 or (nx == n + 1 and nx != p + 2) else p + 1
        i["num"] = d
        if d != n:
            rep["misprint"].append((k, c, i["pg"], n, d))
        p = d
    return out


D = "੦੧੨੩੪੫੬੭੮੯"
g = lambda n: "".join(D[int(c)] for c in str(n))
SEC = {"NP1": "ਸ੍ਰੀ ਨਾਨਕ ਪ੍ਰਕਾਸ਼ · ਪੂਰਬਾਰਧ", "NP2": "ਸ੍ਰੀ ਨਾਨਕ ਪ੍ਰਕਾਸ਼ · ਉੱਤਰਾਰਧ"}
for i in range(1, 13):
    SEC[f"R{i}"] = f"ਸ੍ਰੀ ਗੁਰ ਪ੍ਰਤਾਪ ਸੂਰਜ ਗ੍ਰੰਥ · ਰਾਸਿ {g(i)}"
for i in range(1, 7):
    SEC[f"T{i}"] = f"ਸ੍ਰੀ ਗੁਰ ਪ੍ਰਤਾਪ ਸੂਰਜ ਗ੍ਰੰਥ · ਰੁਤਿ {g(i)}"
SEC["A1"] = "ਸ੍ਰੀ ਗੁਰ ਪ੍ਰਤਾਪ ਸੂਰਜ ਗ੍ਰੰਥ · ਐਨ ੧"
SEC["A2"] = "ਸ੍ਰੀ ਗੁਰ ਪ੍ਰਤਾਪ ਸੂਰਜ ਗ੍ਰੰਥ · ਐਨ ੨"


def clean(O):
    """drop stray note digits and spaces before punctuation from the verse"""
    for o in O:
        for i in o["items"]:
            if i["k"] == "tuk":
                t = re.sub("[੦-੯]", "", i["t"])
                i["t"] = re.sub(r"\s+([,!?’])", r"\1", re.sub(r"\s+", " ", t)).strip()


def tuk(i, key):
    t = i.get(key) or i["t"]
    return t + (f" ॥{g(i['num'])}॥" if i.get("num") is not None else (" ॥" if i.get("end") else "।" if t[-1] not in "।?!" else ""))


def text(O, com):
    L = []
    if com:
        L += [
            "ਸ੍ਰੀ ਗੁਰ ਪ੍ਰਤਾਪ ਸੂਰਜ ਗ੍ਰੰਥ (ਸ੍ਰੀ ਨਾਨਕ ਪ੍ਰਕਾਸ਼ ਸਮੇਤ) - with commentary",
            "Text: Kavi Santokh Singh. Commentary: Bhai Vir Singh. From the text typed by Bhai Baljinder Singh (Rara Sahib).",
            "PRIVATE STUDY COPY - not for circulation without Bhai Baljinder Singh's written permission.",
            "",
            "How to read this file:",
            "  Lines at the left margin are the Suraj Prakash itself.",
            "    » Lines indented and starting with » are commentary (meanings, arth, notes, editor's titles).",
            "    »» marks verses the editor says were added later by someone else, not by Kavi Santokh Singh.",
            "  ¹ ² † in a verse point to the » note with the same mark just below it.",
            "  ਪਾ: in a note means a variant reading (pāṭh).",
            "",
        ]
    else:
        L += [
            "ਸ੍ਰੀ ਗੁਰ ਪ੍ਰਤਾਪ ਸੂਰਜ ਗ੍ਰੰਥ (ਸ੍ਰੀ ਨਾਨਕ ਪ੍ਰਕਾਸ਼ ਸਮੇਤ) - text only",
            "Kavi Santokh Singh. From the text typed by Bhai Baljinder Singh (Rara Sahib), after Bhai Vir Singh's edition.",
            "PRIVATE STUDY COPY - not for circulation without Bhai Baljinder Singh's written permission.",
            "",
        ]
    sec = None
    for o in O:
        if o["sec"] != sec:
            sec = o["sec"]
            L += ["", "=" * 60, SEC[sec], "=" * 60]
        L += ["", ("ਅਧ੍ਯਾਯ " if sec[:2] == "NP" else "ਅੰਸੂ ") + g(o["n"])]
        if com:
            L += ["    » " + i["t"] for i in o["items"] if i["k"] == "heading"]
        L.append("")
        for i in o["items"]:
            k = i["k"]
            t = i["t"]
            if k == "heading":
                continue
            if k == "tuk":
                L.append(tuk(i, "m" if com else "t"))
            elif k in ("label", "speaker"):
                if L[-1] != t + ":":
                    L.append(t + ":")
            elif k == "quote":
                L.append(t)
            elif k == "invocation":
                L.append(t)
            elif k == "colophon":
                L += [t]
            elif com and k == "note":
                L.append("    » " + t)
            elif com and k == "interpolated":
                L.append("    »» " + (i.get("m") or t) + (f" ॥{g(i['n'])}॥" if i.get("n") else ""))
    return "\n".join(L) + "\n"


TYPES = {
    "heading": "heading",
    "label": "rubric",
    "speaker": "rubric",
    "invocation": "body",
    "tuk": "body",
    "colophon": "body",
    "quote": "gurbani",
    "note": "footnote",
    "interpolated": "footnote",
}


def scan_pages(O):
    """the items page by page in scan-text-layer's format (page = PDF page); commentary is type footnote"""
    P = {}
    for o in O:
        for i in o["items"]:
            t = tuk(i, "m") if i["k"] == "tuk" else i.get("m") or i["t"]
            L = P.setdefault(i["pg"], [])
            L.append(dict(n=len(L) + 1, type=TYPES[i["k"]], text=t))
    return P


def main():
    pdf, outdir = sys.argv[1:3]
    first, last = SECTIONS[0]["start"], SECTIONS[-1]["end"]
    with Pool() as pool:
        for r in pool.imap_unordered(read_pages, [(pdf, range(p, min(p + 200, last + 1))) for p in range(first, last + 1, 200)]):
            R.update(r)
    O = [dict(sec=k, n=c["n"], pg=c["pg"], items=rescue(k, c["n"], tidy(k, c["n"], chapter(k, c, seg)))) for k, c, seg in sections()]
    clean(O)
    pages = os.path.join(outdir, "out", "suraj-prakash-teeka", "pages")
    os.makedirs(pages, exist_ok=True)
    with open(os.path.join(outdir, "master.jsonl"), "w") as f:
        for o in O:
            f.write(json.dumps(o, ensure_ascii=False) + "\n")
    json.dump(rep, open(os.path.join(outdir, "report.json"), "w"), ensure_ascii=False)
    for name, com in (("text-only.txt", False), ("with-commentary.txt", True)):
        open(os.path.join(outdir, name), "w").write(text(O, com))
    for p, lines in scan_pages(O).items():
        json.dump(dict(page=p, lines=lines), open(os.path.join(pages, f"{p:04d}.json"), "w"), ensure_ascii=False)
    counts = collections.Counter(i["k"] for o in O for i in o["items"])
    print(
        json.dumps(
            dict(
                anshu=len(O),
                verses=sum(i.get("num") is not None for o in O for i in o["items"]),
                **counts,
                **{"report_" + k: len(v) for k, v in rep.items()},
            )
        )
    )


if __name__ == "__main__":
    main()
