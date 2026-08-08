# 🛰️ A-LARM — Aditya-L1 Space-Weather Intelligence & Early-Warning Pipeline

> 🚨 **From L1 space-weather telemetry to actionable early warnings.**

**A-LARM** is an end-to-end space-weather monitoring and early-warning system built around **Aditya-L1 observations**. The project takes scientific telemetry from the **PRADAN/ISSDC data ecosystem**, processes the native **CDF (Common Data Format)** products from the SWIS/ASPEX instrument pipeline, extracts physically meaningful plasma and flux features, identifies anomalous disturbance episodes, converts them into structured event information, and exposes the resulting intelligence through a highly-performant backend API for the Mission Control and Analytics interfaces.

The central idea is to bridge the gap between **raw scientific observations** and **operator-facing decisions**:

``` text
Aditya-L1 / PRADAN
       │
       ▼
SWIS / ASPEX Level-2 CDF
       │
       ▼
CDF inspection & extraction
       │
       ▼
Cleaning + time alignment + feature engineering
       │
       ├──────────────► Plasma parameters
       │                • Proton density
       │                • Proton bulk speed
       │                • Proton thermal speed
       │                • Alpha density
       │                • Alpha bulk speed
       │                • Alpha thermal speed
       │
       ├──────────────► Energy / flux signatures
       │                • 50-bin energy spectra
       │                • Differential energy flux
       │                • Sector-resolved flux
       │
       └──────────────► Spacecraft context
                        • GSE position
                        • Observation time
       │
       ▼
Anomaly / event detection
       │
       ▼
Event characterization + SDI
       │
       ▼
Structured Event JSON
       │
       ▼
Backend API
       │
       ├──────────────► Mission Control
       └──────────────► Analytics / Event Replay
```

------------------------------------------------------------------------

## 🌟 1. Project Highlights

### 📡 1.1 Real Aditya-L1 Data Acquisition

The project is not limited to simulated telemetry. Real SWIS Level-2
files were obtained through the **PRADAN/ISSDC download workflow**.

The acquisition pipeline downloaded **30 SWIS Level-2 CDF files**
covering the available requested date range in the generated download
batch.

The downloaded products follow the PRADAN directory structure and are
stored locally under:

``` text
data/raw/pradan1.issdc.gov.in/
```

The downloader supports:

-   Session-authenticated PRADAN downloads
-   Multiple Level-2 CDF products
-   Resume of interrupted `.part` files
-   Skipping completed files
-   Retry handling
-   HTTP range requests
-   Session keep-alive
-   Preservation of the original PRADAN directory structure

The download utility was generated from the authenticated PRADAN session
and was used only for the data acquisition stage.

> **Security note:** PRADAN session cookies/tokens must never be
> committed to GitHub or included in documentation. Use a fresh
> authenticated session when necessary.

------------------------------------------------------------------------

## 🔬 2. Scientific Data Source

### 🛰️ Aditya-L1 → SWIS / ASPEX

The primary scientific data used by A-LARM comes from the **SWIS
instrument of ASPEX onboard Aditya-L1**.

The downloaded Level-2 CDF products contain time-dependent measurements
and derived quantities that can be used to characterize the solar-wind
plasma environment.

The inspected SWIS Level-2 data contains variables including:

``` text
epoch_for_cdf_mod
proton_density
proton_bulk_speed
proton_xvelocity
proton_yvelocity
proton_zvelocity
proton_thermal
alpha_density
alpha_bulk_speed
alpha_thermal
```

These variables provide a significantly richer scientific basis than the
original synthetic telemetry schema.

------------------------------------------------------------------------

# 🧬 3. Raw CDF → Scientific Variables

The first important processing stage is understanding the structure of
the CDF rather than treating the file as a generic table.

Each CDF variable has metadata describing:

-   Variable name
-   Data type
-   Dimensions
-   Units
-   Fill values
-   Time dependency
-   Physical meaning
-   Valid ranges
-   Scaling
-   Derived-variable information

For example:

