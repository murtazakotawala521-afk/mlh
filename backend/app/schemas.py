from typing import Literal

from pydantic import BaseModel, Field, model_validator


class AnalyzeRequest(BaseModel):
    kind: Literal["message", "url"]
    text: str = Field(min_length=1, max_length=10000)

    @model_validator(mode="after")
    def limit_by_kind(self) -> "AnalyzeRequest":
        limit = 10000 if self.kind == "message" else 2048
        if len(self.text) > limit:
            raise ValueError(f"text is longer than {limit} characters")
        return self


class FindingOut(BaseModel):
    id: str
    title: str
    severity: Literal["low", "medium", "high", "critical"]
    weight: int
    why: str
    advice: str


class SourceOut(BaseModel):
    title: str
    url: str
    snippet: str


class AnalysisResponse(BaseModel):
    kind: Literal["message", "url"]
    valid: bool
    score: int
    label: str
    color: str
    summary: str
    findings: list[FindingOut]
    score_note: str
    used_ai: bool
    ai_summary: str | None = None
    next_steps: list[str] = []
    search_takeaway: str | None = None
    sources: list[SourceOut] = []
    notice: str | None = None


class HealthResponse(BaseModel):
    status: str
    groq_configured: bool
    model: str
