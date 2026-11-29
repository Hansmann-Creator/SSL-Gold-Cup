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
| Team page (`pTeam`) | Order: header (flag, nickname, name, languages `tLang`: `TLNG` code → language codes, names via `Intl.DisplayNames` in the app language · own name, `TLNN` overrides for ty/crs), line-up strip, current group table, status card `tStatus` (one tile per race, next race gold, ×2 on the last group race, countdown), path boxes `road`, then tiles/stats/background. Sailor page: jersey drawn after the team's Rio jersey (`jerHtml` + `jerSvg`/`JERS2`, flag shirt as fallback), top right of `.s3hero`. |
| `sotd.json` | Sailors of the Day: `{"days":[{"d":"YYYY-MM-DD","r":"r16","it":[{"c":"PER","no":"2","n":"Name as in roster","k":"r16|D|3","h":{lang:headline},"w":{lang:why}}]}],"rounds":[{"r":"r16","it":[{…,"st":{"p":pts,"w":wins,"g":places gained}}]}]}` – all 19 languages. Home shows the latest day ≤ today as story rings (`sotdHome`); tap → full-screen story (`sotdOpen`, swipe/arrows, swipe down closes), tap photo or 'View profile' → sailor page. Sailor resolved by jersey number + name tokens (`sotdItems`). Written race by race (see Recurring jobs). Seen state per device in LS `sotdK`. |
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
- `update.yml` – results backup every 10 min (only in the plan.py results phase, when live.yml isn't running). Schedule logic exists 3× (app.js SCH, build_extras.py, plan.py) – keep in sync. `extras.yml` – highlight-video push every 30 min. `profiles.yml` – manual run only (daily.yml does it every night). `course.yml` (manual) – rebuilds all `crs/` and backfills missing `tk/` files (`ticker.py all`). `ext.yml` – sailor facts from Wikidata/Wikipedia/Olympedia (Mondays + manual) → `ext.json`. `glimg.yml` (manual) – Wikimedia glossary pictures → `school/gl_img.json`.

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
- **Sailors of the Day / of the round** (scheduled task, hourly 12:41–19:41 Rio until 13 Dec): for every newly finished race read its report (`reports.json`), news (`news.json`), ticker (`tk/`) and a web search; add 0–2 sailors with `k` = race key to today's entry (max 8; don't invent facts, attribute team moves to the team), headline + 1–3 sentences in all 19 languages; when a round is complete, add `rounds:[{r,it:[…,st:{p,w,g}]}]`; smoke test, push.
- **Positions**: run audit in Actions → `python tools/positions/rebuild.py audit.json tools/positions/xls.json` → review `positions_report.json` (conflicts, added/removed sailors).
- **New UI text**: add it to every language (the smoke test checks this) – follow `i18n/glossary.json`.
- **New language**: add to `LANGS`, `LOC`, lang auto-detect list, `ORD`, `OSL`, `<select id="lang">`, a full `S.<lang>` block (copy the `cs` block), SSET, SOW, CP, WXF, ALSO, FIX; plus `scripts/notify.py` (LANGS, RN, W, spoiler text) and `scripts/push_extra.py`; add to `scripts/smoke.py`.