``` text
proton_density
    ├── Units: #/cm3
    ├── Dependency: epoch_for_cdf
    └── Meaning: Proton number density

proton_bulk_speed
    ├── Units: km/s
    ├── Dependency: epoch_for_cdf
    └── Meaning: Proton bulk speed

proton_thermal
    ├── Units: km/s
    ├── Dependency: epoch_for_cdf
    └── Meaning: Proton thermal speed
```

This metadata-driven approach is important because the pipeline
preserves the physical meaning and units of the original scientific
product.

------------------------------------------------------------------------

# ⚡ 4. Energy-Resolved SWIS Flux Data

A major strength of the dataset is that the pipeline also exposes
energy-resolved measurements.

The inspected THA/SWIS products contain:

``` text
energy_center_mod
integrated_flux_mod
```

with:

``` text
17275 time records
×
50 energy bins
```

The energy bins span approximately:

``` text
125 eV → 17.66 keV
```

The `integrated_flux_mod` variable represents differential energy flux
across these energy steps.

This allows A-LARM to move beyond simple scalar telemetry and analyze
**energy-dependent plasma signatures**.

Conceptually:

``` text
                 Energy
                   ▲
                   │
        17 keV ────┤        ▓▓
                   │      ▓▓▓▓
         5 keV ────┤   ▓▓▓▓▓▓
                   │ ▓▓▓▓▓▓▓
       125 eV ─────┤░░░░░░░░
                   └────────────────► Time
```

The resulting spectrogram is one of the most important scientific
visualizations for the Analytics interface.

------------------------------------------------------------------------

# 🧭 5. Sector-Level Measurements

The SWIS/THA products also expose sector-specific flux measurements.

Examples include:

``` text
integrated_flux_s15_mod
integrated_flux_s16_mod
integrated_flux_s17_mod
integrated_flux_s18_mod
integrated_flux_s19_mod
```

and corresponding sector variables for THA-1.

These measurements provide additional directional information that can
be used when characterizing a candidate disturbance.

The architecture therefore supports both:

``` text
Global / integrated flux
```

and:

``` text
Sector-resolved flux
```

instead of reducing the entire observation to a single scalar.

------------------------------------------------------------------------

# 🚀 6. Spacecraft Context

The data products also provide spacecraft position in GSE coordinates:

``` text
spacecraft_xpos
spacecraft_ypos
spacecraft_zpos
```

with units of kilometres.

These variables allow the pipeline to retain the observation context
alongside the plasma measurements.

The final event representation can therefore contain not only:

``` text
"What happened?"
```

but also:

``` text
"When did it happen?"
"Where was the spacecraft?"
"What plasma parameters changed?"
"What energy range was affected?"
```

------------------------------------------------------------------------

# ⏱️ 7. Time Handling

The CDF products use CDF Epoch timestamps.

The pipeline therefore treats time as a first-class variable rather than
relying on row numbers.

The inspected products contain:

``` text
epoch_for_cdf_mod
```

which is linked to the observation/scanning cycle.

The general processing sequence is:

``` text
CDF Epoch
   ↓
UTC datetime
   ↓
Chronological sorting
   ↓
Time-aligned observations
   ↓
Feature windows
   ↓
Candidate event intervals
```

Time normalization is essential for:

-   rolling baselines
-   rate-of-change calculations
-   event duration
-   event onset
-   peak detection
-   replay
-   historical analysis

------------------------------------------------------------------------

# 🧹 8. Data Cleaning & Preparation

Before anomaly detection, the raw scientific variables must be converted
into analysis-ready arrays.

The preprocessing stage is responsible for:

1.  Reading CDF variables
2.  Converting values into numerical arrays
3.  Converting CDF Epoch to UTC timestamps
4.  Handling fill values / invalid measurements
5.  Identifying missing values
6.  Preserving physical units
7.  Sorting observations chronologically
8.  Aligning variables to a common time axis
9.  Preparing energy-resolved matrices
10. Generating a clean intermediate representation

For flux data, missing values are expected in some energy bins. They
must not automatically be interpreted as zero physical flux.

Conceptually:

``` text
Raw CDF
  │
  ├── metadata
  ├── time
  ├── plasma variables
  ├── energy bins
  ├── flux matrices
  └── spacecraft context
          │
          ▼
    validation / cleaning
          │
          ▼
    analysis-ready data
```

