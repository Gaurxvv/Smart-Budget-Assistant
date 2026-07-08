from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import io
import json
import uuid
import hashlib
import logging
from datetime import datetime, timezone, timedelta, date as date_cls
from typing import List, Optional, Literal

import bcrypt
import jwt
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response, UploadFile, File
from fastapi.security import HTTPBearer
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from pypdf import PdfReader
import re

# ---------- Config ----------
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALG = "HS256"
TOKEN_EXPIRE_MIN = 60 * 24 * 7  # 7 days

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="PocketPilot API")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("sba")

# Initialize Nvidia Client
NVIDIA_API_KEY = os.environ.get("NVIDIA_API_KEY")
nvidia_client = None
if NVIDIA_API_KEY:
    try:
        from openai import AsyncOpenAI
        nvidia_client = AsyncOpenAI(
            base_url="https://integrate.api.nvidia.com/v1",
            api_key=NVIDIA_API_KEY
        )
        logger.info("Nvidia async client initialized successfully with NVIDIA_API_KEY.")
    except Exception as e:
        logger.warning(f"Could not initialize nvidia async client: {e}")


def parse_llm_json(raw_text: str) -> dict:
    """Tolerant JSON parser for LLM responses."""
    raw_text = raw_text.strip()
    
    # Strip markdown code fences if present
    if raw_text.startswith("```"):
        lines = raw_text.splitlines()
        if lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].startswith("```"):
            lines = lines[:-1]
        raw_text = "\n".join(lines).strip()
        
    # Extract outer-most JSON object using regex
    json_match = re.search(r"(\{.*\})", raw_text, re.DOTALL)
    if json_match:
        raw_text = json_match.group(1).strip()
        
    # Replace common formatting errors like trailing commas before closing braces/brackets
    raw_text = re.sub(r',\s*([\]}])', r'\1', raw_text)
    
    return json.loads(raw_text)

async def generate_llm_text(prompt: str, model: str = "meta/llama-3.1-8b-instruct") -> str:
    if nvidia_client:
        try:
            response = await nvidia_client.chat.completions.create(
                model=model,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
                max_tokens=1024,
            )
            return (response.choices[0].message.content or "").strip()
        except Exception as e:
            logger.error(f"Nvidia LLM text generation failed: {e}")
            
            
    return ""

# ---------- Categorization ----------
CATEGORY_KEYWORDS = {
    "Food": ["zomato", "swiggy", "restaurant", "cafe", "pizza", "burger", "dominos",
             "starbucks", "kfc", "mcdonald", "dinner", "lunch", "breakfast", "food",
             "grocery", "groceries", "bigbasket", "blinkit", "zepto", "dunzo", "dmart"],
    "Transport": ["uber", "ola", "rapido", "metro", "petrol", "fuel", "diesel", "bus",
                  "train", "flight", "taxi", "cab", "parking", "toll", "irctc", "indigo",
                  "vistara", "auto"],
    "Bills": ["electricity", "water", "gas", "internet", "wifi", "airtel", "jio", "vi ",
              "vodafone", "bsnl", "rent", "maintenance", "dth", "tata power", "bescom",
              "bill", "recharge", "postpaid", "broadband"],
    "Shopping": ["amazon", "flipkart", "myntra", "ajio", "meesho", "nykaa", "mall",
                 "zara", "h&m", "shopping", "clothes", "shoes", "apparel", "lifestyle",
                 "decathlon", "ikea"],
    "Entertainment": ["netflix", "prime", "spotify", "hotstar", "disney", "youtube",
                      "movie", "cinema", "pvr", "inox", "bookmyshow", "concert",
                      "gaming", "steam", "playstation", "xbox"],
    "Health": ["pharmacy", "medical", "hospital", "doctor", "medicine", "apollo",
               "clinic", "gym", "fitness", "cult", "healthkart", "pharmeasy", "1mg",
               "netmeds", "dental"],
}

async def categorize_transaction(description: str) -> str:
    d = (description or "").lower()
    for cat, kws in CATEGORY_KEYWORDS.items():
        for kw in kws:
            if kw in d:
                return cat

    # Fallback to LLM if client is initialized
    if nvidia_client and description:
        try:
            prompt = (
                "You are a transaction categorization assistant.\n"
                "Categorize the following transaction description into exactly one of these categories: "
                "Food, Transport, Bills, Shopping, Entertainment, Health, Others.\n"
                "If the description is unrecognized, meaningless, or random text, you must categorize it as 'Others'.\n"
                f"Description: \"{description}\"\n"
                "Respond with only the category name (e.g. 'Food' or 'Bills'). Do not include explanation or punctuation."
            )
            val = (await generate_llm_text(prompt, model="meta/llama-3.1-8b-instruct")).strip()
            valid_categories = {"Food", "Transport", "Bills", "Shopping", "Entertainment", "Health", "Others"}
            if val in valid_categories:
                return val
            for vc in valid_categories:
                if vc.lower() in val.lower():
                    return vc
        except Exception as e:
            logger.error(f"LLM categorization failed: {e}")

    return "Others"

# ---------- Password / JWT ----------
def hash_password(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()

def verify_password(p: str, h: str) -> bool:
    try:
        return bcrypt.checkpw(p.encode(), h.encode())
    except Exception:
        return False

def create_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=TOKEN_EXPIRE_MIN),
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)

