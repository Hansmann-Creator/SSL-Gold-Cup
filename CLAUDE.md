# SSL Gold Cup Rio 2026 – companion app · handover

Read this first in any new session. Everything needed to keep developing the app lives in this repository.

## What it is
- Unofficial companion PWA for the SSL Gold Cup Final Series, Rio de Janeiro, 19 Nov – 13 Dec 2026 (Marina da Glória).
- Owner: Hansi (filmmaker for Chimbovision at the event; German, works on the Chimbovision MacBook "Jasper" with the RAID at `/Volumes/data/26_GOLD_CUP_RIO`). Talk to him in German, no hype, verify facts.
- Live: https://hansmann-creator.github.io/SSL-Gold-Cup/ · short link https://is.gd/sslgoldcup
- Static site on GitHub Pages, no build step for the UI. 19 languages (en de fr es pt it zh ar hi bn ur id ms ja th hu cs uk pl). `scripts/smoke.py` fails if any language misses a text; `python3 tools/i18n/export.py` (server on :8011) writes `i18n/export/<lang>.csv` for proofreading; fixed sailing terms in `i18n/glossary.json`.

## Files
| File | Purpose |
|---|---|
| `index.html` | Shell: header bar (settings · brightness · language · install pill · countdown), `#main` views, `#pg` pages layer, `#tmd` dialog, tab bar. Link-preview meta tags (image `icons/share-app2.jpg`). |
| `app.js` | Whole app (vanilla JS). All UI strings in `S.<lang>` plus extra dicts merged into `S` (SSET settings, SPF profile, WXF, ALSO, CP, SOW, CHT changelog …). `T(key)` falls back to English. |
| `app.css` | Styles; later rules override earlier ones (append at the end). |
| `results.json` | Results, written ONLY by the update workflows – never push it by hand. |
| `teaminfo.json` | 40 teams: name, nick, captain, helm, rank, route, notes, `crew` = official Rio portraits `{no,name,img}`. |
| `roster.json` | Squads from the official team pages `xxx.sslgoldcup.com`: `{"n":nick,"c":captain,"s":[[name, raw position, number, [positions…]]]}`. Position list: first = Rio jersey (1–9), then other positions from the team page ("also …" in the app). |
| `profiles.json` | Facts + bios from worldofsailors.com profiles, keyed `CODE|Name` (workflow `profiles.yml`). |
| `overrides.json` | Manual corrections for the daily update (`set` position/number, `keep`, `drop`). `spfix` = per-sailor fixes for worldofsailors errors (namesakes, wrong medals: `drop`/`noach`/`rank` by [year, class]); `gc_champion` = team code of the 2026 winner, to be set by hand after the Grand Final (until then all 'SSL Gold Cup Winner 2026' badges from worldofsailors are shown as 'Qualified for the Final Series', and interim 'SSL Gold Cup 2026' ranks are hidden). Never written by bots. |
| `sp/` | One JSON per sailor (worldofsailors.com public profile: results, ranking history, records, achievements, socials); `rank/ind.json` men/women individual rankings (top 500 skipper + crew). No e-mail/phone/birth data. |
| `pron.json` | Name pronunciation per sailor (`ph` phonetic, `audio` → `audio/names/…`, `ok` verified). Shown on the sailor page. |
| `people.json` | Hand-written highlight bullets for famous sailors. |
| `pf.json` + `img/pf/`, `img/hd/pf/` | Mirrored official SSL portraits for sailors without a Rio RAID portrait: `"CODE|Name": "CODE-name-slug"` → 320 px / 600 px webp. Sources: SSL platform profile photos (platform.worldofsailors.com) and athlete pages of the official team sites (xxx.sslgoldcup.com/athlete/…). RAID portraits always win (squad() uses pf only when no crew img). Rebuild via `tools/photos/` (probe.py → dl.py, run in Actions). |
| `tp.json` | Facts from the athlete pages of the official team sites: `"CODE|Name": {cm,kg,bio,res:[[rank,event,city,class,year]],url}`; ages stripped. Shown on sailor pages only where the SSL profile is thin or missing (Overview "Best results", facts, Bio, link "Team page"). |
| `img/` | Sailor portraits 320×320 webp, `CODE-NO-name-slug.webp`; `img/fl/` flags. |
| `live.json` | Live-stream state (written by `live.yml`). |
| `rank/` | SSL Nations Ranking mirror (`scripts/ranking.py`, workflow `ranking.yml`): `index.json` (weeks, continents) + one file per week. Shown in-app at `#ranking`; never link out to worldofsailors.com. |
| `flags.json` | Manual race notes from Hansi, e.g. `{"races":{"r16|A|1":{"pd":true,"nb":"<UTC ISO>","until":"<UTC ISO>"}}}` → header strip and race list show "Delayed · not before HH:MM" (manual, wins over the estimate). `"days":{"YYYY-MM-DD":{"over":true}}` = no more racing that day: header strip shows 'Racing day over · next race …', unsailed races are hidden and replaced by a summary box. Countdown states otherwise come from the schedule and Georacing's live feed (waiting / racing / done). |
| `timing.json` | Learned race timing (`scripts/timing.py`, live loop every 2 min): Georacing actual start/finish per race key, operator start time (`plan`), median race length `dur` and changeover `gap` (minutes). The app estimates delays of following races from it (“Probably delayed ~HH:MM”); flags.json still wins. |
| `news.json` | Latest news from worldofsailors.com (`scripts/news.py`, workflow `news.yml` every 20 min in Nov/Dec): cards on Home above Explore, full article in an in-app reader (images hot-linked from platform.worldofsailors.com). |
| `reports.json` | Race reports `{raceKey:{html,title,src}}` from the Google Drive folder `02_Race-Reports` (id 14XyNTwjimpGGTBownb5OfLyRfnowU3IF, must be shared 'anyone with the link'); `scripts/reports.py` in the live loop every 5 min maps file names like 'R16 Group A Race 1' / '1-16 A1' to race keys and converts Google Docs/Word/PDF/text. Reports are written live: a file is taken only when it ends with '(done)' (or, in a day report, a race section ends with '(done)'); the marker is stripped, an empty section never replaces an existing report. Shown in the Race Report popup on the race page. |
| `tk/` | Race ticker data, one file per race `tk/<round>_<group>_<race>.json` (`scripts/ticker.py`, live loop every 2 min): Georacing mark roundings per boat (`m`), wind `w`, race stats `st` per team [time in lead %, manoeuvres, top speed kn, distance nm]. Never replaced by a file with fewer roundings (Georacing sometimes clears finished races). The app writes the ticker text from it in every language (`TKR`, `tkHtml`) on the race page, compares the tracking finish with the official result and is hidden in spoiler mode. Backfill: `python3 scripts/ticker.py all` (in Actions). |
| `crs/` | Course picture data per race `crs/<round>_<group>_<race>.json` (`scripts/course.py`, live loop every 5 min, `course.yml` rebuilds all): median mark positions during the race (`mk`), each boat's track thinned to 4 s (`tr`), own top speed per boat (`ts`, best ≥10 s average, GPS jumps removed). Drawn at the bottom of “Race in numbers” (`rnxCourse`, rotated so the wind blows from the top, north arrow). |
| Team page (`pTeam`) | Order: header (flag, nickname, name, languages `tLang`: `TLNG` code → language codes, names via `Intl.DisplayNames` in the app language · own name, `TLNN` overrides for ty/crs), line-up strip, current group table, status card `tStatus` (one tile per race, next race gold, ×2 on the last group race, countdown), path boxes `road`, then tiles/stats/background. Sailor page: jersey number as a shirt filled with the flag (`jerHtml`, top right of `.s3hero`). |
| `sotd.json` | Sailors of the Day: `{"days":[{"d":"YYYY-MM-DD","r":"r16","it":[{"c":"PER","no":"2","n":"Name as in roster","h":{lang:headline},"w":{lang:why}}]}]}` – all 19 languages. Home shows the latest day ≤ today as story rings (`sotdHome`); tap → full-screen story (`sotdOpen`, swipe/arrows, swipe down closes), tap photo or 'View profile' → sailor page. Sailor resolved by jersey number + name tokens (`sotdItems`). Written after each race day (see Recurring jobs). Seen state per device in LS `sotdS`. |
| `sched.json` | Official schedule changes (Race Committee notices): a day listed under `days` replaces the generated schedule for that day (app.js SCH and scripts/build_extras.py). `ap:1` = approximate time (“as soon as practicable after the prior race”) → shown as “~HH:MM · After prior race”, re-estimated live. 26 Nov: only A1/B1 (C1/D1 moved); 27 Nov: C1 11:00, C2, D1, D2, A2, B2; 28 Nov: briefing 10:00, C3 12:00, D3, A3, B3; 29 Nov: briefing 10:00, B4 12:00, C4, D4, A4. |
| `config.js` | `CFG.push` = OneSignal App ID, `CFG.gc` = GoatCounter code. Empty = feature off. |
| `tools/positions/` | Position audit: `audit.py` (runs in Actions, fetches team pages), `rebuild.py` (merges sources → roster.json + positions_report.json), `xls.json` (production sheet extract). |

