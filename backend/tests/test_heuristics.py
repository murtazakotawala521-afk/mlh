"""Heuristic checks that do not need a model or network."""

from app.heuristics import message_findings, score_for, url_findings


def test_otp_message_is_critical():
    findings = message_findings("Your bank account will be blocked today. Share the OTP 482193 now.")
    ids = {item.id for item in findings}
    assert "otp" in ids
    assert "threat" in ids
    assert score_for(findings)["score"] >= 60


def test_job_fee_message():
    text = "You are selected for the internship. Pay the seat confirmation fee of Rs 999 to confirm."
    ids = {item.id for item in message_findings(text)}
    assert "fee" in ids
    assert "job_offer" in ids


def test_lookalike_url_is_not_fetched():
    valid, findings = url_findings("http://paypa1.com/login")
    assert valid
    ids = {item.id for item in findings}
    assert "url_lookalike" in ids
    assert "url_login_path" in ids
    assert "url_no_https" in ids


def test_credential_in_authority():
    valid, findings = url_findings("https://paypal.com@evil.example/secure")
    assert valid
    assert any(item.id == "url_credentials" for item in findings)


def test_unreadable_address():
    valid, findings = url_findings("   ")
    assert valid is False
    assert findings == []
    valid, findings = url_findings("not a url with spaces only ??")
    assert valid is False
    assert findings == []