bearer = HTTPBearer(auto_error=False)

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(401, "Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(401, "User not found")
    return user

# ---------- Models ----------
class SignupIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    email: EmailStr
    password: str = Field(min_length=6, max_length=200)

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: str
    name: str
    email: EmailStr
    monthly_budget: float = 0.0
    created_at: Optional[str] = None

class AuthOut(BaseModel):
    user: UserOut
    token: str

class BudgetIn(BaseModel):
    monthly_budget: float = Field(ge=0)

class TransactionIn(BaseModel):
    description: str = Field(min_length=1, max_length=200)
    amount: float = Field(gt=0)
    date: Optional[str] = None  # ISO date
    category: Optional[str] = None
    is_recurring: Optional[bool] = False
    day_of_month: Optional[int] = 1

class TransactionOut(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_id: str
    description: str
    amount: float
    date: str
    category: str
    import_source: Literal["manual", "json", "pdf"] = "manual"
    created_at: str

class ImportItem(BaseModel):
    description: str
    amount: float
    date: str
    category: str
    is_duplicate: bool = False
    hash: str

class ImportPreviewOut(BaseModel):
    items: List[ImportItem]
    total_parsed: int
    duplicates: int
    source: Literal["json", "pdf"]

class ImportSaveIn(BaseModel):
    items: List[ImportItem]
    source: Literal["json", "pdf"]

class RecurringTemplateIn(BaseModel):
    description: str = Field(min_length=1, max_length=200)
    amount: float = Field(gt=0)
    category: str
    day_of_month: int = Field(ge=1, le=31)

class RecurringTemplateOut(BaseModel):
    id: str
    user_id: str
    description: str
    amount: float
    category: str
    day_of_month: int
    last_generated_month: Optional[str] = None
    created_at: str

class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str

class ChatIn(BaseModel):
    message: str
    history: Optional[List[ChatMessage]] = []

# ---------- Helpers ----------
def make_tx_hash(user_id: str, desc: str, amount: float, date_str: str) -> str:
    raw = f"{user_id}|{(desc or '').lower().strip()}|{round(float(amount), 2)}|{date_str}"
    return hashlib.sha256(raw.encode()).hexdigest()

async def check_and_generate_recurring(user_id: str):
    try:
        templates = await db.recurring_templates.find({"user_id": user_id}).to_list(100)
        current_date = datetime.now(timezone.utc).date()
        current_month_str = current_date.strftime("%Y-%m")
        
        for temp in templates:
            if temp.get("last_generated_month") == current_month_str:
                continue
                
            day = int(temp.get("day_of_month", 1))
            import calendar
            _, last_day = calendar.monthrange(current_date.year, current_date.month)
            gen_day = min(day, last_day)
            gen_date_str = f"{current_date.year}-{current_date.month:02d}-{gen_day:02d}"
            
            tx_id = str(uuid.uuid4())
            doc = {
                "id": tx_id,
                "user_id": user_id,
                "description": temp["description"],
                "amount": float(temp["amount"]),
                "date": gen_date_str,
                "category": temp["category"],
                "import_source": "manual",
                "created_at": datetime.now(timezone.utc).isoformat(),
                "hash": make_tx_hash(user_id, temp["description"], temp["amount"], gen_date_str),
            }
            
            # Check duplicate hash
            dup = await db.transactions.find_one({"hash": doc["hash"]})
            if not dup:
                await db.transactions.insert_one(doc)
                logger.info(f"Automatically generated recurring transaction '{temp['description']}' for {current_month_str}")
                
            # Update template
            await db.recurring_templates.update_one(
                {"id": temp["id"]},
                {"$set": {"last_generated_month": current_month_str}}
            )
    except Exception as e:
        logger.error(f"Error generating recurring transactions: {e}")

def today_iso() -> str:
    return datetime.now(timezone.utc).date().isoformat()

def month_bounds(dt: Optional[datetime] = None):
    dt = dt or datetime.now(timezone.utc)
    start = datetime(dt.year, dt.month, 1, tzinfo=timezone.utc).date().isoformat()
    if dt.month == 12:
        nxt = datetime(dt.year + 1, 1, 1, tzinfo=timezone.utc)
    else:
        nxt = datetime(dt.year, dt.month + 1, 1, tzinfo=timezone.utc)
    end = nxt.date().isoformat()
    return start, end

def parse_date_any(s) -> str:
    """Return ISO date string from many inputs, default today."""
    if not s:
        return today_iso()
    if isinstance(s, (datetime,)):
        return s.date().isoformat()
    s = str(s).strip()
    # Try common formats
    fmts = ["%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%Y/%m/%d", "%d %b %Y", "%d %B %Y",
            "%b %d, %Y", "%B %d, %Y", "%m/%d/%Y"]
    for f in fmts:
        try:
            return datetime.strptime(s, f).date().isoformat()
        except Exception:
            continue
    try:
        return datetime.fromisoformat(s.replace("Z", "")).date().isoformat()
    except Exception:
        return today_iso()

# ---------- Auth Routes ----------
@api.post("/auth/signup", response_model=AuthOut)
async def signup(payload: SignupIn, response: Response):
    email = payload.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(400, "Email already registered")
    uid = str(uuid.uuid4())
    doc = {
        "id": uid,
        "name": payload.name.strip(),
        "email": email,
        "password_hash": hash_password(payload.password),
        "monthly_budget": 0.0,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(doc)
    token = create_token(uid, email)
    response.set_cookie("access_token", token, httponly=True, secure=False,
                        samesite="lax", max_age=TOKEN_EXPIRE_MIN * 60, path="/")
    return {"user": {"id": uid, "name": doc["name"], "email": email, "monthly_budget": 0.0}, "token": token}

@api.post("/auth/login", response_model=AuthOut)
async def login(payload: LoginIn, response: Response):
    email = payload.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(401, "Invalid email or password")
    token = create_token(user["id"], email)
    response.set_cookie("access_token", token, httponly=True, secure=False,
                        samesite="lax", max_age=TOKEN_EXPIRE_MIN * 60, path="/")
    return {
        "user": {"id": user["id"], "name": user["name"], "email": email,
                 "monthly_budget": user.get("monthly_budget", 0.0)},
        "token": token,
    }

@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}

@api.get("/auth/me", response_model=UserOut)
async def me(user=Depends(get_current_user)):
    return {"id": user["id"], "name": user["name"], "email": user["email"],
            "monthly_budget": user.get("monthly_budget", 0.0), "created_at": user.get("created_at")}

# ---------- Budget ----------
@api.get("/budget")
async def get_budget(user=Depends(get_current_user)):
    return {"monthly_budget": float(user.get("monthly_budget", 0.0))}

@api.post("/budget")
async def set_budget(payload: BudgetIn, user=Depends(get_current_user)):
    await db.users.update_one({"id": user["id"]}, {"$set": {"monthly_budget": float(payload.monthly_budget)}})
    return {"monthly_budget": float(payload.monthly_budget)}

# ---------- Transactions CRUD ----------
@api.get("/transactions", response_model=List[TransactionOut])
async def list_transactions(user=Depends(get_current_user)):
    await check_and_generate_recurring(user["id"])
    txs = await db.transactions.find({"user_id": user["id"]}, {"_id": 0}).sort("date", -1).to_list(1000)
    return txs

@api.post("/transactions", response_model=TransactionOut)
async def create_transaction(payload: TransactionIn, user=Depends(get_current_user)):
    d = parse_date_any(payload.date)
    cat = payload.category if payload.category in (list(CATEGORY_KEYWORDS.keys()) + ["Others"]) else await categorize_transaction(payload.description)
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "description": payload.description.strip(),
        "amount": float(payload.amount),
        "date": d,
        "category": cat,
        "import_source": "manual",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "hash": make_tx_hash(user["id"], payload.description, payload.amount, d),
    }
    await db.transactions.insert_one(doc)

    # Atomically create recurring template if checked
    if payload.is_recurring:
        try:
            existing_t = await db.recurring_templates.find_one({
                "user_id": user["id"],
                "description": doc["description"],
                "amount": doc["amount"],
                "category": doc["category"],
            })
            if not existing_t:
                template_doc = {
                    "id": str(uuid.uuid4()),
                    "user_id": user["id"],
                    "description": doc["description"],
                    "amount": doc["amount"],
                    "category": doc["category"],
                    "day_of_month": max(1, min(31, int(payload.day_of_month or 1))),
                    "created_at": datetime.now(timezone.utc).isoformat(),
                    "last_generated_month": d[:7],
                }
                await db.recurring_templates.insert_one(template_doc)
        except Exception as e:
            logger.error(f"Failed to create recurring template atomically: {e}")
            raise HTTPException(500, f"Transaction saved, but failed to register recurring rule: {e}")

    doc.pop("_id", None)
    return doc

@api.put("/transactions/{tx_id}", response_model=TransactionOut)
async def update_transaction(tx_id: str, payload: TransactionIn, user=Depends(get_current_user)):
    tx = await db.transactions.find_one({"id": tx_id, "user_id": user["id"]}, {"_id": 0})
    if not tx:
        raise HTTPException(404, "Transaction not found")
    d = parse_date_any(payload.date) if payload.date else tx["date"]
    cat = payload.category if payload.category in (list(CATEGORY_KEYWORDS.keys()) + ["Others"]) else await categorize_transaction(payload.description)
    updates = {
        "description": payload.description.strip(),
        "amount": float(payload.amount),
        "date": d,
        "category": cat,
        "hash": make_tx_hash(user["id"], payload.description, payload.amount, d),
    }
    await db.transactions.update_one({"id": tx_id}, {"$set": updates})
    tx.update(updates)
    return tx

@api.delete("/transactions/{tx_id}")
async def delete_transaction(tx_id: str, user=Depends(get_current_user)):
    res = await db.transactions.delete_one({"id": tx_id, "user_id": user["id"]})
    if res.deleted_count == 0:
        raise HTTPException(404, "Transaction not found")
    return {"ok": True}

# ---------- Recurring Expense Templates CRUD ----------
@api.get("/recurring", response_model=List[RecurringTemplateOut])
async def list_recurring_templates(user=Depends(get_current_user)):
    templates = await db.recurring_templates.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return templates

@api.post("/recurring", response_model=RecurringTemplateOut)
async def create_recurring_template(payload: RecurringTemplateIn, user=Depends(get_current_user)):
    template_id = str(uuid.uuid4())
    doc = {
        "id": template_id,
        "user_id": user["id"],
        "description": payload.description.strip(),
        "amount": float(payload.amount),
        "category": payload.category,
        "day_of_month": int(payload.day_of_month),
        "last_generated_month": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.recurring_templates.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.delete("/recurring/{template_id}")
async def delete_recurring_template(template_id: str, user=Depends(get_current_user)):
    res = await db.recurring_templates.delete_one({"id": template_id, "user_id": user["id"]})
    if res.deleted_count == 0:
        raise HTTPException(404, "Recurring template not found")
    return {"ok": True}

# ---------- Dashboard ----------
def generate_alerts(by_cat: dict, total: float, budget: float, txs: List[dict]):
    """Return [{type, severity, title, message}] — severities: info | warning | danger."""
    alerts = []
    if budget > 0:
        used_pct = (total / budget) * 100 if budget > 0 else 0
        if total > budget:
            alerts.append({"type": "budget_exceeded", "severity": "danger",
                "title": "Monthly budget exceeded",
                "message": f"You've overspent by ₹{total - budget:,.0f} ({used_pct:.0f}% of budget used)."})
        elif used_pct >= 90:
            alerts.append({"type": "budget_near_limit", "severity": "warning",
                "title": "Budget almost exhausted",
                "message": f"You've used {used_pct:.0f}% of your ₹{budget:,.0f} budget. Only ₹{budget - total:,.0f} left."})
        elif used_pct >= 75:
            alerts.append({"type": "budget_pace", "severity": "info",
                "title": "Pace check",
                "message": f"You're {used_pct:.0f}% through your budget. Slow discretionary spending."})
    for cat, amt in by_cat.items():
        pct = (amt / total) * 100 if total > 0 else 0
        if pct >= 50:
            alerts.append({"type": "category_dominant", "severity": "warning",
                "title": f"{cat} is dominating",
                "message": f"{cat} alone is {pct:.0f}% of your spend (₹{amt:,.0f})."})
    threshold = max(budget * 0.25 if budget > 0 else 5000, 5000)
    large = [t for t in txs if t["amount"] >= threshold]
    if large:
        biggest = max(large, key=lambda t: t["amount"])
        alerts.append({"type": "large_transaction", "severity": "info",
            "title": "Large transaction detected",
            "message": f"₹{biggest['amount']:,.0f} on '{biggest['description']}' ({biggest['date']}). Worth reviewing."})
    food_txs = [t for t in txs if t["category"] == "Food"]
    if len(food_txs) >= 15:
        alerts.append({"type": "food_frequency", "severity": "warning",
            "title": "High food-delivery frequency",
            "message": f"{len(food_txs)} food transactions this month — cooking 2 more times/week saves ~₹2,000."})
    return alerts


CATEGORY_SAVING_TIPS = {
    "Food": [
        "Set a weekly food-delivery cap (e.g., ₹1,500) and stick to it.",
        "Cook 2 extra meals a week — saves ~₹2,000/month vs Swiggy/Zomato.",
        "Use Zepto/Blinkit only for groceries, not impulse snacks.",
        "Meal-prep Sundays: 4 lunches ready = no delivery temptation on weekdays.",
    ],
    "Transport": [
        "Carpool or use metro 2 days/week — trims ₹1,000–2,000/month.",
        "Book cabs outside surge hours (avoid 9–11am, 6–8pm).",
        "Use public transit apps for exact fares — no more surprise rides.",
        "Combine errands into single trips to cut fuel burn.",
    ],
    "Bills": [
        "Audit OTT and recurring subscriptions monthly — cancel unused ones.",
        "Switch to annual phone/broadband plans — typically 15–20% cheaper.",
        "Move to energy-efficient appliances; LED + fan instead of AC when possible.",
        "Set bill reminders to avoid late-payment fees.",
    ],
    "Shopping": [
        "Use the 24-hour rule for non-essentials above ₹2,000.",
        "Unsubscribe from marketing emails — reduces impulse triggers.",
        "Wait for sale cycles (Big Billion, EOSS) for planned purchases.",
        "Maintain a wishlist; revisit after 2 weeks — most items lose appeal.",
    ],
    "Entertainment": [
        "Rotate OTT subscriptions — keep one, switch monthly, save ₹500–800.",
        "Use library/free events for weekends instead of paid cinema weekly.",
        "Split streaming plans with family (legally allowed tiers).",
        "Try free-trial stacking for content binges.",
    ],
    "Health": [
        "Buy generic medicines where prescribed — 30–60% cheaper.",
        "Use 1mg/PharmEasy coupons and subscription refills.",
        "Invest in preventive health — gym or home equipment beats hospital bills.",
        "Check insurance OPD limits — many bills are reimbursable.",
    ],
    "Others": [
        "Categorize unknown spends manually so insights improve over time.",
        "Review 'Others' monthly — hidden leakage often lives here.",
    ],
    "_general": [
        "Pay yourself first: auto-transfer 10–20% to savings on salary day.",
        "Use the 50/30/20 rule: needs/wants/savings.",
        "Keep 1 no-spend day per week — breaks impulse patterns.",
        "Review spending every Sunday for 10 minutes.",
        "Build a 3-month emergency fund before investing.",
    ],
}

async def generate_saving_tips(by_cat: dict):
    result = {"_general": CATEGORY_SAVING_TIPS["_general"][:4]}
    for cat, amt in sorted(by_cat.items(), key=lambda x: x[1], reverse=True):
        if amt <= 0:
            continue
        if cat in CATEGORY_SAVING_TIPS:
            result[cat] = CATEGORY_SAVING_TIPS[cat][:3]
            
    if nvidia_client:
        try:
            cat_data = ", ".join([f"{k}: Rs. {v:.0f}" for k, v in by_cat.items() if v > 0])
            prompt = (
                "You are an AI Personal Finance Coach.\n"
                "Here is the user's spending breakdown by category for the current month:\n"
                f"{cat_data or 'No spending recorded yet.'}\n\n"
                "Generate 3 highly tailored, actionable, and smart savings tips (maximum 2 sentences per tip) based on their spending.\n"
                "Return the tips as a JSON object with a single key 'tips' containing a list of strings.\n"
                "Format of response:\n"
                "{\"tips\": [\"Tip 1\", \"Tip 2\", \"Tip 3\"]}"
            )
            raw_text = await generate_llm_text(prompt)
            data = parse_llm_json(raw_text)
            tips_list = data.get("tips", [])
            if tips_list:
                result["AI Advisor"] = tips_list
        except Exception as e:
            logger.error(f"Failed to generate AI saving tips: {e}")
            
    return result


def calculate_totals(txs: List[dict]):
    total = sum(float(t["amount"]) for t in txs)
    by_cat: dict = {}
    for t in txs:
        by_cat[t["category"]] = by_cat.get(t["category"], 0.0) + float(t["amount"])
    return total, by_cat

def calculate_percentages(by_cat: dict, total: float):
    if total <= 0:
        return {k: 0.0 for k in by_cat}
    return {k: round((v / total) * 100, 2) for k, v in by_cat.items()}

def generate_insights(by_cat: dict, total: float, budget: float, txs: List[dict]):
    insights = []
    if total == 0:
        return ["No spending recorded yet this month. Start logging expenses to get insights."]
    # Highest category
    top = max(by_cat.items(), key=lambda x: x[1])
    pct = (top[1] / total) * 100
    if pct >= 40:
        insights.append(f"{top[0]} is your largest expense — {pct:.0f}% of total spending this month.")
    # Budget utilization
    if budget > 0:
        used = (total / budget) * 100
        if used >= 100:
            insights.append(f"You've exceeded your monthly budget by ₹{total - budget:,.0f} ({used:.0f}% used).")
        elif used >= 80:
            insights.append(f"You've used {used:.0f}% of your monthly budget. Slow down on discretionary spending.")
    # Entertainment / Shopping watch
    disc = by_cat.get("Entertainment", 0) + by_cat.get("Shopping", 0)
    if total > 0 and disc / total >= 0.30:
        insights.append(f"Entertainment + Shopping = {disc/total*100:.0f}% of spending. That's a lot of discretionary outflow.")
    # Frequent small Food
    food_txs = [t for t in txs if t["category"] == "Food"]
    if len(food_txs) >= 10:
        insights.append(f"{len(food_txs)} food orders this month — consider meal-prepping to cut spend.")
    if not insights:
        insights.append("Your spending looks balanced across categories. Keep it up!")
    return insights

def generate_suggestions(by_cat: dict, total: float, budget: float):
    sug = []
    if total == 0:
        return [
            "Set a monthly budget to track your progress.",
            "Log your first transaction to begin analysis.",
            "Import past bank statements (JSON/PDF) for quick setup.",
        ]
    # Categorical suggestions
    sorted_cats = sorted(by_cat.items(), key=lambda x: x[1], reverse=True)
    if sorted_cats:
        top_cat, top_amt = sorted_cats[0]
        cut = top_amt * 0.15
        sug.append(f"Cut {top_cat} by 15% to save ₹{cut:,.0f}/month.")
    # Food / delivery
    if by_cat.get("Food", 0) > total * 0.25:
        sug.append("Cook 2 extra meals/week — saves ~₹2,000 vs delivery apps.")
    # Subscriptions
    if by_cat.get("Entertainment", 0) > 0:
        sug.append("Audit subscriptions (OTT, gym, apps) — cancel ones you used less than 3 times last month.")
    # Budget
    if budget > 0 and total > budget * 0.8:
        sug.append("Move 10% of income to a separate savings account on payday (pay-yourself-first rule).")
    else:
        sug.append("Automate a recurring transfer to savings the day salary hits.")
    # Transport
    if by_cat.get("Transport", 0) > total * 0.15:
        sug.append("Try carpooling or public transit 2 days/week to shave transport costs.")
    # Pad to 3
    defaults = [
        "Review recurring bills annually — phone/broadband plans drop every 12 months.",
        "Use the 24-hour rule for non-essential purchases over ₹2,000.",
        "Track every expense for 30 days — awareness alone cuts spend ~10%.",
    ]
    for d in defaults:
        if len(sug) >= 3:
            break
        if d not in sug:
            sug.append(d)
    return sug[:5]

@api.get("/dashboard/summary")
async def dashboard_summary(month: Optional[str] = None, user=Depends(get_current_user)):
    await check_and_generate_recurring(user["id"])
    if month:
        try:
            parts = month.split("-")
            year = int(parts[0])
            m = int(parts[1])
            start = f"{year}-{m:02d}-01"
            import calendar
            _, last_day = calendar.monthrange(year, m)
            end = f"{year}-{m:02d}-{last_day:02d}T23:59:59"
            if m == 12:
                end = f"{year+1}-01-01"
            else:
                end = f"{year}-{m+1:02d}-01"
        except Exception:
            start, end = month_bounds()
    else:
        start, end = month_bounds()
        
    txs = await db.transactions.find(
        {"user_id": user["id"], "date": {"$gte": start, "$lt": end}}, {"_id": 0}
    ).to_list(5000)
    total, by_cat = calculate_totals(txs)
    percentages = calculate_percentages(by_cat, total)
    budget = float(user.get("monthly_budget", 0.0))
    remaining = budget - total if budget > 0 else 0.0
    highest = max(by_cat.items(), key=lambda x: x[1])[0] if by_cat else None
    # recent transactions (all time, latest 8)
    recent = await db.transactions.find({"user_id": user["id"]}, {"_id": 0}).sort("date", -1).to_list(8)
    # daily trend (last 14 days)
    from collections import defaultdict
    daily = defaultdict(float)
    for t in txs:
        daily[t["date"]] += float(t["amount"])
    trend = [{"date": k, "amount": round(v, 2)} for k, v in sorted(daily.items())]

    # Find all transaction dates for the user to determine active months dynamically
    all_txs_dates = await db.transactions.find({"user_id": user["id"]}, {"date": 1}).to_list(10000)
    active_months = sorted(list(set(t["date"][:7] for t in all_txs_dates if "date" in t)), reverse=True)

    return {
        "total_spending": round(total, 2),
        "monthly_budget": budget,
        "remaining_budget": round(remaining, 2),
        "budget_exceeded": budget > 0 and total > budget,
        "transactions_count": len(txs),
        "category_totals": {k: round(v, 2) for k, v in by_cat.items()},
        "category_percentages": percentages,
        "highest_category": highest,
        "alerts": generate_alerts(by_cat, total, budget, txs),
        "insights": generate_insights(by_cat, total, budget, txs),
        "suggestions": generate_suggestions(by_cat, total, budget),
        "recent_transactions": recent,
        "daily_trend": trend,
        "period": {"start": start, "end": end},
        "active_months": active_months,
    }

@api.get("/dashboard/tips")
async def get_saving_tips(month: Optional[str] = None, user=Depends(get_current_user)):
    if month:
        try:
            parts = month.split("-")
            year = int(parts[0])
            m = int(parts[1])
            start = f"{year}-{m:02d}-01"
            if m == 12:
                end = f"{year+1}-01-01"
            else:
                end = f"{year}-{m+1:02d}-01"
        except Exception:
            start, end = month_bounds()
    else:
        start, end = month_bounds()

    txs = await db.transactions.find(
        {"user_id": user["id"], "date": {"$gte": start, "$lt": end}}, {"_id": 0}
    ).to_list(5000)
    total, by_cat = calculate_totals(txs)

    cached = user.get("cached_saving_tips")
    if cached and cached.get("tx_count") == len(txs) and cached.get("total_spending") == total:
        saving_tips = cached.get("tips")
    else:
        saving_tips = await generate_saving_tips(by_cat)
        await db.users.update_one(
            {"id": user["id"]},
            {"$set": {
                "cached_saving_tips": {
                    "tx_count": len(txs),
                    "total_spending": total,
                    "tips": saving_tips
                }
            }}
        )
    return saving_tips

# ---------- Import ----------
def _parse_json_transactions(raw_bytes: bytes) -> List[dict]:
    data = json.loads(raw_bytes.decode("utf-8"))
    if isinstance(data, dict) and "transactions" in data:
        data = data["transactions"]
    if not isinstance(data, list):
        raise HTTPException(400, "JSON must be a list of transactions or {transactions: [...]}")
    out = []
    for item in data:
        if not isinstance(item, dict):
            continue
        desc = str(item.get("description") or item.get("narration") or item.get("desc") or "").strip()
        amt = item.get("amount") or item.get("amt") or item.get("debit") or 0
        try:
            amt = float(amt)
        except Exception:
            continue
        if amt <= 0 or not desc:
            continue
        dt = parse_date_any(item.get("date") or item.get("txn_date"))
        out.append({"description": desc, "amount": amt, "date": dt})
    return out

def clean_description(desc: str) -> str:
    # Remove trailing reference numbers
    tokens = desc.split()
    while tokens:
        last = tokens[-1].strip("-")
        # Check if it looks like a ref number, UUID, or transaction code
        if (re.match(r"^(UPI-\d+|[0-9A-Za-z]{3,8}CC-[0-9A-Za-z-]+|\d{12})$", last) or
            re.match(r"^[A-Za-z0-9]{10,}$", last)):
            tokens.pop()
        else:
            break
    desc = " ".join(tokens).strip()
    
    # Clean up UPI transfers to show human-readable name
    if desc.upper().startswith("UPI/"):
        parts = [p.strip() for p in desc.split("/") if p.strip()]
        if len(parts) >= 2:
            payee = parts[1]
            detail = ""
            if len(parts) >= 5 and parts[4].lower() not in {"sent from pa", "sent using p", "paid via sup"}:
                detail = parts[4]
            elif len(parts) >= 4 and parts[3].lower() not in {"sent from pa", "sent using p", "paid via sup"} and not parts[3].isdigit():
                detail = parts[3]
                
            if payee.upper() == "UPI":
                if len(parts) >= 3:
                    payee = parts[2]
            
            if detail:
                return f"{payee} ({detail})"
            return payee

    # Clean up card number placeholder noise
    desc = re.sub(r"\s+X\d+\s+", " ", desc)
    return desc

# Improved PDF transaction line parser
def _parse_pdf_transactions(raw_bytes: bytes) -> List[dict]:
    try:
        reader = PdfReader(io.BytesIO(raw_bytes))
        text = "\n".join((p.extract_text() or "") for p in reader.pages)
    except Exception:
        raise HTTPException(400, "Could not read PDF. Please upload a valid text-based PDF statement.")
    
    out = []
    
    # Regex to find date at start of the line (optionally preceded by a row number/ID)
    # e.g., "21 06 Jul 2026" or "06 Jul 2026" or "2026-07-06"
    date_pattern = re.compile(
        r"^(?:\d+\s+)?(?P<date_str>\d{1,2}[-/ ](?:[A-Za-z]{3,9}|\d{1,2})[-/ ]\d{2,4}|\d{4}-\d{2}-\d{2})"
    )
    
    def is_money(s):
        # Allow optional negative/positive sign, commas, and decimal point
        # e.g., 4,591.00, -171.00, 39.00, 28919.52
        return bool(re.match(r"^-?\+?\d{1,3}(?:,\d{3})*(?:\.\d{2})?$", s)) or bool(re.match(r"^-?\+?\d+(?:\.\d{1,2})?$", s))

    buffer = []
    
    for line in text.splitlines():
        line = line.strip()
        if not line:
            continue
            
        m_date = date_pattern.match(line)
        if m_date:
            # If we had a previous buffer, discard it and start new
            buffer = [line]
        elif buffer:
            # Append to current transaction buffer
            buffer.append(line)
        else:
            # No active transaction and doesn't start with a date, skip
            continue
            
        # Check if the combined buffer is complete
        combined = " ".join(buffer)
        m_combined_date = date_pattern.match(combined)
        if not m_combined_date:
            buffer = []
            continue
            
        date_str = m_combined_date.group("date_str")
        remaining = combined[m_combined_date.end():].strip()
        if not remaining:
            continue
            
        tokens = remaining.split()
        if not tokens:
            continue
            
        money_tokens = []
        desc_tokens = list(tokens)
        
        while desc_tokens:
            last_token = desc_tokens[-1]
            clean_token = last_token.replace("₹", "").replace("Rs.", "").strip()
            if is_money(clean_token):
                money_tokens.insert(0, clean_token)
                desc_tokens.pop()
            else:
                break
                
        # If we have money tokens at the end, the transaction row is complete
        if money_tokens:
            if len(money_tokens) >= 2:
                amount_str = money_tokens[-2]
            else:
                amount_str = money_tokens[0]
                
            description = " ".join(desc_tokens).strip()
            if description:
                lower_desc = description.lower()
                skip_keywords = {"balance", "balance b/f", "opening balance", "closing balance", "brought forward", "carried forward", "statement summary", "statement period"}
                if not any(k in lower_desc for k in skip_keywords):
                    try:
                        amt = float(amount_str.replace(",", ""))
                        if amt > 0:
                            dt = parse_date_any(date_str)
                            cleaned_desc = clean_description(description)
                            out.append({"description": cleaned_desc, "amount": amt, "date": dt})
                    except Exception:
                        pass
            # Clear the buffer
            buffer = []
            
    return out


@api.post("/transactions/import", response_model=ImportPreviewOut)
async def import_preview(file: UploadFile = File(...), user=Depends(get_current_user)):
    filename = (file.filename or "").lower()
    content = await file.read()
    if filename.endswith(".json"):
        source = "json"
        parsed = _parse_json_transactions(content)
    elif filename.endswith(".pdf"):
        source = "pdf"
        parsed = _parse_pdf_transactions(content)
    else:
        raise HTTPException(400, "Only .json and .pdf files are supported")
    if not parsed:
        raise HTTPException(400, "No transactions could be parsed from the file")
    # Build items with categorization + duplicate detection
    existing_hashes = set()
    cursor = db.transactions.find({"user_id": user["id"]}, {"_id": 0, "hash": 1})
    async for d in cursor:
        if d.get("hash"):
            existing_hashes.add(d["hash"])
    items = []
    seen_hashes = set()
    dup_count = 0
    for t in parsed:
        h = make_tx_hash(user["id"], t["description"], t["amount"], t["date"])
        is_dup = (h in existing_hashes) or (h in seen_hashes)
        seen_hashes.add(h)
        if is_dup:
            dup_count += 1
        cat = await categorize_transaction(t["description"])
        items.append({
            "description": t["description"],
            "amount": t["amount"],
            "date": t["date"],
            "category": cat,
            "is_duplicate": is_dup,
            "hash": h,
        })
    return {"items": items, "total_parsed": len(parsed), "duplicates": dup_count, "source": source}

@api.post("/transactions/import/save")
async def import_save(payload: ImportSaveIn, user=Depends(get_current_user)):
    docs = []
    for it in payload.items:
        if it.is_duplicate:
            continue
        docs.append({
            "id": str(uuid.uuid4()),
            "user_id": user["id"],
            "description": it.description,
            "amount": float(it.amount),
            "date": it.date,
            "category": it.category,
            "import_source": payload.source,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "hash": it.hash,
        })
    if not docs:
        return {"saved": 0, "skipped": len(payload.items)}
    await db.transactions.insert_many(docs)
    return {"saved": len(docs), "skipped": len(payload.items) - len(docs)}

# ---------- Monthly Report ----------
from fastapi.responses import StreamingResponse
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak

CAT_COLOR_HEX = {
    "Food": "#E07A5F", "Transport": "#3D5A80", "Bills": "#81B29A",
    "Shopping": "#F2CC8F", "Entertainment": "#9D8189", "Health": "#2C5545",
    "Others": "#B0B0B0",
}

def _build_monthly_pdf(user: dict, summary: dict, txs: List[dict]) -> io.BytesIO:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4,
        leftMargin=18 * mm, rightMargin=18 * mm,
        topMargin=18 * mm, bottomMargin=18 * mm,
        title=f"PocketPilot Report - {user['name']}",
    )
    styles = getSampleStyleSheet()
    h1 = ParagraphStyle("h1", parent=styles["Heading1"], fontName="Helvetica-Bold",
                        fontSize=22, leading=26, textColor=colors.HexColor("#1A1C1A"), spaceAfter=4)
    sub = ParagraphStyle("sub", parent=styles["Normal"], fontName="Helvetica",
                         fontSize=10, textColor=colors.HexColor("#5B615E"), spaceAfter=14)
    h2 = ParagraphStyle("h2", parent=styles["Heading2"], fontName="Helvetica-Bold",
                        fontSize=14, textColor=colors.HexColor("#2C5545"),
                        spaceBefore=12, spaceAfter=8)
    body = ParagraphStyle("body", parent=styles["Normal"], fontName="Helvetica",
                          fontSize=10, leading=14, textColor=colors.HexColor("#1A1C1A"))
    small = ParagraphStyle("small", parent=body, fontSize=9, textColor=colors.HexColor("#5B615E"))

    story = []
    period_start = summary["period"]["start"]
    month_name = datetime.fromisoformat(period_start).strftime("%B %Y")
    story.append(Paragraph(f"PocketPilot Report", h1))
    story.append(Paragraph(f"{user['name']} &nbsp;·&nbsp; {user['email']} &nbsp;·&nbsp; {month_name}", sub))

    # Summary KPIs
    budget = summary["monthly_budget"]
    kpi_data = [
        ["Total Spend", "Budget", "Remaining", "Transactions"],
        [
            f"Rs. {summary['total_spending']:,.0f}",
            f"Rs. {budget:,.0f}" if budget else "—",
            f"Rs. {summary['remaining_budget']:,.0f}" if budget else "—",
            str(summary["transactions_count"]),
        ],
    ]
    kpi = Table(kpi_data, colWidths=[44 * mm] * 4)
    kpi.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EAE7E1")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#5B615E")),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 9),
        ("FONTSIZE", (0, 1), (-1, 1), 16),
        ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
        ("TEXTCOLOR", (0, 1), (-1, 1), colors.HexColor("#1A1C1A")),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("BOTTOMPADDING", (0, 0), (-1, 0), 6),
        ("TOPPADDING", (0, 0), (-1, 0), 6),
        ("BOTTOMPADDING", (0, 1), (-1, 1), 10),
        ("TOPPADDING", (0, 1), (-1, 1), 10),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#DEDBD4")),
    ]))
    story.append(kpi)
    if summary["budget_exceeded"]:
        story.append(Spacer(1, 8))
        warn = Paragraph(
            f"<b>Budget exceeded</b> by Rs. {summary['total_spending'] - budget:,.0f}.",
            ParagraphStyle("warn", parent=body, textColor=colors.HexColor("#C84C31"),
                           backColor=colors.HexColor("#FCEBE8"), borderPadding=6))
        story.append(warn)

    # Alerts
    if summary["alerts"]:
        story.append(Paragraph("Alerts", h2))
        for a in summary["alerts"]:
            color = {"danger": "#C84C31", "warning": "#B07A2B", "info": "#2C5545"}.get(a["severity"], "#1A1C1A")
            story.append(Paragraph(
                f"<font color='{color}'><b>• {a['title']}</b></font> &nbsp; "
                f"<font color='#5B615E'>{a['message']}</font>", body))

    # Category breakdown
    story.append(Paragraph("By category", h2))
    cat_rows = [["Category", "Amount (Rs.)", "Share"]]
    for cat, amt in sorted(summary["category_totals"].items(), key=lambda x: x[1], reverse=True):
        pct = summary["category_percentages"].get(cat, 0)
        cat_rows.append([cat, f"{amt:,.0f}", f"{pct:.1f}%"])
    if len(cat_rows) == 1:
        cat_rows.append(["— No spending —", "", ""])
    cat_t = Table(cat_rows, colWidths=[70 * mm, 50 * mm, 40 * mm])
    cat_style = [
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1A1C1A")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 9),
        ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#FFFFFF"), colors.HexColor("#F9F8F6")]),
        ("FONTSIZE", (0, 1), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("LINEBELOW", (0, 0), (-1, 0), 1, colors.HexColor("#2C5545")),
    ]
    for i, (cat, *_r) in enumerate(cat_rows[1:], start=1):
        hx = CAT_COLOR_HEX.get(cat)
        if hx:
            cat_style.append(("TEXTCOLOR", (0, i), (0, i), colors.HexColor(hx)))
            cat_style.append(("FONTNAME", (0, i), (0, i), "Helvetica-Bold"))
    cat_t.setStyle(TableStyle(cat_style))
    story.append(cat_t)

    # Insights + Suggestions
    if summary["insights"]:
        story.append(Paragraph("Insights", h2))
        for i in summary["insights"]:
            story.append(Paragraph(f"• {i}", body))
    if summary["suggestions"]:
        story.append(Paragraph("Smart suggestions", h2))
        for s in summary["suggestions"]:
            story.append(Paragraph(f"• {s}", body))

    # Transactions table
    story.append(PageBreak())
    story.append(Paragraph("All transactions this month", h2))
    tx_rows = [["Date", "Description", "Category", "Source", "Amount (Rs.)"]]
    for t in sorted(txs, key=lambda x: x["date"], reverse=True):
        desc = (t["description"] or "")[:48]
        tx_rows.append([t["date"], desc, t["category"], t.get("import_source", "manual"), f"{t['amount']:,.0f}"])
    if len(tx_rows) == 1:
        tx_rows.append(["—", "No transactions this month", "", "", ""])
    tx_t = Table(tx_rows, colWidths=[22 * mm, 70 * mm, 30 * mm, 22 * mm, 28 * mm], repeatRows=1)
    tx_t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1A1C1A")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("ALIGN", (-1, 0), (-1, -1), "RIGHT"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#FFFFFF"), colors.HexColor("#F9F8F6")]),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(tx_t)
    story.append(Spacer(1, 12))
    story.append(Paragraph(
        f"Generated on {datetime.now(timezone.utc).strftime('%d %b %Y, %H:%M UTC')} &nbsp;·&nbsp; PocketPilot",
        small,
    ))

    doc.build(story)
    buf.seek(0)
    return buf