------------------------------------------------------------------------

# ⚙️ 9. Feature Engineering

A-LARM uses adaptive features rather than relying exclusively on fixed
global thresholds.

The original detection architecture defines:

### Rolling baseline

For every parameter:

``` text
rolling mean
rolling standard deviation
```

### Z-score

``` text
z = (current - rolling_mean) / rolling_std
```

This measures how far the current measurement has moved away from its
local baseline.

### Rate of change

The pipeline also computes short-term changes:

``` text
ROC = change over N observations / N
```

This is important because a space-weather disturbance is not necessarily
defined only by an extreme absolute value.

A rapid transition can itself be a meaningful signal.

------------------------------------------------------------------------

# 🎯 10. Multivariate Anomaly Detection

The original A-LARM detection architecture combines two complementary
approaches.

## 📊 10.1 Statistical SDI

The statistical component is:

-   deterministic
-   explainable
-   available for every observation
-   suitable for parameter contribution analysis

The conceptual flow is:

``` text
Raw parameter
      ↓
Adaptive baseline
      ↓
Z-score
      ↓
Clipped / normalized anomaly
      ↓
Weighted combination
      ↓
Statistical SDI
```

The existing model architecture assigns weights to the major telemetry
parameters and converts the combined anomaly into a 0--100 score.

------------------------------------------------------------------------

## 🌲 10.2 Isolation Forest

The second component is an unsupervised machine-learning detector.

The Isolation Forest receives:

``` text
parameter z-scores
+
rates of change
```

and learns the multivariate structure of normal observations.

This allows the system to detect combinations of variables that do not
look normal even when no individual parameter crosses a simple fixed
threshold.

The architecture is:

``` text
Scientific telemetry
        ↓
Feature engineering
        ↓
z-scores + ROC
        ↓
Isolation Forest
        ↓
ML anomaly score
```

------------------------------------------------------------------------

# 💡 11. Explainability

A critical design decision is that A-LARM does not stop at:

> "Anomaly detected."

The system also attempts to answer:

> **"Why was this observation classified as anomalous?"**

The statistical SDI therefore maintains parameter-level contribution
values.

Example:

``` json
{
  "proton_bulk_speed": 42.1,
  "proton_density": 31.6,
  "proton_thermal": 14.7,
  "flux_signature": 11.6
}
```

These values can directly power the frontend's:

``` text
WHY THIS EVENT
```

panel.

This is one of the core differentiators of the architecture.

------------------------------------------------------------------------

# 🏁 12. Final SDI

The final Space-weather Disturbance Index (SDI) combines:

``` text
Explainable statistical anomaly
+
ML anomaly score
```

The existing architecture uses a blended score:

``` text
Final SDI =
    Statistical component
    +
    ML anomaly component
```

and normalizes the result to:

``` text
0 → 100
```

The current alert categories are:

        SDI Alert
  --------- ----------
      0--30 NORMAL
     30--60 WATCH
     60--80 WARNING
    80--100 CRITICAL

These thresholds are part of the current detection architecture and
should be treated as configurable rather than universal scientific
thresholds.

------------------------------------------------------------------------

# 🔍 13. Candidate Event Detection

The pipeline does not treat every anomalous observation as a separate
event.

Instead, anomalous observations are grouped into candidate disturbance
episodes.

Conceptually:

``` text
Individual observations
        │
        ▼
Anomaly scores
        │
        ▼
Threshold / persistence logic
        │
        ▼
Continuous anomalous interval
        │
        ▼
Candidate event
```

A candidate event can then be characterized using:

-   Start time
-   End time
-   Duration
-   Peak anomaly
-   Peak SDI
-   Dominant parameters
-   Energy-flux signature
-   Plasma signature
-   Spacecraft context

This transforms a stream of numbers into a meaningful event object.

------------------------------------------------------------------------

# 📝 14. Event Characterization

Once a candidate event is detected, the system should enrich it with
physical evidence.

The characterization layer can combine:

