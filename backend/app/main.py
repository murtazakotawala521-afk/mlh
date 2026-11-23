import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.agent import explain_with_ai
from app.heuristics import (
    Finding,
    message_findings,
    score_for,
    score_note,
    summary_for,
    url_findings,
)
from app.schemas import AnalysisResponse, AnalyzeRequest, FindingOut, HealthResponse, SourceOut

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
load_dotenv()

app = FastAPI(title="Signal", version="1.0.0")
origins = [
    origin.strip()
    for origin in os.environ.get(
        "CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


def _groq_ready() -> bool:
    return bool(os.environ.get("GROQ_API_KEY", "").strip())


def _to_out(findings: list[Finding]) -> list[FindingOut]:
    return [
        FindingOut(
            id=item.id,
            title=item.title,
            severity=item.severity,  # type: ignore[arg-type]
            weight=item.weight,
            why=item.why,
            advice=item.advice,
        )
        for item in findings
    ]


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        groq_configured=_groq_ready(),
        model=os.environ.get("GROQ_MODEL", "qwen/qwen3.8-27b"),
    )


@app.post("/api/analyze", response_model=AnalysisResponse)
def analyze(body: AnalyzeRequest) -> AnalysisResponse:
    text = body.text.strip()
    if body.kind == "message":
        if len(text) > 10000:
            text = text[:10000]
        findings = message_findings(text)
        valid = True
    else:
        if len(text) > 2048:
            text = text[:2048]
        valid, findings = url_findings(text)
        if not valid:
            return AnalysisResponse(
                kind="url",
                valid=False,
                score=0,
                label="Input needed",
                color="#7c985c",
                summary="Paste a domain or web address, such as example.com. This checker only reads what you paste and does not open it.",
                findings=[],
                score_note="No score, because the address could not be read.",
                used_ai=False,
            )

    scored = score_for(findings)
    response = AnalysisResponse(
        kind=body.kind,
        valid=True,
        score=scored["score"],
        label=scored["label"],
        color=scored["color"],
        summary=summary_for(scored["score"]),
        findings=_to_out(findings),
        score_note=score_note(findings, scored["raw"]),
        used_ai=False,
    )
    if not _groq_ready():
        response.notice = "Groq is not configured, so this readout uses the built-in checks only. Add GROQ_API_KEY to enable the AI explanation and web search."
        return response
    try:
        ai = explain_with_ai(body.kind, text, findings, scored)
    except Exception as exc:
        response.notice = f"The built-in checks finished, but the AI explanation failed: {exc}"
        return response
    response.used_ai = True
    response.ai_summary = ai["ai_summary"]
    response.next_steps = ai["next_steps"]
    response.search_takeaway = ai["search_takeaway"]
    response.sources = [
        SourceOut(title=item.title, url=item.url, snippet=item.snippet) for item in ai["sources"]
    ]
    return response
