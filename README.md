# SpamGuard AI – Intelligent Spam Email Detection System

SpamGuard AI is a full-stack, AI-powered email threat detection platform that classifies incoming messages as **SPAM** or **HAM** (legitimate) in real time using a TensorFlow/Keras **Bidirectional LSTM** neural network, a **FastAPI** REST backend, **MongoDB** persistence, and a responsive **React + TypeScript + Tailwind CSS** cybersecurity dashboard.

---

## Table of Contents

1. [Problem Statement](#problem-statement)
2. [Objectives](#objectives)
3. [Technologies Used](#technologies-used)
4. [System Architecture](#system-architecture)
5. [Machine Learning Workflow](#machine-learning-workflow)
6. [Dataset Details](#dataset-details)
7. [Model Architecture & Evaluation](#model-architecture--evaluation)
8. [Project Structure](#project-structure)
9. [Installation Instructions](#installation-instructions)
10. [Running the Application](#running-the-application)
11. [API Documentation](#api-documentation)
12. [Security Measures](#security-measures)
13. [Screenshots](#screenshots)
14. [Future Enhancements](#future-enhancements)

---

## Problem Statement

Unwanted bulk mail, promotional spam, and credential-harvesting phishing messages overwhelm inboxes and pose severe security risks to individuals and organizations. Traditional rule-based filters rely on brittle keyword blacklists that struggle to adapt to evolving wording patterns and obfuscated phrasing. There is a clear need for an intelligent, automated classification system capable of capturing sequential context in email text and surfacing transparent confidence metrics and historical threat analytics.

---

## Objectives

- Build an end-to-end NLP deep learning pipeline in Python and TensorFlow/Keras using tokenization, sequence padding, word embeddings, and a Bidirectional LSTM architecture.
- Prevent data leakage through pre-split deduplication, stratified splitting (70% / 15% / 15%), and training-only tokenizer fitting.
- Serve real-time single and bulk CSV predictions via a validated FastAPI REST backend without hardcoded or mocked outputs.
- Persist analyzed email logs and classification telemetry in MongoDB for search, filtering, deletion, and live analytics aggregation.
- Deliver a responsive, cybersecurity-themed SaaS dashboard with light/dark themes, interactive Recharts visualizations, model transparency metrics, and model-driven token attribution explanations.

---

## Technologies Used

### Frontend
- **React 19 + Vite + TypeScript** – Strict type-safe SPA architecture
- **Tailwind CSS** – Responsive SaaS UI with Light and Dark theme modes
- **Recharts** – Pie/Donut, Bar, Area, and Epoch Training Line charts
- **Lucide React** – Crisp vector icon set
- **Axios** – HTTP client for backend API communication

### Backend & ML
- **Python 3.12** & **FastAPI / Uvicorn** – High-performance REST API
- **TensorFlow / Keras** – Bidirectional LSTM neural network
- **Pandas & NumPy** – Dataset processing and vectorized batching
- **Scikit-learn** – Stratified dataset splitting and classification metrics
- **NLTK** – English stopword filtering (with built-in offline fallback)

### Database & Infrastructure
- **MongoDB** (`pymongo`) – Classification history and analytics aggregation
- **Docker / Docker Compose** – Reproducible local MongoDB instance

---

## System Architecture

```
+----------------------------+       HTTP / JSON & Multipart CSV       +-----------------------------+
|  React + Vite + TypeScript | <-------------------------------------> |     FastAPI REST Backend    |
|  Tailwind CSS + Recharts   |         (Vite Dev Proxy / CORS)         |   Validation & Sanitization |
+----------------------------+                                         +--------------+--------------+
                                                                                      |
                                                     +--------------------------------+--------------------------------+
                                                     |                                                                 |
                                                     v                                                                 v
                                      +------------------------------+                                 +-------------------------------+
                                      |   TensorFlow BiLSTM Engine   |                                 |       MongoDB Database        |
                                      |  Saved .keras + tokenizer    |                                 |   email_history Collection    |
                                      |  Token Occlusion Attribution |                                 |   Aggregations & Indexes      |
                                      +------------------------------+                                 +-------------------------------+
```

---

## Machine Learning Workflow

1. **Acquisition**: Loads `enron_spam_data.csv` via `ml/download_dataset.py` (with clear manual fallback instructions if offline).
2. **Preprocessing (`ml/preprocessing.py`)**:
   - Merges email `Subject` and `Message` fields.
   - Decodes HTML entities and strips HTML tags and `Subject:` prefix artifacts.
   - Converts text to lowercase and replaces punctuation/non-alphanumeric characters with word boundaries.
   - Filters English stopwords and short single-character artifacts.
3. **Deduplication & Leakage Prevention**: Removes exact cleaned-text duplicates **before** splitting (`3,614` duplicates removed), then performs a stratified `70% / 15% / 15%` train/validation/test split.
4. **Tokenization & Padding**: Fits `Tokenizer(num_words=20000, oov_token="<OOV>")` **exclusively** on the training set and pads sequences (`maxlen=150`, `padding="post"`, `truncating="post"`).
5. **Training**: Trains a `Bidirectional(LSTM)` model with `EarlyStopping` (monitoring `val_loss`, restoring best weights) and `ReduceLROnPlateau`.
6. **Evaluation & Serialization**: Evaluates Accuracy, Precision, Recall, F1-Score, ROC-AUC, and Confusion Matrix on the held-out test set, then saves:
   - `backend/ml/saved_model/spamguard_lstm.keras`
   - `backend/ml/tokenizer/tokenizer.json`
   - `backend/ml/saved_model/model_metadata.json`
7. **Real-Time Inference & Attribution (`ml/predict.py`)**: Loads saved artifacts once at startup, returns real BiLSTM probabilities, and computes batched token-occlusion sensitivity to highlight which words in the submitted email pushed the score toward SPAM or HAM.

---

## Dataset Details

- **Dataset**: Enron-Spam Public Email Corpus ([MWiechmann/enron_spam_data](https://github.com/MWiechmann/enron_spam_data))
- **Raw Records**: `33,716` emails
- **Non-Empty Cleaned Records**: `33,658`
- **Duplicates Removed Before Split**: `3,614`
- **Unique Corpus Size**: `30,044` (`15,527` HAM / `14,517` SPAM)
- **Stratified Splits**:
  - Training set: `21,030` (70%)
  - Validation set: `4,507` (15%)
  - Test set (held out): `4,507` (15%)

### Manual Dataset Setup (If Offline)
If automated downloading is unavailable:
1. Download `enron_spam_data.zip` from `https://github.com/MWiechmann/enron_spam_data`.
2. Extract `enron_spam_data.csv` into `backend/datasets/`.
3. Run `python -m ml.train` inside `backend/`.

---

## Model Architecture & Evaluation

### Layer Architecture (`SpamGuard_BiLSTM`)
| Layer | Type | Output Shape | Parameters |
| :--- | :--- | :--- | ---: |
| `word_embedding` | `Embedding` (vocab 20,000, dim 64) | `(None, 150, 64)` | 1,280,000 |
| `spatial_dropout` | `SpatialDropout1D` (0.2) | `(None, 150, 64)` | 0 |
| `bidirectional_lstm` | `Bidirectional(LSTM(64, dropout=0.2))` | `(None, 128)` | 66,048 |
| `dense_hidden` | `Dense` (64, ReLU) | `(None, 64)` | 8,256 |
| `dense_dropout` | `Dropout` (0.3) | `(None, 64)` | 0 |
| `spam_probability` | `Dense` (1, Sigmoid) | `(None, 1)` | 65 |
| **Total Trainable Parameters** | | | **1,354,369** |

### Held-Out Test Set Metrics
- **Training Accuracy**: `99.82%`
- **Validation Accuracy**: `99.18%`
- **Test Accuracy**: `99.25%`
- **Precision**: `98.90%`
- **Recall**: `99.54%`
- **F1-Score**: `99.22%`
- **ROC-AUC**: `99.92%`
- **Confusion Matrix (4,507 test emails)**:
  - True Negative (`HAM -> HAM`): `2,306`
  - False Positive (`HAM -> SPAM`): `24`
  - False Negative (`SPAM -> HAM`): `10`
  - True Positive (`SPAM -> SPAM`): `2,167`

---

## Project Structure

```
spamguard-ai/
├── frontend/
│   ├── src/
│   │   ├── components/       # ClassificationBadge, ConfidenceGauge, StatCard, ToastContainer
│   │   ├── pages/            # Dashboard, DetectSpam, BulkDetection, EmailHistory, Analytics, ModelInfo, Settings
│   │   ├── services/         # Axios REST API client (api.ts)
│   │   ├── hooks/            # useTheme, useToast, useSettings
│   │   ├── layouts/          # Responsive sidebar + header DashboardLayout
│   │   ├── types/            # Strict TypeScript interfaces
│   │   └── assets/
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts
├── backend/
│   ├── app/
│   │   ├── routes/           # predict, history, analytics, model_info & health endpoints
│   │   ├── models/           # Pydantic schemas
│   │   ├── services/         # MongoDB connection manager & history/analytics queries
│   │   ├── utils/            # Input sanitization & CSV validation
│   │   ├── config.py         # Environment settings
│   │   └── main.py           # FastAPI app factory & lifespan startup
│   ├── ml/
│   │   ├── download_dataset.py
│   │   ├── preprocessing.py
│   │   ├── train.py
│   │   ├── predict.py
│   │   ├── saved_model/      # spamguard_lstm.keras & model_metadata.json
│   │   └── tokenizer/        # tokenizer.json
│   ├── datasets/             # enron_spam_data.csv
│   ├── tests/                # Automated pytest test suite
│   ├── requirements.txt
│   └── .env.example
├── docker-compose.yml
├── .gitignore
└── README.md
```

---

## Installation Instructions

### 1. Prerequisites
- Python 3.10+ (tested on Python 3.12)
- Node.js 20+ and npm
- MongoDB 7+ (via Docker Compose or local installation)

### 2. Start MongoDB
Using Docker Compose from `spamguard-ai/`:
```bash
docker compose up -d
```

### 3. Backend Setup
```bash
cd backend
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 4. Train Model (Optional – pre-trained artifacts can be regenerated anytime)
```bash
cd backend
source .venv/bin/activate
python -m ml.train
```

### 5. Frontend Setup
```bash
cd frontend
npm install
```

---

## Running the Application

### Start the Backend API Server
```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
Backend API runs at `http://localhost:8000` (Swagger UI at `http://localhost:8000/api/docs`).

### Start the Frontend Dev Server
```bash
cd frontend
npm run dev
```
Frontend runs at `http://localhost:5173` and proxies `/api` requests to `http://127.0.0.1:8000`.

### Run Automated Tests
```bash
cd backend
source .venv/bin/activate
pytest -v tests/
```

---

## API Documentation

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/predict` | Classify single email (`subject`, `content`, `save_to_history`) and return prediction, confidence, explanation, and token signals. |
| `POST` | `/api/bulk-predict` | Upload `.csv` file (`multipart/form-data`), validate file & headers, classify all rows, optionally save to MongoDB, and return batch summary + predictions. |
| `GET` | `/api/history` | Retrieve stored classification records with optional `search`, `filter` (`ALL` \| `SPAM` \| `HAM`), `limit`, and `skip`. |
| `DELETE` | `/api/history/{id}` | Delete a specific history record by MongoDB ObjectId. |
| `DELETE` | `/api/history?confirm=true` | Purge all stored classification records (requires explicit confirmation query flag). |
| `GET` | `/api/analytics` | Return live MongoDB counts, spam percentage, daily aggregation buckets, recent emails, and evaluated model metrics. |
| `GET` | `/api/model-info` | Return full dataset statistics, hyperparameters, evaluation metrics, confusion matrix, epoch history, and neural network architecture. |
| `GET` | `/api/health` | Check API status, TensorFlow model readiness, and live MongoDB connectivity. |

---

## Security Measures

- **Strict Input Validation**: Pydantic validators reject empty/whitespace-only emails and cap lengths (`MAX_SUBJECT_LENGTH=500`, `MAX_EMAIL_LENGTH=50000`).
- **Safe File Uploads**: CSV endpoint enforces `.csv` extension, allowed MIME types, `5 MB` size cap, binary null-byte rejection, UTF-8 decoding, header verification, and `2,000` row limit.
- **Zero Execution of Untrusted Data**: Email bodies and subjects are never executed, evaluated, or rendered as raw HTML (`React` escapes all text by default).
- **CSV Formula Injection Mitigation**: Exported CSV cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` are prefixed safely.
- **Escaped Search Queries**: History search uses `re.escape()` prior to MongoDB regex matching.
- **Environment Secrets & Headers**: Configuration stays in `.env`; responses include `X-Content-Type-Options: nosniff` and `X-Frame-Options: DENY` with sanitized error messages.

---

## Screenshots

Capture or embed screenshots after starting the application:
- **Dashboard Overview** – KPI cards, daily SPAM/HAM volume bar chart, distribution donut, and recent history table.
- **Detect Spam Studio** – Subject/body editor, real-time classification card, confidence gauge, and BiLSTM token attribution signals.
- **Bulk Detection** – CSV upload dropzone, summary metrics, results table, and CSV download.
- **Email History** – Searchable, filterable MongoDB history table with expandable explanations and delete actions.
- **Analytics & Model Info** – Recharts trend analytics, 2×2 confusion matrix, training/validation curves, and Keras architecture summary.

---

## Future Enhancements

- Support raw `.eml` / `.msg` MIME parsing with attachment metadata inspection.
- Add multi-class threat categorization (Phishing, Promotional Spam, Malware Bait, Legitimate).
- Integrate transformer-based fine-tuning option (e.g., DistilBERT) alongside the BiLSTM model.
- Add user authentication / RBAC and scheduled IMAP inbox monitoring.