``` text
SWIS plasma parameters
+
Energy-dependent flux
+
Sector information
+
Spacecraft position
+
Anomaly progression
```

The output is no longer simply:

``` text
EVENT = TRUE
```

but:

``` text
EVENT
├── temporal signature
├── plasma signature
├── energy/flux signature
├── anomaly signature
├── severity
└── contributing parameters
```

This event-level abstraction is what allows the frontend to display a
coherent explanation.

------------------------------------------------------------------------

# 🔗 15. Event JSON --- The Integration Boundary

After processing, the scientific pipeline should produce a structured
event representation.

The JSON is the bridge between:

``` text
Scientific processing
```

and:

``` text
Backend / frontend
```

A representative event object is:

``` json
{
  "event_id": "EP-2026-07-02-001",
  "start_time": "2026-07-02T10:42:00Z",
  "end_time": "2026-07-02T11:24:00Z",
  "duration_minutes": 42,

  "sdi": {
    "final_sdi": 72.4,
    "statistical_sdi": 68.9,
    "ml_anomaly_score": 77.6,
    "alert_level": "WARNING"
  },

  "plasma": {
    "proton_density": 12.3,
    "proton_bulk_speed": 612.4,
    "proton_thermal": 84.2,
    "alpha_density": 0.51,
    "alpha_bulk_speed": 628.1,
    "alpha_thermal": 91.4
  },

  "drivers": [
    {
      "parameter": "proton_bulk_speed",
      "contribution_pct": 42.1
    },
    {
      "parameter": "proton_density",
      "contribution_pct": 31.6
    }
  ],

  "signature": {
    "energy_flux_anomaly": true,
    "plasma_anomaly": true
  }
}
```

**Important:** this is the logical contract/example. The exact
production JSON schema should match the project's final event JSON file
and should be treated as the single source of truth for downstream
integration.

------------------------------------------------------------------------

# 🏗️ 16. Backend Architecture & Tech Stack

The backend is intentionally separated from the scientific processing pipeline.

The scientific pipeline answers:
> **What happened in the telemetry?**

The backend answers:
> **How should the application intelligently serve and escalate that information?**

**Backend Tech Stack:**
- **Framework:** FastAPI (Python 3.10+) with `asyncio` for non-blocking performance.
- **Database:** MongoDB Atlas via the asynchronous `motor` driver.
- **AI Integration:** Groq API (Llama-3-70b) for ultra-fast, contextual intelligence briefings and root cause analysis.
- **Data Validation:** Pydantic for rigid schema enforcement.

The architecture flows as follows:

``` text
      solar_events.json (Simulated SWIS stream)
                  │
                  ▼
          ┌───────────────┐
          │   feeder.py   │ (Background Async Task)
          └───────┬───────┘
                  │
                  ▼
            MongoDB Atlas (Telemetry Collection)
                  │
          ┌─────────┴─────────┐
          │    FastAPI API    │
          └─────────┬─────────┘
                    │
        ┌───────────┼───────────┐
        ▼           ▼           ▼
   Telemetry      Alerts      Groq LLM
   Endpoints     Engine     Explainer/Briefs
        │           │           │
        └───────────┼───────────┘
                    ▼
                Frontend
```

------------------------------------------------------------------------

# 📜 17. Backend API Contract

The current backend architecture exposes comprehensive endpoints tailored for operational visualization and alerts.

## `POST /api/telemetry/ingest`
Ingests new SDI telemetry events directly into MongoDB. In production, this would be the webhook receiving live Aditya-L1 data.

## `GET /api/telemetry/status`
Returns the absolute latest telemetry event, along with an enriched `system_status` (calculated via `risk_engine.py` and `alert_engine.py`). 
**Used by:** The Mission Control dashboard to display live state and dynamic status bars.

## `GET /api/telemetry/history?limit=60`
Returns a historical array of recent events.
**Used by:** The Analytics dashboard to render historical trend graphs and sparklines.

## `GET /api/intelligence/briefing`
Invokes the Groq API to dynamically generate a natural language, executive-level space weather briefing summarizing recent activity and threat vectors.

## `GET /health`
Provides a basic liveness probe returning UTC timestamps and service status.

