"""Deterministic scam-warning checks.

These rules score the text of a message or address. They never fetch,
resolve, or open a link.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Callable
from urllib.parse import urlsplit

Severity = str


@dataclass(frozen=True)
class Finding:
    id: str
    title: str
    severity: Severity
    weight: int
    why: str
    advice: str


def _rule(
    id: str,
    title: str,
    severity: str,
    weight: int,
    why: str,
    advice: str,
    test: Callable[[str], bool],
) -> tuple[Finding, Callable[[str], bool]]:
    return Finding(id, title, severity, weight, why, advice), test


_MESSAGE_RULES: list[tuple[Finding, Callable[[str], bool]]] = [
    _rule(
        "urgency",
        "Urgent or threatening language",
        "medium",
        16,
        "Pressure to act immediately can stop you from checking whether a message is real.",
        "Pause. Contact the organisation using a number or app you already trust.",
        lambda t: bool(
            re.search(
                r"\b(act now|immediately|urgent|today|within \d+ hours?|limited time|expires? today|last chance|right away|tonight)\b",
                t,
                re.I,
            )
        ),
    ),
    _rule(
        "threat",
        "Threat of account or service closure",
        "high",
        27,
        "Threats to block an account, disconnect a service, or take action today are often used to make people panic.",
        "Do not use the message link. Check your account through its official app or a known contact number.",
        lambda t: bool(
            re.search(
                r"\b(block(?:ed)?|suspend(?:ed)?|disconnect(?:ed)?|deactivat(?:ed|ion)|shut ?off|account.{0,25}(?:close|terminate)|legal action)\b",
                t,
                re.I,
            )
        ),
    ),
    _rule(
        "prize",
        "Unexpected prize or reward",
        "high",
        24,
        "Unexpected prizes often lead to requests for fees or personal details before anything can be claimed.",
        "Treat unexpected winnings with caution. Never pay a fee or share private details to claim a prize.",
        lambda t: bool(
            re.search(
                r"\b(won|winner|winning|prize|lottery|reward|giveaway|claim your|selected as a lucky)\b",
                t,
                re.I,
            )
        ),
    ),
    _rule(
        "large_money",
        "Unusually large or guaranteed money promise",
        "medium",
        17,
        "A large, easy, or guaranteed return can be bait to get you to pay or share information.",
        "Verify the offer independently and do not send money to unlock a promised return.",
        lambda t: bool(
            re.search(
                r"(?:₹|\b(?:rs\.?|inr|usd|\$)\s?)[\d,]+|\b(guaranteed (?:income|profit|return)|double your money|easy money|earn \d+%)",
                t,
                re.I,
            )
        ),
    ),
    _rule(
        "job_offer",
        "Job or internship offer worth checking",
        "low",
        9,
        "Scammers sometimes impersonate recruiters or use attractive offers to build trust before asking for money.",
        "Check the vacancy on the company’s official careers page and verify the recruiter independently.",
        lambda t: bool(
            re.search(
                r"\b(internship|intern|job offer|recruit(?:er|ment)|hiring|selected for (?:the )?(?:job|position|role)|employment offer)\b",
                t,
                re.I,
            )
        ),
    ),
    _rule(
        "fee",
        "Upfront job or registration fee",
        "high",
        34,
        "Legitimate hiring should not require you to pay to secure a job, interview, or internship.",
        "Do not pay. Contact the organisation using contact details from its official website.",
        lambda t: bool(
            re.search(
                r"\b(registration|application|processing|training|security|seat confirmation|joining)\s+(?:fee|fees|charge|deposit)\b|\bpay\s+(?:₹|rs\.?\s?\d|\$?\d)|\bfee\s+(?:to confirm|to secure|to get|for the job|for selection)\b",
                t,
                re.I,
            )
        ),
    ),
    _rule(
        "otp",
        "Request to share an OTP or verification code",
        "critical",
        45,
        "A one-time code can let someone sign in, approve a payment, or take over an account.",
        "Never share an OTP or verification code, even with someone claiming to be support.",
        lambda t: bool(
            re.search(
                r"\b(?:share|send|tell|provide|reply with|enter|forward)\b.{0,45}\b(?:otp|one[- ]time (?:password|code)|verification code|security code)\b|\b(?:otp|one[- ]time (?:password|code)|verification code)\b.{0,35}\b(?:share|send|tell|provide|reply|forward)\b",
                t,
                re.I,
            )
        ),
    ),
    _rule(
        "password",
        "Request for a password or login credentials",
        "critical",
        43,
        "A password gives access to your account. Real support should not ask you to send it in a message.",
        "Do not send passwords. If you already did, change it through the official service and enable extra sign-in protection.",
        lambda t: bool(
            re.search(
                r"\b(?:send|share|provide|reply with|confirm|verify)\b.{0,35}\b(?:password|passcode|login details|credentials|pin number)\b|\b(?:password|login details|credentials)\b.{0,30}\b(?:send|share|reply|provide)\b",
                t,
                re.I,
            )
        ),
    ),
    _rule(
        "banking",
        "Request for banking or card details",
        "high",
        34,
        "Banking details can be used to access funds or make unauthorised purchases.",
        "Do not share card numbers, CVV, bank login details, or account information in response to a message.",
        lambda t: bool(
            re.search(
                r"\b(?:bank details|card details|cvv|security code|full card number|account number|upi pin|debit card|credit card)\b",
                t,
                re.I,
            )
        ),
    ),
    _rule(
        "payment",
        "Pressure to make a payment",
        "medium",
        18,
        "A payment request combined with pressure or an unexpected claim deserves independent verification.",
        "Verify the bill or request through the official app or website you enter yourself.",
        lambda t: bool(
            re.search(
                r"\b(pay|payment|transfer|send money|deposit|wire funds|scan (?:this )?qr|upi)\b",
                t,
                re.I,
            )
        ),
    ),
    _rule(
        "impersonation",
        "Authority or organisation name used to create pressure",
        "low",
        8,
        "Scammers may pretend to represent a bank, government office, delivery company, or utility. A name alone does not verify who sent it.",
        "Use a contact method from the organisation’s official website, not the message.",
        lambda t: bool(
            re.search(
                r"\b(bank|government|govt|police|tax department|income tax|electricity board|customs|courier|parcel|delivery|\bkyc\b|support team)\b",
                t,
                re.I,
            )
        ),
    ),
    _rule(
        "shortener",
        "Shortened link detected",
        "medium",
        19,
        "A short link hides the destination, so you cannot tell from the message where it leads.",
        "Avoid opening it. Ask for the full address and verify through a trusted channel.",
        lambda t: bool(
            re.search(
                r"\b(?:https?:\/\/)?(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|cutt\.ly|rebrand\.ly|ow\.ly|buff\.ly|shorturl\.at)\/\S+",
                t,
                re.I,
            )
        ),
    ),
    _rule(
        "contact",
        "Unusual contact details or personal email",
        "low",
        8,
        "Personal email addresses, messaging-only contacts, or unfamiliar numbers may be hard to verify for an official offer.",
        "Find the organisation’s contact details independently and check whether they match.",
        lambda t: bool(
            re.search(
                r"\b(?:gmail\.com|yahoo\.com|outlook\.com|hotmail\.com|telegram|whatsapp only|contact on whatsapp|dm me)\b",
                t,
                re.I,
            )
        ),
    ),
    _rule(
        "poor_language",
        "Unusual wording or repeated punctuation",
        "low",
        5,
        "Odd phrasing or excessive punctuation can be a clue, but legitimate messages can contain mistakes too.",
        "Use this as one clue among others. Verify the sender and request before taking action.",
        lambda t: bool(
            re.search(
                r"(?:!!!+|\?\?\?+|\bdear (?:valued )?customer\b.{0,35}\bkindly\b|\bcongratulations dear\b)",
                t,
                re.I,
            )
        ),
    ),
]

SHORTENERS = {
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "goo.gl",
    "is.gd",
    "cutt.ly",
    "rebrand.ly",
    "ow.ly",
    "buff.ly",
    "shorturl.at",
    "rb.gy",
    "lnkd.in",
}
KNOWN_BRANDS = [
    "google",
    "microsoft",
    "apple",
    "amazon",
    "paypal",
    "facebook",
    "instagram",
    "whatsapp",
    "netflix",
    "linkedin",
    "sbi",
    "hdfc",
    "icici",
    "axisbank",
    "paytm",
    "phonepe",
    "gov.in",
]
RISKY_TLDS = {
    "zip",
    "mov",
    "top",
    "xyz",
    "click",
    "work",
    "country",
    "gq",
    "tk",
    "ml",
    "cf",
    "rest",
    "fit",
    "support",
}


def message_findings(text: str) -> list[Finding]:
    return [finding for finding, test in _MESSAGE_RULES if test(text)]


def _edit_distance(a: str, b: str) -> int:
    row = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        diagonal = row[0]
        row[0] = i
        for j in range(1, len(b) + 1):
            above = row[j]
            row[j] = min(row[j] + 1, row[j - 1] + 1, diagonal + (0 if a[i - 1] == b[j - 1] else 1))
            diagonal = above
    return row[len(b)]


@dataclass(frozen=True)
class ParsedAddress:
    trimmed: str
    authority: str
    host: str
    path: str
    query: str
    scheme: str


def parse_address(raw: str) -> ParsedAddress | None:
    """Parse a pasted address as text. Never resolve or fetch it."""
    trimmed = raw.strip()
    normalized = trimmed if re.match(r"^[a-z][a-z\d+.-]*://", trimmed, re.I) else f"http://{trimmed}"
    try:
        parts = urlsplit(normalized)
    except ValueError:
        return None
    if not parts.netloc and not parts.path:
        return None
    authority = parts.netloc
    if not authority and parts.path and " " not in parts.path:
        # urlsplit can leave a bare host in path when the scheme was added poorly.
        authority = parts.path.split("/")[0]
    at = authority.rfind("@")
    host_port = (authority[at + 1 :] if at >= 0 else authority).lower()
    if host_port.startswith("["):
        end = host_port.find("]")
        host = host_port[1:end] if end > 1 else ""
    else:
        host = re.sub(r":\d+$", "", host_port)
    if not host or re.search(r"[\s/?#]", host):
        return None
    scheme = (parts.scheme or "").lower()
    path = parts.path or ""
    if authority and path == f"/{authority}":
        path = ""
    return ParsedAddress(trimmed, authority, host, path, parts.query or "", scheme)


def url_findings(raw: str) -> tuple[bool, list[Finding]]:
    parsed = parse_address(raw)
    if parsed is None or not parsed.host:
        return False, []
    findings: list[Finding] = []

    def add(id: str, title: str, severity: str, weight: int, why: str, advice: str) -> None:
        findings.append(Finding(id, title, severity, weight, why, advice))

    ipv4 = bool(re.match(r"^(?:\d{1,3}\.){3}\d{1,3}$", parsed.host))
    ipv6 = ":" in parsed.host
    if ipv4 or ipv6:
        add(
            "url_ip",
            "IP address used as the host",
            "high",
            30,
            "An address made of numbers instead of a recognisable domain can be used to disguise a destination.",
            "Do not sign in or enter personal details. Verify the organisation through a known official address.",
        )
    if "@" in parsed.authority:
        add(
            "url_credentials",
            "Extra text before the real host",
            "high",
            32,
            "The @ symbol can make text that looks like a trusted site appear before a different actual host.",
            "Do not open it. Check the actual domain carefully or contact the organisation directly.",
        )
    labels = [part for part in parsed.host.split(".") if part]
    if len(labels) >= 5:
        add(
            "url_subdomains",
            "Many subdomains",
            "medium",
            17,
            "Several levels before the main domain can hide which site actually controls the address.",
            "Read the domain from right to left and verify the registered organisation independently.",
        )
    if parsed.host in SHORTENERS:
        add(
            "url_shortener",
            "Shortened address",
            "medium",
            20,
            "A short address conceals its destination, so its target cannot be checked from the text alone.",
            "Avoid opening it. Ask for the full address or use an official channel.",
        )
    suffix = labels[-1] if labels else ""
    if suffix in RISKY_TLDS:
        add(
            "url_tld",
            "Uncommon or frequently abused domain ending",
            "low",
            10,
            f"The “.{suffix}” ending is sometimes used in deceptive links. An ending alone does not prove a site is harmful.",
            "Verify the exact domain through an independently trusted source.",
        )
    if re.search(r"[\u0080-\U0010ffff]", parsed.host):
        add(
            "url_unicode",
            "Non-standard characters in the domain",
            "medium",
            18,
            "Some characters can resemble familiar letters while pointing to a different domain.",
            "Do not rely on how the domain looks. Verify using the organisation’s official app or known address.",
        )
    if re.search(r"%40|%2f|%5c|%00", parsed.trimmed, re.I) or "\\" in parsed.trimmed:
        add(
            "url_encoded",
            "Unusual encoded or backslash characters",
            "medium",
            14,
            "Encoded separators or backslashes can make an address harder to read and may disguise its structure.",
            "Avoid entering information until you have verified the exact address.",
        )
    country_suffix = len(labels) > 2 and labels[-2] in {"co", "com", "net", "org", "gov", "ac"}
    root_label = labels[-3] if country_suffix and len(labels) > 2 else (labels[-2] if len(labels) > 1 else labels[0])
    all_text = parsed.host + parsed.path + parsed.query
    brand_name = next(
        (brand for brand in KNOWN_BRANDS if brand != "gov.in" and brand in all_text and root_label != brand),
        None,
    )
    if brand_name:
        add(
            "url_brand",
            "Brand name appears outside its main domain",
            "high",
            28,
            f"The text mentions “{brand_name}” but the main domain does not appear to belong to that brand.",
            "A brand name in a subdomain or path does not make a site official. Check the exact registered domain.",
        )
    lookalike = next(
        (
            brand
            for brand in KNOWN_BRANDS
            if len(brand) >= 5 and brand not in parsed.host and _edit_distance(root_label, brand) <= 1
        ),
        None,
    )
    if lookalike:
        add(
            "url_lookalike",
            "Domain may imitate a familiar brand",
            "high",
            26,
            f"The domain name is very close to “{lookalike}” but is spelled differently. That can be used to imitate a familiar service.",
            "Do not sign in from this address. Find the service’s official app or type its known address yourself.",
        )
    if re.search(r"\b(?:login|signin|verify|account|secure|update|password|wallet|payment|kyc|auth)\b", parsed.path + parsed.query, re.I):
        add(
            "url_login_path",
            "Sign-in or account action in the address",
            "low",
            9,
            "This path suggests a sign-in, verification, or payment action. Such pages are common in phishing, though legitimate sites use them too.",
            "Only sign in after confirming the exact domain independently.",
        )
    if re.search(r"https?:\/\/|%3a%2f%2f", parsed.path + parsed.query, re.I):
        add(
            "url_nested",
            "Another address embedded inside the link",
            "medium",
            16,
            "A second address inside a path or parameter can be used to redirect people or make the destination harder to understand.",
            "Avoid opening it and verify the expected destination from a trusted source.",
        )
    if parsed.scheme != "https":
        add(
            "url_no_https",
            "Address does not use HTTPS",
            "low",
            7,
            "This address does not show an HTTPS connection. That does not prove it is a scam, but information sent to it may not be protected in transit.",
            "Do not enter sensitive information unless you have verified the site and the connection.",
        )
    return True, findings


def score_for(findings: list[Finding]) -> dict:
    unique = list({item.id: item for item in findings}.values())
    raw = sum(item.weight for item in unique)
    score = min(100, raw)
    if score <= 20:
        label, color = "Low risk", "#7c985c"
    elif score <= 40:
        label, color = "Moderate risk", "#b7a052"
    elif score <= 60:
        label, color = "Suspicious", "#d39b49"
    elif score <= 80:
        label, color = "High risk", "#d77c54"
    else:
        label, color = "Critical risk", "#c94f45"
    return {"score": score, "label": label, "color": color, "raw": raw}


def summary_for(score: int) -> str:
    if score == 0:
        return "No common warning signs matched our checks. This does not prove the message or address is safe."
    if score <= 20:
        return "A few low-level clues appeared. This is not proof of fraud, so verify anything unexpected."
    if score <= 40:
        return "Some warning signs appeared. Take a moment to confirm the sender and request independently."
    if score <= 60:
        return "Several warning signs appeared. Avoid sharing information or paying until you have verified it."
    if score <= 80:
        return "Strong warning signs appeared. Do not click, reply, pay, or share private information before independent verification."
    return "Multiple serious warning signs appeared. Do not click, reply, pay, or share credentials. Contact the organisation through a trusted channel."


def score_note(findings: list[Finding], raw: int) -> str:
    parts = " + ".join(str(item.weight) for item in findings) or "0"
    cap = " (capped at 100)" if raw > 100 else ""
    return f"Score = {parts} points{cap}. Each rule counts once. This is a heuristic, not a verdict."