@api.get("/report/monthly")
async def monthly_report(month: Optional[str] = None, user=Depends(get_current_user)):
    if month:
        try:
            parts = month.split("-")
            year = int(parts[0])
            m = int(parts[1])
            start = f"{year}-{m:02d}-01"
            import calendar
            _, last_day = calendar.monthrange(year, m)
            end = f"{year}-{m:02d}-{last_day:02d}T23:59:59"
            if m == 12:
                end = f"{year+1}-01-01"
            else:
                end = f"{year}-{m+1:02d}-01"
        except Exception:
            start, end = month_bounds()
    else:
        start, end = month_bounds()
        
    txs = await db.transactions.find(
        {"user_id": user["id"], "date": {"$gte": start, "$lt": end}}, {"_id": 0}
    ).to_list(5000)
    total, by_cat = calculate_totals(txs)
    budget = float(user.get("monthly_budget", 0.0))
    summary = {
        "total_spending": round(total, 2),
        "monthly_budget": budget,
        "remaining_budget": round(budget - total, 2) if budget > 0 else 0.0,
        "budget_exceeded": budget > 0 and total > budget,
        "transactions_count": len(txs),
        "category_totals": {k: round(v, 2) for k, v in by_cat.items()},
        "category_percentages": calculate_percentages(by_cat, total),
        "highest_category": max(by_cat.items(), key=lambda x: x[1])[0] if by_cat else None,
        "alerts": generate_alerts(by_cat, total, budget, txs),
        "insights": generate_insights(by_cat, total, budget, txs),
        "suggestions": generate_suggestions(by_cat, total, budget),
        "period": {"start": start, "end": end},
    }
    pdf = _build_monthly_pdf(user, summary, txs)
    filename = f"smart-budget-{start[:7]}.pdf"
    return Response(
        content=pdf.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )

@api.post("/ai/chat")
async def ai_chat(payload: ChatIn, user=Depends(get_current_user)):
    if not nvidia_client:
        raise HTTPException(status_code=503, detail="NVIDIA API client is not configured. Please set NVIDIA_API_KEY.")
    
    start, end = month_bounds()
    txs = await db.transactions.find(
        {"user_id": user["id"], "date": {"$gte": start, "$lt": end}}, {"_id": 0}
    ).to_list(1000)
    
    budget = float(user.get("monthly_budget", 0.0))
    total_spend = sum(float(t["amount"]) for t in txs)
    tx_summary = "\n".join([f"- {t['date']}: {t['description']} | {t['category']} | Rs. {t['amount']}" for t in txs])
    
    history_context = ""
    if payload.history:
        history_context = "Previous Conversation History:\n"
        for msg in payload.history:
            role_name = "User" if msg.role == "user" else "Advisor"
            history_context += f"{role_name}: {msg.content}\n"
        history_context += "\n"
        
    prompt = (
        "You are an expert AI Personal Finance Advisor for PocketPilot.\n"
        f"User Details:\nName: {user['name']}\n"
        f"Monthly Budget: Rs. {budget}\nTotal Spending this month: Rs. {total_spend}\n\n"
        f"Current Month's Transactions:\n{tx_summary or 'No transactions recorded yet this month.'}\n\n"
        f"{history_context}"
        "Instructions:\n"
        "1. Provide extremely brief, concise, and actionable financial advice.\n"
        "2. Keep the response very short (maximum 3-4 sentences total, or a short 3-item bulleted list). Do not write long paragraphs.\n"
        "3. Address the user's question directly, keeping their current budget and transactions in mind.\n"
        "4. Format the response using standard Markdown (e.g. '### Header', '**bold**', '* bullet item').\n"
        "5. Refer to amounts in Rs. or ₹.\n\n"
        f"User Message: {payload.message}"
    )
    
    try:
        response_text = await generate_llm_text(prompt)
        return {"response": response_text}
    except Exception as e:
        logger.error(f"AI Chat failed: {e}")
        raise HTTPException(status_code=500, detail=f"AI Chat error: {str(e)}")