------------------------------------------------------------------------

# 🛡️ 18. Backend Responsibility

The backend acts as the intelligent routing and storage layer. It is responsible for:

- **Continuous Ingestion:** Running background tasks (`feeder.py`) to continuously ingest and persist telemetry data to MongoDB.
- **Dynamic Risk Evaluation:** Evaluating incoming telemetry against the `risk_engine` to assess impacts on critical Indian infrastructure (GNSS, HF Radio, Power Grids).
- **Explainable AI:** Using `explainer.py` to route severe alerts to Groq's LLM, converting raw mathematical anomalies into plain-English "Root Cause" explanations and recommended authority actions.
- **Stable Contracts:** Exposing strongly-typed endpoints decoupled from the scientific processing code.

The frontend therefore does **not** need to understand CDF files or execute LLM calls directly. That separation is deliberate.

------------------------------------------------------------------------

# 💻 19. Frontend Integration

The frontend is divided into two primary operational views.

## Mission Control

Designed for rapid situational awareness.

It presents:

``` text
Current state
     ↓
Telemetry
     ↓
SDI
     ↓
Alert level
     ↓
Why this event?
     ↓
Potential impact
```

The goal is not to expose every scientific variable.

The goal is to answer:

> **"What is happening right now, how severe is it, and why?"**

------------------------------------------------------------------------

## Analytics

Designed for technical investigation.

It exposes:

-   Historical anomaly activity
-   Physical signatures
-   Analysis pipeline
-   Candidate event catalog
-   Event start time
-   Event duration
-   Anomaly points
-   Peak anomaly
-   Historical event progression

This view allows a technical user or judge to inspect the evidence
behind the alert.

------------------------------------------------------------------------

# ⏪ 20. Historical Event Replay

The replay system is one of the main demonstration features.

Instead of showing a static dashboard:

``` text
Event detected
```

the frontend can reconstruct the progression:

``` text
QUIET
  ↓
BASELINE DRIFT
  ↓
ANOMALY ONSET
  ↓
RISING DISTURBANCE
  ↓
WARNING
  ↓
PEAK
  ↓
DECAY
  ↓
RECOVERY
```

This makes the detection pipeline visually understandable.

The replay API provides the sequence while the frontend controls:

-   Playback speed
-   Current timestamp
-   Chart position
-   SDI animation
-   Alert transitions
-   Event annotations

------------------------------------------------------------------------

# 🔄 21. Current Data Pipeline vs Synthetic Fallback

The original A-LARM backend was designed with a synthetic-data fallback
so that development could continue before real Aditya-L1 data was
available.

The fallback schema contains:

``` text
timestamp
proton_flux
solar_wind_speed
density
temperature
```

and synthetic disturbance events can be injected for development and
backtesting.

This was useful for building:

-   Feature engineering
-   Isolation Forest
-   SDI logic
-   API contracts
-   Frontend replay

However, the project has now progressed to real SWIS Level-2 CDF
acquisition and inspection.

Therefore:

> **Synthetic telemetry should be treated as a development/backtesting
> fallback, not as a substitute for the real Aditya-L1 data pipeline.**

The production integration should map the real SWIS variables into the
final event schema.

------------------------------------------------------------------------

# 📈 22. Real Data Integration Status

Current data-side progress:

``` text
[✓] PRADAN data acquisition
[✓] 30 SWIS Level-2 CDF files downloaded
[✓] CDF structure inspected
[✓] Plasma variables identified
[✓] Energy-resolved flux variables identified
[✓] Sector-level flux variables identified
[✓] Spacecraft position variables identified
[✓] Time structure identified
[✓] Raw numerical arrays successfully read
[✓] Missing/NaN values observed and identified
[ ] Final production preprocessing pipeline
[ ] Real-data feature extraction
[ ] Real-data event detection
[ ] Final event JSON generation
[ ] Backend connected to production event JSON
[ ] Frontend connected to production event stream
```

The checklist should be updated as each production integration stage is
completed.

------------------------------------------------------------------------

# 📁 23. Repository Structure

A recommended project structure is:

