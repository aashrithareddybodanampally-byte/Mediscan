# 🏥 MediScan — AI-Powered Medical Research Paper Analyzer

> Transforms complex medical research papers into structured, understandable insights using entirely local AI — no cloud APIs, no data leaves your machine.

---

## 📁 Project Structure

```
mediscan/
├── backend/
│   ├── main.py               # FastAPI application & all API endpoints
│   ├── document_parser.py    # PDF/DOCX/TXT extraction + section detection
│   ├── nlp_processor.py      # AI summarization, insights, verification, Q&A
│   └── requirements.txt      # Python dependencies
│
├── frontend/
│   ├── index.html
│   ├── vite.config.js
│   ├── package.json
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── index.css          # Global styles (navy/teal medical theme)
│       ├── pages/
│       │   ├── Landing.jsx    # Home page with features & CTA
│       │   └── Analysis.jsx   # Upload + analysis console
│       └── components/
│           ├── Navbar.jsx
│           ├── FileUpload.jsx
│           ├── RoleSelector.jsx
│           ├── ResultsDashboard.jsx  # Full results display
│           └── QAPanel.jsx           # Semantic Q&A interface
│
└── README.md
```

---

## 🔧 Prerequisites

- **Python 3.10+**
- **Node.js 18+** and **npm 9+**
- ~3 GB free disk space (for AI model cache)
- Internet connection for initial model download

---

## 🚀 Installation

### 1. Clone / extract the project

```bash
cd mediscan
```

### 2. Backend setup

```bash
cd backend

# Create virtual environment (recommended)
python -m venv venv

# Activate it
# Linux/macOS:
source venv/bin/activate
# Windows:
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Pre-download NLTK data (optional but recommended)
python -c "import nltk; nltk.download('punkt'); nltk.download('stopwords')"
```

**Environment Variables (.env)**
To enable the optional OpenAI summarization API (provides higher quality summaries), create a `.env` file in the `backend/` directory:
```env
OPENAI_API_KEY="your-openai-api-key"
USE_API="true"
```
If not provided, the application will automatically fall back to using local, open-source models.

> ⏱️ First-run model download: When you first call `/analyze`, Hugging Face will download:
> - `sshleifer/distilbart-cnn-12-6` (~700 MB) — summarization
> - `all-MiniLM-L6-v2` (~90 MB) — sentence embeddings
>
> These are cached at `~/.cache/huggingface/` and not re-downloaded.

### 3. Frontend setup

```bash
cd ../frontend
npm install
```

---

## ▶️ Running the Application

### Start the backend (Terminal 1)

```bash
cd backend
source venv/bin/activate  # if using venv
uvicorn main:app --reload --port 8000
```

You should see:
```
INFO: Uvicorn running on http://0.0.0.0:8000
```

### Start the frontend (Terminal 2)

```bash
cd frontend
npm run dev
```

You should see:
```
VITE v5.x.x  ready in xxx ms
➜  Local:   http://localhost:5173/
```

### Open the app

Navigate to **http://localhost:5173** in your browser.

---

## 🧠 How It Works

| Feature | Technology |
|---------|-----------|
| Summarization | `sshleifer/distilbart-cnn-12-6` via Hugging Face Transformers |
| Semantic Q&A | `all-MiniLM-L6-v2` + FAISS flat index (cosine similarity) |
| Internal Verification | Sentence embeddings + cosine similarity between conclusion & results |
| Evidence Scoring | Heuristic rules: study type + sample size + stat rigor |
| PDF Extraction | PyMuPDF (fitz) |
| DOCX Extraction | python-docx |
| Section Detection | Regex header pattern matching |
| Terminology | Rule-based dictionary with role-adaptive definitions |

---

## 📡 API Reference

| Endpoint | Method | Description |
|----------|--------|-------------|
| `GET /health` | GET | Health check |
| `POST /analyze` | POST | Upload file + role, returns full analysis JSON |
| `POST /qa` | POST | JSON `{question: string}`, returns answer from indexed paper |
| `GET /models/status` | GET | Check which models are loaded |

---

## ⚙️ Configuration

### Changing the summarization model

In `backend/nlp_processor.py`, change:
```python
SUMMARIZER_MODEL = "sshleifer/distilbart-cnn-12-6"
# Lighter alternative: "facebook/bart-large-cnn" (larger but higher quality)
# Very light option: "philschmid/bart-large-cnn-samsum" (~100MB)
```

### Speeding up first analysis

Pre-warm models at startup by uncommenting in `main.py`:
```python
from nlp_processor import get_summarizer, get_embedder
get_summarizer()
get_embedder()
```

---

## 🔧 Troubleshooting

**Q: "torch not found" or import errors**
```bash
pip install torch --index-url https://download.pytorch.org/whl/cpu
```

**Q: Analysis takes very long (>5 min)**
- This is normal on first run (model download)
- On subsequent runs, expect 1–3 minutes for a 10-page paper
- Consider using a lighter model (see Configuration above)

**Q: PDF text extraction returns empty**
- Some PDFs are image-only (scanned). These require OCR.
- Try: `pip install pytesseract` and add OCR fallback in `document_parser.py`

**Q: CORS errors in browser**
- Ensure backend is running on port 8000
- Check that `vite.config.js` proxy is pointing to `http://localhost:8000`

**Q: "No module named faiss"**
```bash
pip install faiss-cpu
```

**Q: Windows permission errors with venv**
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

---

## ⚠️ Disclaimer

MediScan is for **research and educational purposes only**.  
It does not constitute medical advice, diagnosis, or treatment.  
Always consult qualified healthcare professionals for medical decisions.

---

## 🛠️ Built With

- **Backend**: Python · FastAPI · Hugging Face Transformers · sentence-transformers · FAISS · PyMuPDF
- **Frontend**: React 18 · Vite · React Router · Lucide Icons · Axios
- **AI Models**: DistilBART (summarization) · MiniLM (embeddings)

---

*MediScan — Decode Medical Research, Locally.*