## UI behaviour notes (2.15)
- Race rows: finished rows show only 'finished' (no '✓ done'); tracking chip/button appears only from 30 min before the planned start (or when racing). Every row is framed; last group race gets a `×2` chip (`isX2`); a day where every race is ×2 shows the 'Golden Day' banner (`gdBox`, label kept in English on purpose) and the day card gets class `gold`.
- Header countdown has a `T–` prefix (`.tmin`). Competition 'Rounds' no longer shows My Teams; 'needT' = 'What it takes in the final race · points ×2'.
- Global press feedback via CSS `scale` on `:active` (`:where(button,…)`); tab bar: sliding indicator (`.tabs::after`, `--ti` set in `tabSync`), tinted active icon + pill; tab change slides `#main` (`tbl`/`tbr`); round chips pop (`LPOP`); sheets/pages glide in slower (`up2`/`up3`/`pgin2`).
- Slim header bar (#cbar) morphs into the big lockup when scrolling back to the top (scroll-driven, `cbmor`, `--mp`).
- Loader: needles tick (`ndTick`) plus a very quiet Web-Audio click while a loader is visible (only after the first tap; `navigator.audioSession="ambient"`; LS `ldsnd`=0 turns it off, no UI toggle yet).
- More: 'What's new' card when unread (explains the yellow tab dot = unread changelog), sections are `<details>` (state LS `xso`), 'How the Gold Cup works' = `howHtml()` (also in the footer).
- Teams tab: chips with counts + compact rows (`tm2`). Matchboard: SVG curves from each qualifying place to its slot in the next round (`mbLines`, solid = 1st, dashed = 2nd, green = decided, gold = selected team); old 1st/2nd badges and rails removed. Calendar: day tiles, small 'Add all' in the header, month folds to the selected week while the day list scrolls (`KCMIN`, grabber toggles).

## Workflows (.github/workflows)
- `deploy.yml` – on push: build_extras.py (tracking mirror `trk/`), Playwright smoke test (`scripts/smoke.py`, must pass), publish Pages.
- `live.yml` – race days, window from `scripts/plan.py` (60 min before the first race until 2 h after the last can finish; results polled from first start + race length − 15 min; attempts every 20 min, runs queue, 6-h handover), job `results` (own runner, so slow live-loop steps never delay it): every minute in the results phase, every 10 s while `hot.py` says a race is finishing/finished without official result, + push (`notify.py`); job `live` minute loop: live stream (`live_video.py`), start reminders and live push (`push_extra.py`), tracking watcher (`trk_watch.py`), race ticker (`ticker.py` → `tk/`), course data (`course.py` → `crs/`).
- `ranking.yml` – mirrors the nations ranking twice a day.
- `daily.yml` – every night 03:07 Rio: `scripts/daily.py` rebuilds roster.json from the team pages (plausibility checks, removals only after 2 days missing, `overrides.json` wins), then `scripts/sailors.py all` (profiles.json, `sp/<slug>.json` per sailor, `rank/ind.json` men/women rankings). Anomalies/squad changes → GitHub issue (mail to Hansi). Log in `updates.json`. Bots only write data JSON, never app code.
- `update.yml` – results backup every 10 min (only in the plan.py results phase, when live.yml isn't running). Schedule logic exists 3× (app.js SCH, build_extras.py, plan.py) – keep in sync. `extras.yml` – highlight-video push every 30 min. `profiles.yml` – manual run only (daily.yml does it every night).

## Conventions
- Commit as `Hansi (via Claude) <hansmann-creator@users.noreply.github.com>`; push with `git pull -q --rebase --depth=20 origin main && git -c push.negotiate=true push -q origin main`.
- Start-time estimates: after a race day run `python3 scripts/replay_estimates.py YYYY-MM-DD` (server on :8011) – shows what the app displayed 20/10/5 min before each real start.
- Test locally: `python3 -m http.server 8011` + Playwright (Chrome at `/usr/bin/google-chrome`); run `python3 scripts/smoke.py` before pushing.
- The Claude container cannot reach sslgoldcup.com / worldofsailors.com / Georacing / YouTube → fetch those inside a temporary GitHub Actions workflow and push the result to an orphan branch, then remove the workflow.
- Never commit secrets. OneSignal REST key only as repo secret `ONESIGNAL_REST_KEY` (set by Hansi).
- RAID production folders are read-only: never modify or delete there.
- Keep this file current as you go: after every change that alters behaviour, data files, workflows or conventions, update the matching line here in the same commit; agreed-but-unbuilt work and open questions go under 'Open items' right away (not at the end of the session). A new chat must be able to continue from this file alone.
- New features → add an entry to the changelog (`CHL`/`CHT` in app.js, bump version `v`).
- Loading states: use `LDR(text)` (compass loader), never a bare "Loading …" text. Page headers: every #pg page has kicker + title in `.th`.

## Recurring jobs
- **New portraits** (`/Volumes/data/26_GOLD_CUP_RIO/05_Footage_Graphic/SAILOR_PHOTOS/<TEAM>/`): official RAID photos always win and may overwrite older ones. Prefer the clean files in the team folder root (600×600 PNG, transparent) → 320 px webp in `img/` **and** 600 px webp with the same name in `img/hd/` (tap-to-zoom on the sailor page), add/update `teaminfo.json` crew `{no,name,img}`.
- **Photo/facts refresh**: `tools/photos/probe.py` (Actions, writes an orphan branch) mirrors platform portraits, fetches all team-site athlete pages; match locally (typo-tolerant, same team), then `dl.py` for new photos; update `pf.json`/`tp.json`. 174 sailors still without any photo (28 Nov) – RAID portraits needed.
- **Sailors of the Day** (after the last race of each race day): read that day's race reports (`reports.json`), news (`news.json`), live commentary mentions and a web search; pick 3–5 standout sailors (an individual moment named in the sources; don't invent facts, attribute team moves to the team), write headline + 1–3 sentences in all 19 languages, add a new entry at the top of `sotd.json` `days` (keep older days), smoke test, push. A scheduled task runs this daily at 19:41 Rio until 13 Dec.
- **Positions**: run audit in Actions → `python tools/positions/rebuild.py audit.json tools/positions/xls.json` → review `positions_report.json` (conflicts, added/removed sailors).
- **New UI text**: add it to every language (the smoke test checks this) – follow `i18n/glossary.json`.
- **New language**: add to `LANGS`, `LOC`, lang auto-detect list, `ORD`, `OSL`, `<select id="lang">`, a full `S.<lang>` block (copy the `cs` block), SSET, SOW, CP, WXF, ALSO, FIX; plus `scripts/notify.py` (LANGS, RN, W, spoiler text) and `scripts/push_extra.py`; add to `scripts/smoke.py`.

## Open items
- Race in numbers LIVE (`rxlFeed`/`rxlHtml`/`rxlMap`, strings `RXLS`, slot `#rxl` on the race page while `st=="now"`): fed by the live leaderboard loop (`lbRun`, Georacing live.json every 3 s: `s`/`vmg` m/s, `gap_t` s, `r`, `cl`, `lt`/`lg`), plus `crs/` (marks, earlier tracks) and `tk/` (wind, mark roundings). Tiles, speed/VMG/top table, live map (bold = last 60 s), gap bars with 2-min trend, moments (lead change, closing in ≥3 s, losing ≥5 s, duel ≤10 s, new race top speed). Tested only with a simulated feed (28 Nov) – check against the first real race; no finish prediction yet (needs remaining distance).
- Race in numbers (`rnxHtml` in app.js, data `tk/` + `crs/`): tiles, one table (lead %, avg speed, top speed, manoeuvres), place/gap chart, team cards, course picture. Top speed = own value from `crs/` (falls back to Georacing `max_speed` only when plausible). Next, only once verified on several races against replay/video, remind Hansi and add: tacks vs gybes separately, VMG upwind/downwind, speed upwind/downwind, start (seconds after the signal – the 27 Nov C1 'JPN ±0 s' looks like an artefact), time-in-lead computed ourselves (Georacing's % starts later than the start), side of the course / tack share, manoeuvre speed loss.

## To do (agreed with Hansi, not built yet) – list of 28 Nov, work through in one pass
Process: one batch → one smoke test → one deploy; show screenshots of visual changes (several widths/languages/themes); changelog entry; tick items off here.
**Urgent**
1. Teams tab → overview (e.g. "current round"): tapping a team shows the press effect but does NOT open the team page. Fix first.
**Sailors of the Day**
2. Re-evaluate after every finished race (not once a day) – the list grows race by race.
3. Before the day's first race: show yesterday's sailors under "Sailors of yesterday" (small date, slightly dimmed); after the first finish switch to "Sailors of the Day". Swiping: after today's cards a small divider card "Yesterday", then yesterday's sailors – the list is never empty.
4. Remove the hint "Tap a sailor for the story".
5. "Sailors of the round": when a round (e.g. 1/16) is complete, evaluate all its race days → own card below Sailors of the Day, with key figures (points, wins, places gained …). First time after the 1/16 finals (29 Nov evening).
**Photos (SSL approval exists – the app is becoming official; only technical access missing)**
6. Tell Hansi exactly which access is needed: PhotoShelter API key or shared gallery link of the SSL photographers, or a RAID folder that receives race photos continuously.
7. Auto-pick fitting photos for Sailors of the Day/round: must match the moment (e.g. cheering after the last race of THAT round, sailor in the water) – via capture time + race data + checking the image. Certain matches automatic; uncertain → ask Hansi to confirm; otherwise portrait. As automatic as possible.
8. 2–3 photos per race in the Race Report of that race (start, mark rounding, finish).
9. Glossary: every term tappable → detail page with a thorough explanation + a fitting photo (SSL photo or Sailing School still).
**Matchboard**
10. Too many lines, hard to follow. Make it interactive like big tournament apps: lines hidden by default; 1st tap on a team highlights it and shows its path; tap on a group shows that group's lines; 2nd tap on the team opens the team page; tap on empty space resets.
**Teams**
11. Japan's nickname "Red Fury" is missing; compare all nicknames with Hansi's earlier screenshot of the names (ask him to resend if needed).
12. Teams overview: filter pills (All, Still in, Out, ★) must fit in one row without horizontal scrolling (the ★ is cut off); "Sort" moves right next to its options (Status, Ranking …).
**Header / navigation**
13. Scroll animation: the rectangular banner fading into the main logo is not smooth (logo grows and jumps up/sideways). Couple size and position to the scroll position; check frame by frame in slow motion.
14. Tab bar: alignment slightly off; the highlight oval overlaps the label (e.g. "Sailors"). Measure spacing/icon centres pixel-exact.
15. Top banner: "Next race" centred above "On schedule".
**Sailor page**
16. Photo gallery with several photos: swiping sometimes doesn't change the photo or is slow while the counter (1/2, 2/2) already changes → preload, counter never ahead of the image.
17. Jersey (`jerHtml`) must match each team's current SSL Rio jersey exactly (take design/colours from the RAID portraits) – not just the flag; no "Jersey" label; no heavy white outline (at most thin and subtle); polished.
18. The name must never run into the jersey: fixed area left of the jersey, long names wrap cleanly or shrink slightly; test with the longest names.
19. Remove the fact box "Jersey #14" (the jersey graphic shows it); replace with something useful – proposal "Races in Rio" (races sailed, points for the team).
**Competition tab**
20. Remove the orange dot next to "Final Series Rio" (meaning unclear).
21. Remove the duplicate title parallelogram under the selected segment (Final Series, Look back: Qualifying, Gold Cup 2023) – the highlighted segment already says where you are.
22. Gold Cup 2023 · Gran Canaria: "champion" → "Champion".
**Home**
23. One design language for Livestream and Tracking: exactly the two buttons from Home "Today" (Livestream with red YouTube button, Tracking with yellow pin) everywhere they appear.
24. Latest results "1/16 Finals": header clearly tappable (arrow); remove the yellow "Open round".
25. Thin, subtle divider lines above Sailors of the Day, Latest Results and Highlights & Videos.
26. Golden Day box looks like a race card → distinct design (e.g. slim golden band with star, no card frame); tap → glossary detail page on the Golden Day and the special SSL rules.
27. "×2" on races → try "×2 Pts"; show Hansi variants (×2 P / ×2 Pts) to compare.
28. Race list: the result pill with the flags on finished races (`.fls.fvB`) is wider than its content (empty space after the 4th flag) → hug the flags, look clean.
**Idea, check first**
- Panini cards: QR code on a sailor's card → stored locally like favourites → gold "collected" sticker on the sailor page. Open: do cards with QR codes exist, OK from Panini.

## Open items (waiting for Hansi)
- OneSignal App ID (+ secret `ONESIGNAL_REST_KEY`) → push notifications go live.
- Feedback: Google Form link (prefilled link with entry IDs) from Hansi → in-app "Wunsch melden".

## Done
- GoatCounter live: `CFG.gc="ssl-gold-cup"` → https://ssl-gold-cup.goatcounter.com (events: start-app/start-browser, install = first launch from home screen per device – also counts iPhones, install-tap, install-guide-*, install-confirmed (Android only), lang-*, lang-auto-*/lang-manual-*). Open the app once with `?gcskip=1` on a device to exclude it from the stats (`?gcskip=0` undoes it).
- Sailors tab (variant A): segment Rio 2026 / Men / Women (`rank/ind.json`), sailor page tabs Overview / Results / Ranking (history chart) / Bio from `sp/<slug>.json`; ranked sailors outside Rio open `#sailorx-<slug>` (top 100 of each list have an sp file).
- Races show the actual start from Georacing (`timing.json` `s`/`plan`): “started 12:25”, planned time struck through.