``` text
AdityaL1_Project/
│
├── data/
│   ├── raw/
│   │   └── pradan1.issdc.gov.in/
│   │       └── al1/
│   │           └── protected/
│   │               └── downloadData/
│   │                   └── aspex/
│   │                       └── swis/
│   │                           └── level2/
│   │
│   ├── processed/
│   │   ├── cleaned/
│   │   ├── features/
│   │   └── events/
│   │
│   └── synthetic/
│
├── scripts/
│   ├── swis_download.py
│   ├── read_cdf.py
│   ├── preprocess.py
│   ├── feature_engineering.py
│   ├── detect_events.py
│   └── generate_events_json.py
│
├── model/
│   ├── model.py
│   ├── features.py
│   └── isolation_forest.joblib
│
├── output/
│   ├── scored_data.csv
│   └── events.json
│
├── backend/
│   ├── api.py
│   ├── data_loader.py
│   └── ...
│
├── frontend/
│   └── ...
│
└── README.md
```

Actual filenames may differ; the important principle is to maintain a
clean separation between raw data, processing, model output, backend,
and frontend.

------------------------------------------------------------------------

# 🔗 24. End-to-End Data Lineage

A-LARM is designed so that every dashboard alert can be traced back
through the pipeline.

``` text
Dashboard Alert
      │
      ▼
Backend API response
      │
      ▼
Event JSON
      │
      ▼
Detected event
      │
      ▼
Anomaly features
      │
      ▼
Processed SWIS observation
      │
      ▼
Original CDF record
      │
      ▼
PRADAN / ISSDC
      │
      ▼
Aditya-L1 observation
```

This data lineage is important for scientific credibility and debugging.

------------------------------------------------------------------------

# 🏛️ 25. Why This Architecture Matters

A-LARM is not simply:

``` text
CSV → ML → dashboard
```

It is a complete scientific-to-operational pipeline:

``` text
Spacecraft
   ↓
Scientific data archive
   ↓
Instrument-level CDF
   ↓
Scientific variable extraction
   ↓
Physical feature engineering
   ↓
Anomaly detection
   ↓
Event characterization
   ↓
Severity / SDI
   ↓
Structured machine-readable event
   ↓
Backend API
   ↓
Operational visualization
```

The architecture therefore separates three different concerns:

### Scientific layer

``` text
What does the spacecraft measure?
```

### Intelligence layer

``` text
What constitutes an unusual event?
```

### Operational layer

``` text
What should an operator see and act on?
```

------------------------------------------------------------------------

# 💎 26. Core Technical Contributions

The main contributions of the project are:

### 1. Real Aditya-L1 data ingestion

Direct use of SWIS Level-2 CDF products rather than relying exclusively
on synthetic telemetry.

### 2. CDF-aware scientific processing

The pipeline understands CDF metadata, dimensions, dependencies, units,
fill values, and energy-resolved arrays.

### 3. Multivariate anomaly detection

The system combines adaptive statistical features with an unsupervised
Isolation Forest approach.

### 4. Explainable anomaly scoring

Every significant alert can be decomposed into contributing parameters
rather than producing an unexplained black-box score.

### 5. Event-level abstraction

Individual anomalous measurements are transformed into candidate
disturbance episodes.

### 6. Energy-resolved physical evidence

50-bin energy flux data provides a spectrogram-level signature for event
characterization.

### 7. Machine-readable event contract

The scientific output is converted into structured JSON that can be
consumed independently by backend and frontend systems.

### 8. API-first architecture

The backend provides stable endpoints for live state, historical replay,
health, and validation.

### 9. Operator-focused visualization

Mission Control emphasizes:

``` text
Detect → Explain → Assess
```

while Analytics emphasizes:

``` text
Inspect → Validate → Characterize
```

------------------------------------------------------------------------

# 🔬 27. Scientific Transparency

The project distinguishes between:

### Real data

Actual Aditya-L1 SWIS Level-2 CDF products acquired through
PRADAN/ISSDC.

### Synthetic data

Synthetic telemetry used during early development, API development,
model prototyping, and controlled demonstrations.

This distinction should always be maintained in presentations,
documentation, and evaluation.