@api.post("/transactions/scan")
async def scan_receipt(file: UploadFile = File(...), user=Depends(get_current_user)):
    if not nvidia_client:
        raise HTTPException(status_code=503, detail="NVIDIA API client is not configured. Please set NVIDIA_API_KEY.")
    
    content = await file.read()
    
    prompt = (
        "You are a multimodal receipt scanning assistant.\n"
        "Analyze the provided receipt/invoice image and extract transaction details.\n"
        "Please extract:\n"
        "1. The merchant name (as 'description')\n"
        "2. A normalized, clean merchant name (as 'normalized_merchant', e.g. 'Zomato', 'Starbucks', 'Uber', 'D-Mart')\n"
        "3. The total amount spent (as 'amount', a float/number)\n"
        "4. The transaction date (as 'date' in YYYY-MM-DD format. If no date is found, use today's date)\n"
        "5. The best category from: Food, Transport, Bills, Shopping, Entertainment, Health, Others.\n"
        "6. Two other possible category suggestions (as 'alternative_categories', a list of strings from the same set)\n"
        "7. A confidence score between 0.0 and 1.0 for each extracted field (as 'confidence', an object with keys: 'description', 'amount', 'date', 'category')\n\n"
        "Return ONLY a valid raw JSON object. Do NOT put markdown block around it. The JSON must match this structure:\n"
        "{\n"
        "  \"description\": \"Merchant Name\",\n"
        "  \"normalized_merchant\": \"Merchant\",\n"
        "  \"amount\": 120.50,\n"
        "  \"date\": \"YYYY-MM-DD\",\n"
        "  \"category\": \"Food\",\n"
        "  \"alternative_categories\": [\"Shopping\", \"Others\"],\n"
        "  \"confidence\": {\n"
        "    \"description\": 0.95,\n"
        "    \"amount\": 0.98,\n"
        "    \"date\": 0.90,\n"
        "    \"category\": 0.85\n"
        "  }\n"
        "}"
    )
    
    try:
        mime_type = file.content_type or "image/jpeg"
        raw_text = ""
        
        import base64
        encoded_image = base64.b64encode(content).decode("utf-8")
        image_url = f"data:{mime_type};base64,{encoded_image}"
        
        response = await nvidia_client.chat.completions.create(
            model="meta/llama-3.2-11b-vision-instruct",
            messages=[
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt},
                        {"type": "image_url", "image_url": {"url": image_url}}
                    ]
                }
            ],
            max_tokens=1024
        )
        raw_text = (response.choices[0].message.content or "").strip()
                
        if not raw_text:
            raise HTTPException(status_code=500, detail="Nvidia receipt scanning failed.")
            
        data = parse_llm_json(raw_text)
        data["amount"] = abs(float(data.get("amount") or 0.0))
        data["date"] = parse_date_any(data.get("date"))
        
        valid_cats = {"Food", "Transport", "Bills", "Shopping", "Entertainment", "Health", "Others"}
        category = data.get("category")
        if category not in valid_cats:
            category = "Others"
        data["category"] = category
        
        # Alternatives validation
        alts = data.get("alternative_categories") or []
        alts = [c for c in alts if c in valid_cats and c != category]
        if not alts:
            alts = [c for c in valid_cats if c != category][:2]
        data["alternative_categories"] = alts
        
        # Normalized merchant fallback
        if not data.get("normalized_merchant"):
            data["normalized_merchant"] = data.get("description", "Unknown")
            
        # Confidence fallback
        conf = data.get("confidence") or {}
        data["confidence"] = {
            "description": float(conf.get("description") or 0.8),
            "amount": float(conf.get("amount") or 0.8),
            "date": float(conf.get("date") or 0.8),
            "category": float(conf.get("category") or 0.8)
        }
        
        # Duplicate detection check
        potential_dups = await db.transactions.find({
            "user_id": user["id"],
            "date": data["date"],
            "amount": data["amount"]
        }).to_list(100)
        
        is_duplicate = False
        duplicate_reason = ""
        if potential_dups:
            is_duplicate = True
            h = make_tx_hash(user["id"], data["description"], data["amount"], data["date"])
            exact_match = any(d.get("hash") == h for d in potential_dups)
            if exact_match:
                duplicate_reason = f"An exact match for this transaction ({data['description']}, Rs. {data['amount']}) already exists on {data['date']}."
            else:
                existing_desc = potential_dups[0].get("description", "existing transaction")
                duplicate_reason = f"A similar transaction '{existing_desc}' with amount Rs. {data['amount']} already exists on {data['date']}."
                
        data["is_duplicate"] = is_duplicate
        data["duplicate_reason"] = duplicate_reason
            
        return data
    except Exception as e:
        logger.error(f"Receipt scan failed: {e}")
        raise HTTPException(status_code=400, detail=f"Failed to scan receipt: {str(e)}")

# ---------- Startup ----------

@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.transactions.create_index([("user_id", 1), ("date", -1)])
    await db.transactions.create_index("hash")
    # seed demo user
    demo_email = "demo@budget.app"
    if not await db.users.find_one({"email": demo_email}):
        uid = str(uuid.uuid4())
        await db.users.insert_one({
            "id": uid,
            "name": "Demo User",
            "email": demo_email,
            "password_hash": hash_password("demo1234"),
            "monthly_budget": 50000.0,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
    logger.info("PocketPilot API ready.")

@app.on_event("shutdown")
async def shutdown():
    client.close()

# Mount
app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)
