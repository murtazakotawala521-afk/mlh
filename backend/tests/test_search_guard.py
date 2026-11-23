from app.agent import _sanitize_query, hosts_in


def test_search_refuses_raw_urls_and_pasted_hosts():
    blocked = hosts_in("Check https://paypa1.com/login today")
    assert "paypa1.com" in blocked
    try:
        _sanitize_query("https://paypa1.com/login", blocked)
    except ValueError as exc:
        assert "raw URL" in str(exc)
    else:
        raise AssertionError("raw URL should be refused")
    try:
        _sanitize_query("is paypa1.com official", blocked)
    except ValueError as exc:
        assert "pasted address" in str(exc)
    else:
        raise AssertionError("pasted host should be refused")


def test_search_redacts_long_numbers():
    cleaned = _sanitize_query("bank OTP request pattern 482193", set())
    assert "482193" not in cleaned
    assert "bank OTP request pattern" in cleaned


def test_run_search_handles_no_results(monkeypatch):
    from app.agent import _run_search
    import ddgs
    from ddgs.exceptions import DDGSException

    class DummyDDGS:
        def text(self, *args, **kwargs):
            raise DDGSException("No results found.")

    monkeypatch.setattr(ddgs, "DDGS", DummyDDGS)
    assert _run_search("something that has zero results") == []
