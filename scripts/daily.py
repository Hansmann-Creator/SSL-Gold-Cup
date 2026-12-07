"""Daily refresh of squads, sailor profiles and individual rankings (runs at night, Rio time).

Steps
 1. fetch the official team pages (xxx.sslgoldcup.com) and rebuild roster.json with tools/positions/rebuild.py
 2. plausibility: a team page missing / empty, a squad shrinking by more than 30 % or the whole roster changing
    by more than 15 % -> keep yesterday's roster and report it
 3. removals only after the sailor is missing on two days in a row (pending list in sp/_daily_state.json)
 4. manual corrections in overrides.json always win (this script never writes that file)
 5. sailor profiles + rankings (scripts/sailors.py); if far fewer sailors are matched than before -> keep the old data
 6. change log appended to updates.json; report.md for the GitHub issue (anomalies and squad changes)
"""
import json, os, re, subprocess, sys, time, datetime, copy
sys.path.insert(0, os.path.dirname(__file__))
from profiles import text, fetch
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'tools', 'positions'))

ROOT = os.path.join(os.path.dirname(__file__), "..")
P = lambda *a: os.path.join(ROOT, *a)
load = lambda f, d=None: json.load(open(P(f), encoding="utf-8")) if os.path.exists(P(f)) else d
save = lambda f, o, **k: os.makedirs(os.path.dirname(P(f)), exist_ok=True) or json.dump(o, open(P(f), "w", encoding="utf-8"), ensure_ascii=False, **(k or {"separators": (",", ":")}))
today = (datetime.datetime.utcnow() - datetime.timedelta(hours=3)).strftime("%Y-%m-%d")
issues, notes = [], []


def names(r): return {row[0] for row in r["s"]}


def tok(s):
    import unicodedata
    s = "".join(ch for ch in unicodedata.normalize("NFD", str(s)) if unicodedata.category(ch) != "Mn").lower()
    return [w for w in re.split(r"[^a-z]+", s) if len(w) > 2 and w not in {"mohd", "muhamad", "muhammad", "mohamed", "mohamad", "bin", "binti", "nur", "abdul", "van", "von", "the"}]


def rio_seen():
    """Sailors documented in Rio (official day line-ups, RAID portraits, interviews, Sailors of the Day):
    never dropped just because a team page trims its squad (6 Dec: SSL cut the squads to the Rio crews)."""
    seen = {}
    def add(c, n):
        if c and n: seen.setdefault(c, []).append(n)
    for d in (load("lineups.json", {}) or {}).get("days", {}).values():
        for c, rows in d.get("t", {}).items():
            for r in rows: add(c, r[3] if len(r) > 3 and r[3] else r[1])
    for c, t in (load("teaminfo.json", {}) or {}).items():
        for m in t.get("crew", []) or []: add(c, m.get("name"))
    for L in ((load("itv.json", {}) or {}).get("races") or {}).values():
        for e in L: add(e.get("c"), e.get("n"))
    so = load("sotd.json", {}) or {}
    for d in (so.get("days") or []) + (so.get("rounds") or []):
        for e in d.get("it", []): add(e.get("c"), e.get("n"))
    return seen


