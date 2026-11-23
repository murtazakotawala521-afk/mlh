"""LangChain agent on Groq.

The agent can call a web_search tool for an organisation's official site or a
published scam pattern. The tool refuses raw URLs so a pasted link is never
opened or fetched.
"""

from __future__ import annotations

import os
import re
from dataclasses import dataclass, field

from langchain.agents import create_agent
from langchain_core.messages import HumanMessage
from langchain_core.tools import tool
from langchain_groq import ChatGroq
from pydantic import BaseModel, Field

from app.heuristics import Finding

_URL_RE = re.compile(r"https?://|www\.", re.I)
_HOST_RE = re.compile(r"\b(?:[a-z0-9-]+\.)+[a-z]{2,}\b", re.I)
_LONG_NUMBER_RE = re.compile(r"\d{6,}")


class AiReadout(BaseModel):
    summary: str = Field(
        description="Two or three plain sentences explaining the risk. Do not claim the message is definitely safe or definitely a scam."
    )
    next_steps: list[str] = Field(
        description="Up to three practical next steps. Never tell the person to open the pasted link."
    )
    search_takeaway: str = Field(
        description="What the public search results added, or a short note that search was not useful. Do not invent sources."
    )


@dataclass
class Source:
    title: str
    url: str
    snippet: str


@dataclass
class SearchLog:
    items: list[Source] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)
    calls: int = 0


def hosts_in(text: str) -> set[str]:
    return {match.group(0).lower() for match in _HOST_RE.finditer(text)}


def _sanitize_query(query: str, blocked_hosts: set[str]) -> str:
    cleaned = " ".join(query.split())
    if not cleaned:
        raise ValueError("Empty search query.")
    if _URL_RE.search(cleaned):
        raise ValueError(
            "Do not search a raw URL. Search for the organisation name or a short scam pattern instead."
        )
    lowered = cleaned.lower()
    for host in blocked_hosts:
        if host and len(host) > 3 and host in lowered:
            raise ValueError(
                "Do not look up the pasted address. Search for the brand's official site or a scam pattern."
            )
    cleaned = _LONG_NUMBER_RE.sub("[redacted]", cleaned)
    return cleaned[:180]


def _run_search(query: str) -> list[Source]:
    try:
        from ddgs import DDGS
    except ImportError:  # pragma: no cover
        from duckduckgo_search import DDGS

    try:
        rows = list(DDGS().text(query, max_results=4))
    except Exception as exc:
        if "no results" in str(exc).lower():
            return []
        raise

    sources: list[Source] = []
    for row in rows or []:
        title = str(row.get("title") or "Untitled result").strip()
        url = str(row.get("href") or row.get("url") or "").strip()
        snippet = str(row.get("body") or row.get("snippet") or "").strip()
        if url:
            sources.append(Source(title=title[:180], url=url[:500], snippet=snippet[:400]))
    return sources


def build_web_search_tool(log: SearchLog, blocked_hosts: set[str]):
    @tool
    def web_search(query: str) -> str:
        """Search the public web for an organisation's official domain or published scam warnings.

        Pass a short factual query such as "HDFC bank official website" or
        "internship seat confirmation fee scam". Never pass a full URL, a pasted
        link, a one-time code, a password, a card number, or a phone number.
        """
        if log.calls >= 2:
            return "Search limit reached. Use the results you already have and do not invent sources."
        try:
            safe_query = _sanitize_query(query, blocked_hosts)
        except ValueError as exc:
            log.errors.append(str(exc))
            return f"Search refused: {exc}"
        log.calls += 1
        try:
            found = _run_search(safe_query)
        except Exception as exc:  # network or provider failure
            log.errors.append(f"Search failed: {exc}")
            return "Search failed. Continue from the heuristic findings only and do not invent sources."
        if not found:
            return f"No public results for: {safe_query}"
        log.items.extend(found)
        lines = [f"Results for: {safe_query}"]
        for index, item in enumerate(found, start=1):
            lines.append(f"{index}. {item.title}\n{item.url}\n{item.snippet}")
        return "\n\n".join(lines)

    return web_search


_SYSTEM = """You help people notice possible fraud in a message or web address they pasted.
You are an awareness aid, not a verdict and not a malware scanner.

Rules:
- Never tell the person to open, click, visit, or sign in through the pasted link.
- Use the web_search tool at most twice, and only when a public lookup would help.
- Search for the organisation's official website or a short description of the scam pattern.
- Never put the pasted URL, a one-time code, a password, a card number, an account number, or a phone number in a search query.
- Ground warning signs in the heuristic findings you are given. Add public context only when a search result supports it.
- If search returns nothing useful, say so. Do not invent articles, domains, or statistics.
- A low score does not mean the message or address is safe.
- Finish with the structured readout. Do not claim a source you did not receive from web_search.
"""


def _finding_lines(findings: list[Finding]) -> str:
    if not findings:
        return "No heuristic warning signs matched."
    return "\n".join(
        f"- {item.title} ({item.severity}, {item.weight} points): {item.why}" for item in findings
    )


def _groq_client() -> ChatGroq:
    return ChatGroq(
        api_key=os.environ["GROQ_API_KEY"],
        model=os.environ.get("GROQ_MODEL", "qwen/qwen3.8-27b"),
        temperature=0.2,
        max_retries=1,
    )


def explain_with_ai(kind: str, text: str, findings: list[Finding], score: dict) -> dict:
    """Ask a LangChain tool-calling agent for a plain-language readout."""
    log = SearchLog()
    blocked = hosts_in(text)
    agent = create_agent(
        model=_groq_client(),
        tools=[build_web_search_tool(log, blocked)],
        system_prompt=_SYSTEM,
        response_format=AiReadout,
    )
    clipped = text.strip()[:4000]
    result = agent.invoke(
        {
            "messages": [
                HumanMessage(
                    content=(
                        f"Kind: {kind}\n"
                        f"Heuristic score: {score['score']}/100 ({score['label']}).\n"
                        f"Heuristic findings:\n{_finding_lines(findings)}\n\n"
                        "Pasted text (do not repeat secrets such as codes or passwords in your answer or in a search):\n"
                        f"{clipped}"
                    )
                )
            ]
        },
        config={"recursion_limit": 10},
    )
    readout = result.get("structured_response")
    if not isinstance(readout, AiReadout):
        raise RuntimeError("The model did not return a structured explanation.")
    seen: set[str] = set()
    sources: list[Source] = []
    for item in log.items:
        if item.url in seen:
            continue
        seen.add(item.url)
        sources.append(item)
    return {
        "ai_summary": readout.summary.strip(),
        "next_steps": [step.strip() for step in readout.next_steps if step.strip()][:3],
        "search_takeaway": readout.search_takeaway.strip(),
        "sources": sources[:6],
    }
