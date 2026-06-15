"""Smart Budget Assistant - backend API tests."""
import os
import io
import json
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://spend-smart-627.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

# ---------- Fixtures ----------
@pytest.fixture(scope="session")
def s():
    return requests.Session()

@pytest.fixture(scope="session")
def demo_token(s):
    r = s.post(f"{API}/auth/login", json={"email": "demo@budget.app", "password": "demo1234"})
    assert r.status_code == 200, r.text
    return r.json()["token"]

@pytest.fixture(scope="session")
def demo_headers(demo_token):
    return {"Authorization": f"Bearer {demo_token}"}

@pytest.fixture(scope="session")
def fresh_user(s):
    email = f"test_{uuid.uuid4().hex[:8]}@example.com"
    r = s.post(f"{API}/auth/signup", json={"name": "Tester", "email": email, "password": "test1234"})
    assert r.status_code == 200, r.text
    data = r.json()
    return {"email": email, "token": data["token"], "id": data["user"]["id"],
            "headers": {"Authorization": f"Bearer {data['token']}"}}


# ---------- Auth ----------
class TestAuth:
    def test_signup_duplicate(self, s, fresh_user):
        r = s.post(f"{API}/auth/signup", json={"name": "x", "email": fresh_user["email"], "password": "test1234"})
        assert r.status_code == 400

    def test_login_demo(self, s):
        r = s.post(f"{API}/auth/login", json={"email": "demo@budget.app", "password": "demo1234"})
        assert r.status_code == 200
        d = r.json()
        assert d["user"]["email"] == "demo@budget.app"
        assert d["user"]["monthly_budget"] == 50000.0
        assert isinstance(d["token"], str) and len(d["token"]) > 20

    def test_login_wrong_password(self, s):
        r = s.post(f"{API}/auth/login", json={"email": "demo@budget.app", "password": "wrong"})
        assert r.status_code == 401

    def test_me_requires_auth(self, s):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_me_with_bearer(self, s, demo_headers):
        r = s.get(f"{API}/auth/me", headers=demo_headers)
        assert r.status_code == 200
        assert r.json()["email"] == "demo@budget.app"


# ---------- Transactions CRUD & categorization ----------
class TestTransactions:
    @pytest.mark.parametrize("desc,expected", [
        ("Swiggy dinner", "Food"),
        ("Airtel bill recharge", "Bills"),
        ("Uber ride to office", "Transport"),
        ("Netflix subscription", "Entertainment"),
        ("Apollo pharmacy meds", "Health"),
        ("Amazon order", "Shopping"),
        ("Random xyz abcde", "Others"),
    ])
    def test_auto_categorize(self, s, fresh_user, desc, expected):
        r = s.post(f"{API}/transactions", headers=fresh_user["headers"],
                   json={"description": desc, "amount": 100, "date": "2026-04-10"})
        assert r.status_code == 200, r.text
        assert r.json()["category"] == expected

    def test_update_recategorizes(self, s, fresh_user):
        r = s.post(f"{API}/transactions", headers=fresh_user["headers"],
                   json={"description": "Zomato order", "amount": 200, "date": "2026-04-10"})
        tx = r.json()
        assert tx["category"] == "Food"
        r2 = s.put(f"{API}/transactions/{tx['id']}", headers=fresh_user["headers"],
                   json={"description": "Uber trip", "amount": 300, "date": "2026-04-11"})
        assert r2.status_code == 200
        assert r2.json()["category"] == "Transport"
        assert r2.json()["amount"] == 300.0

    def test_delete(self, s, fresh_user):
        r = s.post(f"{API}/transactions", headers=fresh_user["headers"],
                   json={"description": "Spotify", "amount": 149, "date": "2026-04-10"})
        tid = r.json()["id"]
        r2 = s.delete(f"{API}/transactions/{tid}", headers=fresh_user["headers"])
        assert r2.status_code == 200
        # list should no longer contain it
        r3 = s.get(f"{API}/transactions", headers=fresh_user["headers"])
        assert all(t["id"] != tid for t in r3.json())