If an evaluation result is based on synthetic data, it must be
explicitly labelled as such.

------------------------------------------------------------------------

# 🔁 28. Reproducibility

A reproducible run should follow:

``` text
1. Acquire data
2. Inspect CDF
3. Extract variables
4. Clean and align time series
5. Generate features
6. Run anomaly detection
7. Group candidate events
8. Characterize events
9. Generate events.json
10. Start backend
11. Connect frontend
12. Replay / inspect events
```

Example development commands:

``` bash
# Create environment
python -m venv .venv

# Windows
.venv\Scripts\activate

# Install dependencies
pip install pandas numpy scipy scikit-learn cdflib fastapi uvicorn joblib

# Inspect CDF
python scripts/read_cdf.py

# Run preprocessing
python scripts/preprocess.py

# Generate features
python scripts/feature_engineering.py

# Detect events
python scripts/detect_events.py

# Generate event JSON
python scripts/generate_events_json.py

# Start API
uvicorn backend.api:app --reload --port 8000
```

Then:

``` text
http://localhost:8000/docs
```

can be used to inspect the API contract.

------------------------------------------------------------------------

# 🔒 29. Data Security

Never commit:

``` text
PRADAN session cookies
OAuth tokens
JSESSIONID
authentication headers
private credentials
API secrets
```

Add sensitive/local artifacts to `.gitignore`.

Example:

``` gitignore
.env
*.token
*.cookie
credentials.json

# Raw scientific data if too large/private
data/raw/

# Generated artifacts
*.part

# Python
__pycache__/
.venv/
```

------------------------------------------------------------------------

# 🧠 30. Development Philosophy

The project follows an important architectural principle:

> **The frontend should never need to understand the raw scientific data
> format.**

The CDF layer is a scientific ingestion concern.

The model layer is an intelligence concern.

The JSON event layer is the integration contract.

The backend is the service layer.

The frontend is the operational visualization layer.

Therefore:

``` text
CDF
 │
 ▼
Scientific Pipeline
 │
 ▼
Event JSON
 │
 ▼
API
 │
 ▼
UI
```

Each layer can evolve independently as long as the contract remains
stable.

------------------------------------------------------------------------

# 🏆 31. Final System

The final A-LARM system can be summarized as:

``` text
                 ADITYA-L1
                    │
                    ▼
              PRADAN / ISSDC
                    │
                    ▼
              SWIS Level-2
                    │
                    ▼
                 CDF DATA
                    │
          ┌─────────┴─────────┐
          ▼                   ▼
     Plasma data          Flux spectra
          │                   │
          └─────────┬─────────┘
                    ▼
             PREPROCESSING
                    │
                    ▼
          FEATURE ENGINEERING
                    │
          ┌─────────┴─────────┐
          ▼                   ▼
    Statistical SDI     Isolation Forest
          │                   │
          └─────────┬─────────┘
                    ▼
              FINAL SDI
                    │
                    ▼
           EVENT DETECTION
                    │
                    ▼
          EVENT CHARACTERIZATION
                    │
                    ▼
              EVENTS.JSON
                    │
                    ▼
                 FASTAPI
                    │
          ┌─────────┴─────────┐
          ▼                   ▼
   MISSION CONTROL        ANALYTICS
          │                   │
          └─────────┬─────────┘
                    ▼
             EARLY WARNING
```

------------------------------------------------------------------------

# 📌 32. One-Line Project Summary

> **A-LARM transforms Aditya-L1 SWIS space-weather observations into
> explainable disturbance intelligence through a complete CDF → feature
> → anomaly → event → JSON → API → operational-dashboard pipeline.**

------------------------------------------------------------------------

## 📊 Status

**Project stage:** Real-data integration + scientific pipeline
development

**Primary data source:** Aditya-L1 / ASPEX / SWIS Level-2

**Primary data format:** CDF

**Detection:** Statistical anomaly scoring + Isolation Forest

**Output:** Structured event JSON

**Backend:** FastAPI

**Frontend:** Mission Control + Analytics

**Core objective:** Early detection, explanation, and operational
characterization of space-weather disturbances.
