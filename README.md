# Signal — Scam & Phishing Checker

An awareness tool for pasted messages and web addresses. A FastAPI service scores common warning signs, then a LangChain agent on Groq can explain the result and search the public web. The Next.js app is the interface. The pasted link is never opened.

The original single-page checker is still in `index.html`, `app.js`, and `styles.css`. It runs entirely in the browser and does not call an API.

## What it checks

Message checks cover urgency, threats, prizes, money promises, hiring, upfront fees, OTPs, passwords, banking details, payment pressure, impersonation cues, shortened links, personal contact details, and unusual wording.

URL checks read the address as text only: IP hosts, extra text before the real host, long subdomain chains, shorteners, selected domain endings, unusual characters, brand names outside the main domain, lookalike spellings, sign-in paths, nested addresses, and a missing HTTPS scheme.

Matched rules add their weight once. The total is capped at 100: 0–20 Low risk, 21–40 Moderate risk, 41–60 Suspicious, 61–80 High risk, 81–100 Critical risk. A low score does not prove a message or address is safe.

## AI and web search

When `GROQ_API_KEY` is set, LangChain sends the pasted text and the heuristic findings to Groq. The model can call a `web_search` tool (DuckDuckGo) for an organisation’s official site or a published scam pattern. The tool refuses raw URLs, the pasted host, and long numbers such as codes, so it does not fetch the suspicious link or put a one-time code into a query.

Without a Groq key, the API still returns the heuristic score and findings.

## Run it

Backend:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# put your key in GROQ_API_KEY (default model is qwen/qwen3.8-27b)
uvicorn app.main:app --reload --port 8000
```

Frontend (Node.js 20 or newer):

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. The Next.js app proxies `/api/*` to http://127.0.0.1:8000.

## Privacy

Pasted text is sent to the API on your machine. With a Groq key, that text is also sent to Groq, and short search queries (not the raw link) are sent to DuckDuckGo. Nothing is stored after the response is returned.
