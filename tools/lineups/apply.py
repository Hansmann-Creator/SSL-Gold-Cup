#!/usr/bin/env python3
"""Apply the official day line-ups (lineups.json) to roster.json.

The line-up PNGs in Hansi's Google Drive folder (Day_N/Team lineups) are the FINAL authority
for positions and jersey numbers (Hansi, 2 Dec). For every team in the latest line-up day:
  - each sailor is matched to a roster row (same team, accent/case-insensitive, typo-tolerant),
  - the roster number becomes the line-up jersey number,
  - the line-up position goes first in the position list (other known positions follow),
  - sailors missing from the roster are appended.
The resolved roster name is written back as the 4th field of each line-up entry, so the app
links the right sailor page.

Usage: python3 tools/lineups/apply.py   (also called from scripts/daily.py after the nightly rebuild)
"""
import json, os, re, sys, unicodedata
from difflib import SequenceMatcher

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = lambda *a: os.path.join(ROOT, *a)


def norm(s):
    s = unicodedata.normalize("NFD", s or "").encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\bjr\b\.?", " ", s)
    return [w for w in re.split(r"[^a-z]+", s) if w]


def near(a, b, th=0.78):
    return a == b or SequenceMatcher(None, a, b).ratio() >= th


def match(name, rows, used=()):
    """index of the roster row for a line-up name, or None (rows in `used` are taken)"""
    t = norm(name)
    if not t: return None
    best, bs = None, 0
    for i, r in enumerate(rows):
        if i in used: continue
        u = norm(r[0])
        if not u: continue
        exact = sum(1 for w in t if w in u)
        fuzzy = sum(1 for w in t if w not in u and any(near(w, v) for v in u))
        first_ok = t[0] in u or any(near(t[0], v, .86) for v in u)
        last_ok = t[-1] in u or any(near(t[-1], v, .78 if not first_ok or t[0] not in u else .6) for v in u)
        if not (last_ok or (exact >= 2)): continue
        s = exact * 2 + fuzzy + (2 if first_ok else 0) + (1 if last_ok else 0)
        if s > bs: bs, best = s, i
    if best is None: return None
    u = norm(rows[best][0])
    # need more than a shared surname when the surname is not unique in the team
    same_last = [r for r in rows if norm(r[0]) and (t[-1] in norm(r[0]))]
    first_ok = t[0] in u or any(near(t[0], v, .86) for v in u)
    if len(same_last) > 1 and not first_ok: return None
    return best


def latest(L, upto=None):
    days = sorted(d for d in (L.get("days") or {}) if upto is None or d <= upto)
    return days[-1] if days else None


def apply(roster, L, day=None, log=print):
    day = day or latest(L)
    if not day or day not in (L.get("days") or {}): return roster, []
    notes = []
    for code, ent in L["days"][day]["t"].items():
        team = roster.setdefault(code, {"n": "", "c": "", "s": []})
        rows = team["s"]
        used, hit = set(), {}
        # exact-ish matches first, so a namesake (MAS: Khairulnizam / Khairunnisa Mohd Afendy) never takes the wrong row
        for th in (True, False):
            for k, e in enumerate(ent):
                if k in hit: continue
                i = match(e[1], rows, used)
                if i is None: continue
                if th and norm(rows[i][0])[:1] != norm(e[1])[:1]: continue
                hit[k] = i; used.add(i)
        for k, e in enumerate(ent):
            no, nm, pos = e[0], e[1], e[2]
            i = hit.get(k)
            if i is None:
                rows.append([nm, pos, str(no), [pos]]); i = len(rows) - 1
                notes.append(f"{code}: added {nm} #{no} {pos}")
            r = rows[i]
            while len(r) < 4: r.append([] if len(r) == 3 else "")
            old = list(r[3]) if isinstance(r[3], list) else []
            if str(r[2]) != str(no): notes.append(f"{code}: {r[0]} #{r[2]} -> #{no}")
            if (old[:1] or [None])[0] != pos: notes.append(f"{code}: {r[0]} {old[:1]} -> {pos}")
            r[2] = str(no)
            r[3] = [pos] + [k for k in old if k != pos]
            if len(e) < 4: e.append(r[0])
            else: e[3] = r[0]
    return roster, notes


if __name__ == "__main__":
    L = json.load(open(P("lineups.json"), encoding="utf-8"))
    R = json.load(open(P("roster.json"), encoding="utf-8"))
    R, notes = apply(R, L, sys.argv[1] if len(sys.argv) > 1 else None)
    json.dump(R, open(P("roster.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(L, open(P("lineups.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("\n".join(notes) or "no changes")