def roster():
    FORCE = os.environ.get("ROSTER_FORCE") == "1"   # one-off: accept trimmed squads at once (no 2-day wait, no size checks)
    old = load("roster.json")
    sys.path.insert(0, P("tools", "positions"))
    seen = rio_seen()
    pages = {}
    for code in old:
        s = fetch(f"https://{code.lower()}.sslgoldcup.com/")
        pages[code] = text(s) if s else None
        time.sleep(0.3)
    missing = [c for c, t in pages.items() if not t or "|squad|" not in t.lower()]
    if len(missing) > 5:
        issues.append(f"{len(missing)} team pages not reachable or without squad ({', '.join(missing[:12])}) – squads unchanged")
        return
    json.dump({"teams": pages, "roles": {}}, open("/tmp/audit_daily.json", "w"), ensure_ascii=False)
    args = [sys.executable, P("tools", "positions", "rebuild.py"), "/tmp/audit_daily.json"]
    if os.path.exists(P("tools", "positions", "xls.json")): args.append(P("tools", "positions", "xls.json"))
    r = subprocess.run(args, cwd=ROOT, capture_output=True, text=True)
    if r.returncode:
        issues.append("roster rebuild failed: " + (r.stderr or r.stdout)[-600:]); save("roster.json", old); return
    new = load("roster.json")
    for c in missing: new[c] = old[c]           # no page today -> keep the team as it was
    st = load("sp/_daily_state.json", {"pending": {}})
    pend, nxt = st.get("pending", {}), {}
    ov = load("overrides.json", {}) or {}
    added, removed = {}, {}
    for code, o in old.items():
        n = new.get(code) or copy.deepcopy(o)
        a = names(n) - names(o); gone = names(o) - names(n)
        # a page with a real squad (>= 9 named sailors) may shrink: SSL trims the squads to the crews in Rio (6 Dec);
        # sailors documented in Rio (line-ups, RAID portraits, interviews, Sailors of the Day) are always kept
        if not n["s"] or (len(n["s"]) < 0.7 * len(o["s"]) and len(n["s"]) < 9):
            issues.append(f"{code}: squad would shrink from {len(o['s'])} to {len(n['s'])} – kept as before"); new[code] = o; continue
        if len(n["s"]) < 0.7 * len(o["s"]): notes.append(f"{code}: team page trimmed the squad from {len(o['s'])} to {len(n['s'])}")
        S = seen.get(code, [])
        def in_rio(nm):
            t = set(tok(nm))
            return any(len(t & set(tok(x))) >= 2 or (t and set(tok(x)) == t) for x in S)
        # removals need two days in a row (FORCE: at once); Rio sailors are never removed
        keep_rows = []
        for row in o["s"]:
            if row[0] in gone:
                k = f"{code}|{row[0]}"
                if any(len(set(tok(row[0])) & set(tok(r[0]))) >= 2 for r in n["s"]): continue   # same sailor, new spelling on the page
                if in_rio(row[0]): keep_rows.append(row)
                elif k in pend or FORCE: removed.setdefault(code, []).append(row[0])
                else: nxt[k] = today; keep_rows.append(row)
        n["s"] += keep_rows
        if a: added[code] = sorted(a)
        new[code] = n
    # manual corrections win
    for key, fix in (ov.get("set") or {}).items():
        code, nm = key.split("|", 1)
        for row in new.get(code, {}).get("s", []):
            if row[0] == nm:
                if "pos" in fix: row[1] = fix["pos"]
                if "no" in fix: row[2] = str(fix["no"])
                if "ks" in fix: row[3:] = [fix["ks"]]
    for code, L in (ov.get("keep") or {}).items():
        have = names(new.get(code, {"s": []}))
        for row in old.get(code, {}).get("s", []):
            if row[0] in L and row[0] not in have: new[code]["s"].append(row)
    for key, nm2 in (ov.get("ren") or {}).items():   # spelling fixes {"CODE|Name on the page": "Correct name"}
        code, nm = key.split("|", 1)
        for row in new.get(code, {}).get("s", []):
            if row[0] == nm: row[0] = nm2
    for code in new:   # a respelt row can collide with the correct one (7 Dec: GER Richard Schultheis twice)
        sn = set(); new[code]["s"] = [r for r in new[code]["s"] if not (r[0] in sn or sn.add(r[0]))]
    for code, L in (ov.get("drop") or {}).items():
        if code in new: new[code]["s"] = [r for r in new[code]["s"] if r[0] not in L]
    # official day line-ups (Hansi's Drive folder, lineups.json) are the final authority: latest day wins over everything above
    try:
        sys.path.insert(0, P("tools", "lineups")); import apply as LU
        LJ = json.load(open(P("lineups.json"), encoding="utf-8"))
        new, lnotes = LU.apply(new, LJ, LU.latest(LJ, today) or "0000", log=None)
        if lnotes: notes.append("Line-up applied: " + "; ".join(lnotes[:40]))
    except FileNotFoundError: pass
    except Exception as e: issues.append(f"line-up apply failed: {e}")
    tot_o = sum(len(v["s"]) for v in old.values()); tot_n = sum(len(v["s"]) for v in new.values())
    if abs(tot_n - tot_o) > 0.15 * tot_o and not FORCE:
        issues.append(f"roster would change from {tot_o} to {tot_n} sailors – kept as before"); save("roster.json", old); return
    save("roster.json", new)
    save("sp/_daily_state.json", {"pending": nxt}, indent=0)
    if added: notes.append("New sailors: " + "; ".join(f"{c}: {', '.join(v)}" for c, v in added.items()))
    if removed: notes.append("Removed (missing two days): " + "; ".join(f"{c}: {', '.join(v)}" for c, v in removed.items()))
    if nxt: notes.append(f"{len(nxt)} sailor(s) missing on a team page today – removed tomorrow if still missing")
    return {"added": added, "removed": removed}


def profiles():
    before = load("profiles.json", {}) or {}
    r = subprocess.run([sys.executable, P("scripts", "sailors.py"), "all", "100"], cwd=ROOT, capture_output=True, text=True)
    print(r.stdout[-2000:], r.stderr[-2000:])
    after = load("profiles.json", {}) or {}
    if r.returncode or len(after) < 0.85 * len(before):
        issues.append(f"profiles: {len(after)} matched (before {len(before)}) – kept the previous data")
        subprocess.run(["git", "checkout", "--", "profiles.json", "sp", "rank/ind.json"], cwd=ROOT)
        return {"before": len(before), "after": len(before)}
    bio = sum(1 for k, v in after.items() if v.get("bio") and v.get("bio") != (before.get(k) or {}).get("bio"))
    newp = len(set(after) - set(before))
    if newp or bio: notes.append(f"Profiles: {len(after)} sailors matched, {newp} new, {bio} bios new or changed")
    return {"before": len(before), "after": len(after), "newBios": bio}


def main():
    ro = roster() or {}
    if os.environ.get("ROSTER_ONLY") == "1":
        open("/tmp/report.md", "w").write("\n".join(["ISSUES:"] + issues + ["", "NOTES:"] + notes)); print(open("/tmp/report.md").read()); return
    pr = profiles()
    log = load("updates.json", []) or []
    log.insert(0, {"d": today, "roster": ro, "profiles": pr, "issues": issues, "notes": notes})
    save("updates.json", log[:60], indent=0)
    rep = []
    if issues: rep += ["**Kept the previous data (plausibility check):**"] + [f"- {x}" for x in issues]
    if notes: rep += ["", "**Changes:**"] + [f"- {x}" for x in notes]
    open("/tmp/report.md", "w").write("\n".join(rep))
    print("\n".join(rep) or "no changes")
    # exit code 3 = something worth a message
    sys.exit(3 if issues or (ro.get("added") or ro.get("removed")) else 0)


if __name__ == "__main__":
    main()
