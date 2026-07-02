# 🪙 Smart Budget Assistant

An intelligent, full-stack personal finance and budget tracking application. Smart Budget Assistant empowers users to track expenses manually or import statements directly, categorizing transactions automatically using keyphrase-matching logic. It generates visual spending trends, budget limit alerts, smart savings tips, and downloadable PDF monthly reports.

---

## 📂 Project Structure

```text
├── backend/
│   ├── tests/
│   │   └── backend_test.py      # Integration and unit tests
│   ├── server.py                # FastAPI server (routing and MongoDB connection)
│   ├── requirements.txt         # Python package dependencies
│   └── .env                     # Backend environment configuration
└── frontend/
    ├── public/
    ├── src/
    │   ├── components/          # Reusable UI elements (charts, modals, panels)
    │   ├── context/             # Global state (authentication, theme, etc.)
    │   ├── pages/               # Page components (Dashboard, Transactions, Authentication)
    │   ├── App.js               # Application routing and root setup
    │   └── index.js             # Client entry point
    ├── package.json             # Frontend package configuration
    └── .env                     # Frontend environment configuration
```

---

## 🚀 Key Features

* **Intelligent Categorization**: Auto-categorizes transactions (e.g., Food, Transport, Bills, Shopping, Entertainment, Health) using robust keyword-matching logic.
* **Flexible Transaction Inputs**:
  * **Manual Entry**: Quick forms to log individual transactions.
  * **Statement Imports**: Preview and import bank statements from **JSON** or **PDF** files, with robust duplicate detection using transaction-hashing mechanisms.
* **Smart Hashing & Deduplication**: Avoids importing duplicates. When uploading statement files, transactions are hashed based on `user_id`, `description`, `amount`, and `date`. If a hash matches an existing record, the system detects it as a duplicate and skips it upon saving.
* **Dashboard Analytics**:
  * Visual representations (Pie charts and trend charts) of category distributions and daily spending patterns.
  * Interactive components showcasing budget progress.
* **Smart Alerts & Insights**: Actionable notifications if you are approaching or exceeding your monthly budget, or spending too heavily in certain categories.
* **Actionable Savings Tips**: Custom suggestions based on your top expense categories to help you trim budgets effectively.
* **Downloadable PDF Reports**: Premium, styled monthly summary reports generated dynamically with ReportLab, including KPIs, category distributions, and alert logs.

---

## 🤖 AI Flow & Integration

The application integrates advanced LLMs and vision models via the Nvidia NIM API to power smart financial assistant features:

```text
               ┌────────────────────────────────────────────────────────┐
               │              User uploads Receipt Image                │
               └──────────────────────────┬─────────────────────────────┘
                                          │
                                          ▼
               ┌────────────────────────────────────────────────────────┐
               │    Receipt Scanning (meta/llama-3.2-11b-vision)        │
               │   - Extracts Merchant Name, Amount, Date & Category    │
               └──────────────────────────┬─────────────────────────────┘
                                          │
                                          ▼
   ┌──────────────────────────────────────┴─────────────────────────────────────┐
   │                                                                            │
   ▼                                                                            ▼
┌───────────────────────────────────────┐   ┌───────────────────────────────────────┐
│     Transaction Auto-Categorize       │   │           AI Personal Advisor         │
│   - Keyword matching first            │   │  (moonshotai/kimi-k2.6)               │
│   - LLM fallback (llama-3.1-8b)       │   │  - Analyzes current transactions      │
│     for unrecognized descriptions     │   │  - Checks budget limit/alerts         │
│                                       │   │  - Recommends custom savings tips    │
│                                       │   │  - Chatbot responds in real-time      │
└───────────────────────────────────────┘   └───────────────────────────────────────┘
```

1. **Receipt & Invoice Scanning (Multimodal Vision)**: Users can upload receipt images. The system processes them using `meta/llama-3.2-11b-vision-instruct` to extract key metadata (`description`, `amount`, `date`, and `category`) in JSON structure.
2. **AI Financial Chat & Advisor**: A conversational agent (`/api/ai/chat`) powered by the `moonshotai/kimi-k2.6` model. It gets automatically seeded with user metadata, monthly budget, and current month transaction logs to provide brief, actionable advice.
3. **Fallback LLM Auto-Categorization**: When local keyword rules do not match, the transaction description is analyzed by `meta/llama-3.1-8b-instruct` to determine the best financial category dynamically.
4. **Dynamic LLM Savings Tips**: Generates personalized spending insights and customized recommendations tailored to user category distributions.