## Open items
- Race in numbers LIVE (`rxlFeed`/`rxlHtml`/`rxlMap`, strings `RXLS`, slot `#rxl` on the race page while `st=="now"`): fed by the live leaderboard loop (`lbRun`, Georacing live.json every 3 s: `s`/`vmg` m/s, `gap_t` s, `r`, `cl`, `lt`/`lg`), plus `crs/` (marks, earlier tracks) and `tk/` (wind, mark roundings). Tiles, speed/VMG/top table, live map (bold = last 60 s), gap bars with 2-min trend, moments (lead change, closing in ≥3 s, losing ≥5 s, duel ≤10 s, new race top speed). Tested only with a simulated feed (28 Nov) – check against the first real race; no finish prediction yet (needs remaining distance).
- Race in numbers (`rnxHtml` in app.js, data `tk/` + `crs/`): tiles, one table (lead %, avg speed, top speed, manoeuvres), place/gap chart, team cards, course picture. Top speed = own value from `crs/` (falls back to Georacing `max_speed` only when plausible). Next, only once verified on several races against replay/video, remind Hansi and add: tacks vs gybes separately, VMG upwind/downwind, speed upwind/downwind, start (seconds after the signal – the 27 Nov C1 'JPN ±0 s' looks like an artefact), time-in-lead computed ourselves (Georacing's % starts later than the start), side of the course / tack share, manoeuvre speed loss.

## To do (agreed with Hansi, not built yet)
List of 28 Nov done in 2.16, the evening list + glossary long texts in 2.17 (29 Nov); open are only the items below.
- **Photos (6–8) – waiting for access**: needs EITHER a PhotoShelter API key + the SSL gallery/collection ID, OR a shared gallery link that lists originals, OR a RAID folder (e.g. `/Volumes/data/26_GOLD_CUP_RIO/05_Footage_Graphic/RACE_PHOTOS/<YYMMDD>/`) that receives the photographers' JPGs with EXIF capture time. Plan: pick by capture time inside the race window (`timing.json` start/finish, `tk/` mark roundings for start/mark/finish moments), then check the image itself (Claude views it): certain matches → `photos.json`, uncertain → list for Hansi to confirm, else the portrait stays. App side is built: `photos.json` `{"races":{"r16|A|4":[{"s":"img/rp/…webp","by":"photographer","c":{lang:caption}}]},"sotd":{"<YYYY-MM-DD or round id>|<CODE>|<no>":"img/rp/…webp"},"gloss":{"<term id>":{"s":"img/rp/…webp","by":"…"}}}` → Race Report shows up to 3 photos on top (`rpPhotos`), the story shows the race photo instead of the portrait, glossary detail pages prefer it.
- **Nicknames (11)**: KOR is "Red Fury" (roster + SSL qualifier reports); Japan has no roster nickname – official race reports call them the "Rising Sun" team, so `teaminfo.json` JPN.nick = "Rising Sun". Hansi's earlier screenshot of all nicknames is not in the repo → ask him to resend it and compare every nickname.
- **Jerseys (17)**: `JERS2` in app.js = vector jerseys (redrawn after the HD portraits in 2.17) for the 24 teams with RAID portraits (drawn after `img/` crew photos). The 16 teams entering later (ARG AUS BRA CAN DEN ESP FRA GBR GER ITA NED NZL POL SUI SWE USA) still get the flag shirt → draw theirs as soon as their RAID portraits arrive.
- **Panini cards (idea, check first):** QR code on a sailor's card → stored locally like favourites → gold 'collected' sticker on the sailor page. Checked 29 Nov: for 2023 the SSL Gold Cup had Panini *Digital* Collections (virtual cards, QR codes on giveaways); nothing found for 2026 → ask Hansi whether physical cards with QR codes exist in Rio and whether Panini/SSL agree. Not built.

## UI behaviour notes (2.16)
- Teams tab rows are `.tm2` (click handler `.team,.tm,.tm2,.tmx,.tlink`). Filter chips fit one row (content-width flex), 'Sort' sits right next to its options.
- Sailors of the Day: `sotd.json` items carry `k` (race key); the scheduled task (hourly 12:41–19:41 Rio) adds 0–2 sailors per finished race and writes `rounds` when a round is complete. Home (`sotdSets`): before today's first finish → the previous day's entry (dimmed), titled 'Sailors of the Day' + its date (never 'yesterday', Hansi 29 Nov; today's entry = title only, no date); after it → today's sailors, then a divider with the previous day's date and its sailors in the same swipe row; the story viewer runs through both. 'Sailors of the round' card (`sotdRound`) below with points / wins / places gained (`st:{p,w,g}`). No hint text.
- Matchboard: no lines by default (`MBS`); tap a team = its path (actual lines, or both possible lines while its group is open), tap a group = its outgoing + incoming lines, tap the team again = team page, tap empty space = reset (capture-phase click handler on `#main .mbw`). Hint string `mbHint2`; legend only while lines show.
- Livestream + tracking everywhere use `capBar()` (the Home 'Today' look: red YouTube icon, yellow pin): Home, live card, race page, live sheet.
- Golden Day = golden band `.gdb` (tap → glossary detail `golden-day`); double-point races show `×2 Pts` (`x2txt()`, LS `x2v` = x | p | pts for the variants).
- Glossary: `#glossary-<id>` opens the detail page `pGlossD` (picture: SSL photo from photos.json > Wikimedia `gl_img.json` > lesson diagram `schSvg` > icon); the list opens it on tap.
- Sailor page: jersey without label (`JERS`), name keeps clear of it, fact box 'Races in Rio' (`rioStats`: team races + points) instead of 'Jersey #'. Gallery preloads; counter changes only together with the picture.
- Competition: no orange dot, no repeated title pill; GC 2023 line 'Gran Canaria · Champion'. Home: 'Latest results' header is the link (›), dividers `.sec.dv` above Sailors of the Day, Latest results, Highlights.
- Header morph: the slim bar's logo follows the scroll position linearly into the big logo; swap only at the very top (no crossfade). Tab pill sits behind the icon only.

## UI behaviour notes (2.17)
- Jerseys: `JERS2` (per team: body art `b`, `defs`, collar `c`/`c2`, zip `z`, number colours `n`/`s`, position `nx`/`ny`, size `fs`, sleeve text `t`, crest `cr`/`crs`, `ssl`) + renderer `jerSvg(code,no,id)` (long-sleeve body path `JBODY`, clip, shading, outline); `jerHtml` wraps it in `.s3jer`. Redrawn 29 Nov side by side with the HD RAID portraits of all 24 teams. Page header `.th` z-index 6 > `.s3jer` 1 (no overlap when scrolling).
- Photo zoom (`photoZoom`) pushes a history state (`phz`); back/system back closes the photo (capture-phase popstate), X calls history.back().
- Matchboard zoom: `MBZ` (LS `mbz`), `mbZoom(z,mx,my)` via CSS `zoom` on `.mbg`, − / % / + control `.mbzc`, two-finger pinch on `.mbw`; `mbLines` measures with offsetLeft/Top so lines fit at any zoom.
- Race page: Replay (`.rcb.trk2`) and Race Report side by side in `.rcbtns` again; capBar only before the start.
- Teams 'Sort' row `.tso2` left-aligned, full width. Home: `.sec.dv` dividers above News and Explore.
- Glossary: every one of the 95 terms has a long text `x` in all 19 `school/<lang>.json` (shown as `.gldx` on `pGlossD`).

## UI behaviour notes (2.18)
- Sailors of the Day header: today's entry = 'Sailors of the Day' only; any other day = same title + date (`sotdDt`), never 'yesterday' (string `sotdYd` is unused now). Divider in the swipe row shows the date too.
- Light theme contrast raised to WCAG AA for small text: `--gold:#8f5e00`, tab ink `--tbInk:#66718f`.
- Service worker `gcmb-v16`: app shell (navigation, .js, .css) falls back to the cached copy after 4 s on a slow network; data JSON stays network-first (no index.html fallback for JSON any more).
- `photos.json` exists as an empty skeleton (avoids a 404 on every start) – fill it as described under To do → Photos.
- Sailor hero design variants A/B/C (`s3Var`, `jAcc`, CSS `.s3va/.s3vb/.s3vc`): preview only, off by default; try with `?s3v=a|b|c` (stored in LS `s3v`, `?s3v=` resets). Waiting for Hansi's choice → then make the chosen one the default and delete the others.

## Open items (waiting for Hansi)
- Sailor page hero: pick variant A (kit hero), B (giant number) or C (collector card) – see 2.18 notes.
- OneSignal App ID (+ secret `ONESIGNAL_REST_KEY`) → push notifications go live.
- Feedback: Google Form link (prefilled link with entry IDs) from Hansi → in-app "Wunsch melden".

## Done
- GoatCounter live: `CFG.gc="ssl-gold-cup"` → https://ssl-gold-cup.goatcounter.com (events: start-app/start-browser, install = first launch from home screen per device – also counts iPhones, install-tap, install-guide-*, install-confirmed (Android only), lang-*, lang-auto-*/lang-manual-*). Open the app once with `?gcskip=1` on a device to exclude it from the stats (`?gcskip=0` undoes it).
- Sailors tab (variant A): segment Rio 2026 / Men / Women (`rank/ind.json`), sailor page tabs Overview / Results / Ranking (history chart) / Bio from `sp/<slug>.json`; ranked sailors outside Rio open `#sailorx-<slug>` (top 100 of each list have an sp file).
- Races show the actual start from Georacing (`timing.json` `s`/`plan`): “started 12:25”, planned time struck through.
