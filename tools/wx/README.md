# Wind forecast check (8 Dec 2026)

`probe.py` runs only inside a temporary GitHub Actions workflow, because the container cannot reach these APIs. It writes everything to an orphan branch.
- Georacing `weathers` for every Final Series race: the race-course anemometer gives **direction only**; `wind_strength` is always null.
- METAR **SBRJ** (Santos Dumont, on the bay shore about 1.5 km from Marina da Glória) and SBGL from the IEM ASOS archive.
- Open-Meteo historical forecasts: 17 models, 5 points, `cell_selection` land/sea/nearest. Previous-runs (day-ahead) and today's run.

## Result (12–18 Rio, 19 Nov–7 Dec, 133 hours, reference SBRJ)
- **SBRJ is a good reference.** Its direction agrees with Georacing on the course (median absolute difference 10°, no offset).
- **The old app setting was too light.** The default `best_match` = ECMWF IFS on a land grid cell (−22.95/−43.22, in the hills behind Botafogo):
  - 6.6 kn forecast against 10.3 kn measured, bias −3.8 kn, MAE 4.3
  - 46 % of hours within ±3 kn
- **Every model was too light on a land cell.** On sea cells the bias was smaller.
- **No model had real hour-to-hour or day-to-day skill.** Correlation r ≤ 0.5; day means r ≈ 0.3. Badly missed days:
  - 19–23 Nov: 12–15 kn measured, 4–7 forecast
  - 2 Dec: 11 measured, 3 forecast
  - 7 Dec: 6.7 measured, 2.7 forecast
- **Hour-of-day climatology alone (MAE 3.0) beat the old forecast.** The sea breeze peaks 14–17 Rio at about 11.5 kn.

| Option | Bias (kn) | MAE (kn) | Hours within ±3 kn |
|---|---|---|---|
| **New:** `gfs_seamless` + `cell_selection=sea` + 1.5 kn | 0.0 | 3.0 | 61 % |
| Same, day-ahead run (+1.9 kn) | – | 3.2 | – |
| Blend 0.5 × (GFS + offset) + 0.5 × climatology | – | 2.8 | 58 % |

The blend was not built: its climatology comes from only 19 days.

## App
`app.js`: `WXM`, `WXB`, `wxFix`. This applies to wind speed, gusts and direction only. Temperature, rain, cloud and pressure stay `best_match`, and waves come from the marine API.

The LS cache key is now `wx2`. Re-check after the event, or when the sea-breeze pattern changes: re-run the probe and `/tmp/wxan.py`-style scoring.

## Live check (8 Dec, morning, `live_check.py`)
- The app showed exactly the GFS sea-cell values + 1.5 kn.
- GFS's gust field on that cell came out **below the mean wind**: at 14:00 the mean was 10.1 kn and the gusts 7.4 kn, so the sheet showed "12–9".
- Fix: the app now sets gusts to at least 1.3 × the mean wind.

## 10 Dec: SSL race-area forecast (`scripts/wxfc.py`)
Hansi asked for an own forecast instead of one model. Data: METAR SBRJ 10 Nov–10 Dec, ten models' day-ahead forecasts (sea cell), hours 10–18 Rio, 261 h on 29–30 days, leave-one-day-out.

| Method | MAE (kn) | within ±3 kn | r (hours) | r (day means) |
|---|---|---|---|---|
| GFS sea + 1.5 (app until 10 Dec) | 2.96 | 55 % | 0.45 | 0.37 |
| best single raw model (GFS) | 3.41 | 51 % | 0.45 | 0.37 |
| hour-of-day climatology | 2.64 | 61 % | 0.46 | – |
| bias-corrected mean of 10 models | 2.97 | 59 % | 0.36 | 0.08 |
| ridge: 10 model speeds + climatology | 2.47 | 67 % | 0.55 | 0.27 |
| + u/v of GFS, ECMWF, ICON | 2.14–2.23 | 70–73 % | 0.65 | 0.62 |
| + cloud, radiation, land temperature, pressure, day aggregates (**used**, λ 300) | 2.07–2.09 | 75 % | 0.70 | 0.77–0.80 |

- ECMWF 0.25°, AIFS and Météo-France had almost no skill here on their own (r ≈ 0.1); the 9 km ECMWF, GFS and ICON carry the signal.
- Nowcast on top (shift the next hours by a share of the latest measured-minus-forecast difference): issue 12 h → +1 h MAE 2.86 → 1.85, +2 h 2.48 → 1.66, +3 h 2.42 → 1.74; issue 10 h helps little (the sea breeze has not set in).
- Direction: models' vector mean median error 26°; with 2 × the measured hour-of-day direction 17°. Sea breeze 12–18 h comes from 155–168° with high constancy.
- Caveats: features were chosen on the same CV, so expect slightly worse live numbers; 30 days of one season; reference is the airport on the shore.
