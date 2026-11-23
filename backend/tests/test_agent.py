from unittest.mock import MagicMock
from app.agent import explain_with_ai, AiReadout, Source
from app.heuristics import Finding


def test_explain_with_ai_mocked(monkeypatch):
    mock_readout = AiReadout(
        summary="This message looks suspicious due to urgent tone and payment request.",
        next_steps=["Do not send money.", "Contact the organization directly."],
        search_takeaway="Public searches confirm this is a known phishing scheme.",
    )

    class DummyAgent:
        def invoke(self, *args, **kwargs):
            return {"structured_response": mock_readout}

    monkeypatch.setattr("app.agent.create_agent", lambda **kwargs: DummyAgent())
    monkeypatch.setattr("app.agent._groq_client", lambda: MagicMock())

    findings = [
        Finding(
            id="urgency",
            title="Urgent language",
            severity="medium",
            weight=16,
            why="Urgent pressure",
            advice="Pause and think",
        )
    ]
    score = {"score": 50, "label": "Suspicious", "raw": 50}

    result = explain_with_ai("message", "Act now or pay fine", findings, score)
    assert result["ai_summary"] == mock_readout.summary
    assert len(result["next_steps"]) == 2
    assert result["search_takeaway"] == mock_readout.search_takeaway
