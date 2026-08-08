# A-LARM Space Weather API

A-LARM is a powerful FastAPI-based backend designed for **Infrastructure Risk Mapping, SDI (Solar Dynamics Instrumentation) Telemetry Ingestion, Multi-Tier Alert Escalation & AI-Powered Event Briefings**. By actively monitoring space weather telemetry and providing robust alerts, A-LARM is geared toward mitigating risks for terrestrial and orbital infrastructure, particularly focused on Indian context and operational domains.

## 🚀 Features

- **SDI Telemetry Ingestion:** Continuous monitoring and processing of real-time space weather telemetry.
- **Multi-Tier Alert Escalation:** Advanced alert system detecting anomalies and escalating issues across predefined thresholds.
- **Infrastructure Risk Mapping:** Dynamic snapshots of risk levels to critical infrastructure caused by solar events.
- **AI-Powered Explanations:** Integration with the **Groq API** to generate actionable, natural-language space weather intelligence briefs for rapid decision-making.
- **High Performance:** Built on FastAPI with asynchronous MongoDB operations via Motor.

## 📖 How It Works

A-LARM serves as a centralized hub for monitoring, analyzing, and mitigating risks to critical Indian infrastructure from both terrestrial anomalies and space weather events.

1. **Telemetry & Sensor Ingestion:** Ground-level sensors deployed across vital infrastructure types (Bridges, Dams, Power Grids, Railways) constantly transmit telemetry (vibration, tilt, strain, soil moisture, and temperature). The system tracks the Structural Disruption Index (SDI) and maps these values to specific vulnerability zones in India, such as the Western Ghats or Himalayan Corridor.
2. **Space Weather Event Processing:** Beyond terrestrial data, A-LARM receives and processes complex space weather data (e.g., from the Aditya-L1 spacecraft). This includes solar wind metrics (speed, density), geomagnetic indices (Kp/Ap), and proton flux events.
3. **Dynamic Risk Evaluation:** The engine synthesizes live telemetry, geographic vulnerability scores (like monsoon or seismic risks), and space weather anomalies to output a composite real-time risk score for each monitored infrastructure zone.
4. **Intelligent Alerting & Escalation:** When a risk score breaches safe operational thresholds, A-LARM triggers structured alerts (e.g., `LANDSLIDE_WARNING`, `STRUCTURAL_STABILITY`). If alerts are ignored, the system's escalation module automatically escalates the warning to higher authorities (Local -> District -> National).
5. **AI-Driven Actionable Briefings:** A-LARM goes a step further by passing complex space weather events to a high-speed LLM via the **Groq API**. It transforms dense scientific data into concise (<100 words), operational intelligence briefs specifically tailored for Indian operators (like NAVIC, POSOCO, and ISRO), ensuring rapid incident response.
## 🛠️ Technology Stack

- **Framework:** [FastAPI](https://fastapi.tiangolo.com/) (Python)
- **Database:** MongoDB Atlas (accessed asynchronously using [Motor](https://motor.readthedocs.io/))
- **AI Integration:** [Groq API](https://console.groq.com/) for high-speed inference of intelligence briefs.
- **Data Validation:** Pydantic

## 📂 Project Structure

```text
A-LARM/
├── backend/
│   ├── main.py              # Application entry point & FastAPI setup
│   ├── db.py                # MongoDB connection manager
│   ├── models.py            # Pydantic data schemas
│   ├── requirements.txt     # Python dependencies
│   ├── routes/              # API Endpoints (Telemetry, Alerts, Risk, Intelligence)
│   ├── services/            # Core business logic (e.g., intelligence generation)
│   └── tests/               # Pytest test suite
└── readme.md                # This file
```

## ⚙️ Setup and Installation

### Prerequisites

- Python 3.10+
- MongoDB Atlas cluster (or local MongoDB instance)
- Groq API Key

### 1. Clone the Repository
```bash
git clone <repository_url>
cd A-LARM
```

### 2. Set Up a Virtual Environment
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate  # On Windows use: .venv\Scripts\activate
```

### 3. Install Dependencies
```bash
pip install -r requirements.txt
```

### 4. Environment Variables
Create a `.env` file in the `backend/` directory with the following variables:
```env
# MongoDB Atlas Connection URI
MONGODB_URI="mongodb+srv://<username>:<password>@cluster.mongodb.net/?retryWrites=true&w=majority"

# Groq API Key for AI Explanations
GROQ_API_KEY="your_groq_api_key_here"
```

### 5. Run the Server
Launch the FastAPI development server using `uvicorn`:
```bash
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```
The API will be accessible at `http://localhost:8000`.

## 📡 API Endpoints

Once running, you can explore the interactive API documentation at:
- **Swagger UI:** `http://localhost:8000/docs`
- **ReDoc:** `http://localhost:8000/redoc`

### Core Routes
- **`GET /health`** - Liveness probe & status.
- **`/api/telemetry/...`** - Submit and retrieve SDI telemetry.
- **`/api/alerts/...`** - Alert generation and escalation rules.
- **`/api/risk/...`** - Risk mapping and snapshots for infrastructure.
- **`/api/intelligence/...`** - Generate context-aware AI briefs on space weather events via Groq.

## 🧪 Testing

To run the test suite, ensure your `.env` is configured (you can use a separate test database) and execute:
```bash
pytest
```

## 🤝 Contributing
Contributions are welcome. Please ensure that all new features include appropriate tests and maintain asynchronous compatibility.