---

## 🛠️ Architecture & Tech Stack

### Backend
* **FastAPI**: Modern, fast (high-performance) web framework for building APIs.
* **MongoDB & Motor**: NoSQL database with async drivers for transaction and user management.
* **ReportLab**: PDF generation engine for producing clean, downloadable monthly reports.
* **Pydantic**: Data validation and settings management.
* **JWT & Bcrypt**: Secure user authentication and password hashing.
* **Nvidia NIM SDK / OpenAI Async Client**: Powers multimodal receipt scanning and AI advisor chat.

### Frontend
* **React**: Core library for UI development.
* **TailwindCSS**: Sleek, modern styling with customizable themes.
* **Recharts**: Beautiful, interactive SVGs for financial charts (pie charts, trend bar/line charts).
* **Lucide React**: Clean, modern iconography.

---

## ⚙️ Configuration & Setup

### Prerequisites
* **Python 3.10+**
* **Node.js 18+**
* **MongoDB Instance** (Local or MongoDB Atlas)
* **Nvidia NIM API Key** (For AI features)

---

### 1. Backend Setup

1. Navigate to the `backend` directory:
   ```bash
   cd backend
   ```
2. Create a virtual environment and activate it:
   ```bash
   # Windows
   python -m venv venv
   venv\Scripts\activate

   # macOS/Linux
   python3 -m venv venv
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Configure environment variables in `backend/.env`:
   ```env
   MONGO_URL=your_mongodb_connection_uri
   DB_NAME=smart_budget
   JWT_SECRET=your_jwt_secret_key
   NVIDIA_API_KEY=your_nvidia_nim_api_key
   ```
5. Run the FastAPI development server:
   ```bash
   uvicorn server:app --reload
   ```
   The API will be available at `http://localhost:8000`. You can access interactive Swagger documentation at `http://localhost:8000/docs`.

> [!NOTE]
> **Demo Account**: The server automatically seeds a demo user on startup:
> * **Email**: `demo@budget.app`
> * **Password**: `demo1234`

---

### 2. Frontend Setup

1. Navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```
2. Install package dependencies:
   ```bash
   npm install
   ```
3. Configure environment variables in `frontend/.env`:
   ```env
   REACT_APP_BACKEND_URL=http://localhost:8000
   ```
4. Start the React development server:
   ```bash
   npm start
   ```
   The application will launch in your browser at `http://localhost:3000`.

---

## 🧪 Running Tests

A pytest-based integration suite is included to verify authentication, transactions, budget tracking, dashboard calculations, and import features.

To run the backend tests:
1. Ensure the backend development server is running.
2. In a separate terminal session, navigate to the `backend` directory and activate the virtual environment.
3. Configure the backend URL if different from the default:
   ```bash
   # Windows (PowerShell)
   $env:REACT_APP_BACKEND_URL="http://localhost:8000"
   pytest tests/backend_test.py

   # macOS/Linux
   REACT_APP_BACKEND_URL="http://localhost:8000" pytest tests/backend_test.py
   ```

---

## 🔌 API Endpoints Summary

### Authentication
* `POST /api/auth/signup`: Create a new user account.
* `POST /api/auth/login`: Authenticate a user and set a cookie/token.
* `POST /api/auth/logout`: Invalidate user session.
* `GET /api/auth/me`: Get current authenticated user details.

### Budget Management
* `GET /api/budget`: Fetch the user's monthly budget limit.
* `POST /api/budget`: Update the user's monthly budget limit.

### Transactions CRUD
* `GET /api/transactions`: Retrieve all user transactions.
* `POST /api/transactions`: Create a new transaction (auto-categorized).
* `PUT /api/transactions/{tx_id}`: Edit an existing transaction.
* `DELETE /api/transactions/{tx_id}`: Remove a transaction.

### Imports
* `POST /api/transactions/import`: Parse and preview transactions from JSON/PDF.
* `POST /api/transactions/import/save`: Save non-duplicate imported transactions.

### Reports & Insights
* `GET /api/dashboard/summary`: Retrieve spending aggregates, trends, alerts, and suggestions for the dashboard.
* `GET /api/report/monthly`: Download a professional PDF version of the monthly budget report.
