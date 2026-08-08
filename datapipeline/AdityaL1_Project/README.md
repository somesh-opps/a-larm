# A-LARM — Person A (Data + Model) Handoff

## Run order
```bash
pip install pandas numpy scikit-learn fastapi uvicorn joblib

python3 data_loader.py     # generates synthetic data (or edit to load real CSV)
python3 features.py        # sanity check feature engineering
python3 backtest.py        # THIS PRINTS YOUR PITCH NUMBERS - run this, screenshot the output
python3 model.py           # trains + saves the model to output/isolation_forest.joblib

uvicorn api:app --reload --port 8000
# then open http://localhost:8000/docs
```

## If you get real Aditya-L1 data
Edit `data_loader.py` → `load_real_data()`. Check your CSV's actual column
names first (`df.columns`), then fix the `rename_map`. Swap the call in
`api.py` from `generate_synthetic_data()` to `load_real_data("your_file.csv")`.
**Decide this within the first hour and don't switch back and forth.**

If you go real: also update `backtest.py`'s storm window — look up a known
geomagnetic storm date on NOAA SWPC's list that falls inside your data's time
range, and use the matching index instead of the injected synthetic centers.

## What to tell Person B (Backend + Risk Engine)
Point them at `http://localhost:8000/docs`. Their risk engine consumes:
- `sdi.final_sdi` (0-100) and `sdi.alert_level` (NORMAL/WATCH/WARNING/CRITICAL)
  → maps to satellite/GNSS/HF radio/power grid risk levels
- `contribution_breakdown` → feeds directly into their explainability output
  alongside their risk mapping, so one panel shows "why" + "what's at risk"
  together

They should build their own endpoints (e.g. `/risk`) that call this API
internally, or query it client-side — agree on this with them before you both
start coding independently.

## What to tell Person C (Frontend + Demo)
Two endpoints matter most:
- `GET /current` — poll every few seconds for the "live" dashboard view
  (call `POST /reset` right before a demo run to restart the clock)
- `GET /replay?start=2400&end=2650&step=5` — full array for the animated
  historical replay. The default range covers a full storm arc: quiet →
  rising → WARNING peak → decay. This is the centerpiece demo animation.

Also: `GET /backtest_summary` returns the validation numbers directly as
JSON if you want to render them live on the dashboard instead of a static slide.

## Your pitch line, exactly as validated
"We backtested our detection pipeline against known disturbance-shaped
events: 2 out of 2 detected at WARNING level or above, with a 0% false
positive rate during quiet periods."

If using synthetic data, be upfront: "We used synthetic telemetry shaped on
real historical storm profiles because live Aditya-L1 API access wasn't
feasible in the timeframe — the detection and validation methodology is the
real contribution, and it's built to drop in real data directly."