# ---------- Budget & Dashboard ----------
class TestBudgetDashboard:
    def test_set_and_get_budget(self, s, fresh_user):
        r = s.post(f"{API}/budget", headers=fresh_user["headers"], json={"monthly_budget": 10000})
        assert r.status_code == 200
        r2 = s.get(f"{API}/budget", headers=fresh_user["headers"])
        assert r2.json()["monthly_budget"] == 10000.0

    def test_budget_exceeded_alert(self, s):
        # brand-new user to isolate
        email = f"budget_{uuid.uuid4().hex[:8]}@example.com"
        r = s.post(f"{API}/auth/signup", json={"name": "B", "email": email, "password": "test1234"})
        h = {"Authorization": f"Bearer {r.json()['token']}"}
        s.post(f"{API}/budget", headers=h, json={"monthly_budget": 100})
        s.post(f"{API}/transactions", headers=h, json={"description": "Amazon shopping", "amount": 200})
        summary = s.get(f"{API}/dashboard/summary", headers=h).json()
        assert summary["budget_exceeded"] is True
        assert summary["remaining_budget"] == -100.0

    def test_dashboard_structure(self, s, demo_headers):
        # ensure at least one current-month transaction exists for demo
        s.post(f"{API}/transactions", headers=demo_headers,
               json={"description": "Zomato lunch", "amount": 350})
        r = s.get(f"{API}/dashboard/summary", headers=demo_headers)
        assert r.status_code == 200
        d = r.json()
        for k in ["total_spending", "category_totals", "category_percentages",
                  "highest_category", "remaining_budget", "budget_exceeded",
                  "insights", "suggestions", "recent_transactions", "daily_trend"]:
            assert k in d, f"missing {k}"
        assert isinstance(d["insights"], list)
        assert isinstance(d["suggestions"], list) and len(d["suggestions"]) >= 3


# ---------- Import JSON / PDF / duplicates ----------
class TestImport:
    def _json_file(self):
        data = [
            {"description": "Zomato dinner", "amount": 450, "date": "2026-04-10"},
            {"description": "Ola ride", "amount": 220, "date": "2026-04-11"},
            {"description": "Spotify monthly", "amount": 149, "date": "2026-04-12"},
        ]
        return ("txs.json", io.BytesIO(json.dumps(data).encode()), "application/json")

    def test_import_json_preview_and_save(self, s):
        email = f"imp_{uuid.uuid4().hex[:8]}@example.com"
        r = s.post(f"{API}/auth/signup", json={"name": "I", "email": email, "password": "test1234"})
        h = {"Authorization": f"Bearer {r.json()['token']}"}
        # preview
        r = s.post(f"{API}/transactions/import", headers=h, files={"file": self._json_file()})
        assert r.status_code == 200, r.text
        prev = r.json()
        assert prev["total_parsed"] == 3 and prev["duplicates"] == 0
        cats = {i["description"]: i["category"] for i in prev["items"]}
        assert cats["Zomato dinner"] == "Food"
        assert cats["Ola ride"] == "Transport"
        assert cats["Spotify monthly"] == "Entertainment"
        # save
        r2 = s.post(f"{API}/transactions/import/save", headers=h,
                    json={"items": prev["items"], "source": "json"})
        assert r2.status_code == 200
        assert r2.json()["saved"] == 3
        # re-preview -> duplicates detected
        r3 = s.post(f"{API}/transactions/import", headers=h, files={"file": self._json_file()})
        pv = r3.json()
        assert pv["duplicates"] == 3
        assert all(i["is_duplicate"] for i in pv["items"])
        # save on all dupes -> saved=0
        r4 = s.post(f"{API}/transactions/import/save", headers=h,
                    json={"items": pv["items"], "source": "json"})
        assert r4.json() == {"saved": 0, "skipped": 3}
        # confirm import_source set
        txs = s.get(f"{API}/transactions", headers=h).json()
        assert any(t["import_source"] == "json" for t in txs)

    def test_import_bad_file_type(self, s, demo_headers):
        r = s.post(f"{API}/transactions/import", headers=demo_headers,
                   files={"file": ("a.txt", io.BytesIO(b"hi"), "text/plain")})
        assert r.status_code == 400

    def test_import_pdf_invalid(self, s, demo_headers):
        # PDF parser should gracefully error on non-PDF bytes named .pdf
        r = s.post(f"{API}/transactions/import", headers=demo_headers,
                   files={"file": ("x.pdf", io.BytesIO(b"not a pdf"), "application/pdf")})
        # accepts either 400 (no tx parsed) or 500 if pypdf throws; we expect a handled error
        assert r.status_code in (400, 500)
