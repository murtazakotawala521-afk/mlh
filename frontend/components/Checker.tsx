"use client";

import { useState } from "react";
import { analyze, type Analysis, type Finding } from "@/lib/api";

function severityClass(severity: Finding["severity"]) {
  if (severity === "critical" || severity === "high") return "severity-high";
  if (severity === "medium") return "severity-medium";
  return "severity-low";
}

function Readout({ result }: { result: Analysis }) {
  if (!result.valid) {
    return (
      <div>
        <div className="result-header">
          <div>
            <span className="result-kicker">INPUT NEEDED</span>
            <h3>That address is hard to read.</h3>
          </div>
        </div>
        <p className="result-summary">{result.summary}</p>
      </div>
    );
  }

  const ordered = [...result.findings].sort((a, b) => b.weight - a.weight);
  return (
    <div>
      <div className="result-header">
        <div>
          <span className="result-kicker">{result.kind === "url" ? "URL READOUT" : "MESSAGE READOUT"}</span>
          <h3>{result.label}</h3>
        </div>
        <div>
          <div className="score-wrap">
            <div
              className="score-ring"
              style={{ ["--score" as string]: result.score, ["--score-color" as string]: result.color }}
            >
              <strong>{result.score}</strong>
            </div>
          </div>
          <span className="score-caption">OUT OF 100</span>
        </div>
      </div>
      <p className="result-summary">{result.summary}</p>
      {ordered.length ? (
        <ul className="finding-list">
          {ordered.map((finding) => (
            <li className="finding" key={finding.id}>
              <div className="finding-top">
                <span className={`severity-dot ${severityClass(finding.severity)}`} />
                <span className="finding-title">{finding.title}</span>
                <span className="severity-label">{finding.severity}</span>
              </div>
              <p>{finding.why}</p>
              <p className="advice">Next step: {finding.advice}</p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="no-findings">
          No common warning signs matched this text. Scams can still be convincing or new. Verify unexpected requests independently.
        </div>
      )}
      {result.used_ai && result.ai_summary ? (
        <div className="ai-block">
          <p className="ai-kicker">AI explanation</p>
          <p>{result.ai_summary}</p>
          {result.next_steps.length > 0 && (
            <ul className="next-steps">
              {result.next_steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          )}
          {result.search_takeaway && (
            <>
              <p className="ai-kicker" style={{ marginTop: 14 }}>
                Web search
              </p>
              <p>{result.search_takeaway}</p>
            </>
          )}
          {result.sources.length > 0 && (
            <ul className="source-list">
              {result.sources.map((source) => (
                <li key={source.url}>
                  <a href={source.url} target="_blank" rel="noreferrer">
                    <span className="source-title">{source.title}</span>
                    <span className="source-url">{source.url}</span>
                    {source.snippet && <span className="source-snippet">{source.snippet}</span>}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
      <p className="score-note">{result.score_note}</p>
      {result.notice && <p className="notice">{result.notice}</p>}
    </div>
  );
}

export default function Checker() {
  const [mode, setMode] = useState<"message" | "url">("message");
  const [message, setMessage] = useState("");
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<Analysis | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const current = mode === "message" ? message : url;
  const limit = mode === "message" ? 10000 : 2048;

  async function onAnalyze() {
    const text = current.trim();
    if (!text) return;
    setLoading(true);
    setError("");
    try {
      setResult(await analyze(mode, text));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function onClear() {
    setMessage("");
    setUrl("");
    setResult(null);
    setError("");
  }

  return (
    <section className="checker-section" id="checker" aria-labelledby="checker-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">THE QUICK CHECK</p>
          <h2 id="checker-title">Read the signs.</h2>
        </div>
        <p>
          Text is sent to this app’s API for scoring.
          <br />
          The pasted link itself is never opened.
        </p>
      </div>
      <div className="checker-grid">
        <div className="input-panel">
          <div className="tabs" role="tablist" aria-label="What would you like to check?">
            <button
              className={`tab${mode === "message" ? " active" : ""}`}
              type="button"
              role="tab"
              aria-selected={mode === "message"}
              onClick={() => setMode("message")}
            >
              <span>▤</span> Message
            </button>
            <button
              className={`tab${mode === "url" ? " active" : ""}`}
              type="button"
              role="tab"
              aria-selected={mode === "url"}
              onClick={() => setMode("url")}
            >
              <span>↗</span> URL
            </button>
          </div>
          {mode === "message" ? (
            <div>
              <label className="input-label" htmlFor="message-input">
                Paste a message or offer
              </label>
              <p className="input-hint">SMS, WhatsApp forward, job offer, or anything that raised a flag.</p>
              <textarea
                id="message-input"
                maxLength={10000}
                placeholder="Paste the message here…"
                spellCheck={false}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
            </div>
          ) : (
            <div>
              <label className="input-label" htmlFor="url-input">
                Paste a web address
              </label>
              <p className="input-hint">We inspect the text of the address only. We never open it.</p>
              <input
                id="url-input"
                type="text"
                maxLength={2048}
                placeholder="https://example.com"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                inputMode="url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
              />
            </div>
          )}
          <div className="input-bottom">
            <span>
              {current.length.toLocaleString()} / {limit.toLocaleString()}
            </span>
            <button className="clear-btn" type="button" onClick={onClear}>
              Clear
            </button>
          </div>
          <button className="analyze-btn" type="button" onClick={onAnalyze} disabled={loading}>
            <span>{loading ? "Checking…" : "Check for warning signs"}</span>
            <span aria-hidden="true">↗</span>
          </button>
          <p className="input-footnote">
            <span aria-hidden="true">⌑</span> Built-in checks plus a Groq explanation. Search looks up public warnings, not the link.
          </p>
          {error && <p className="error-banner">{error}</p>}
        </div>
        <div className="result-panel" aria-live="polite">
          {result ? (
            <Readout result={result} />
          ) : (
            <div className="empty-state">
              <div className="empty-icon">✳</div>
              <h3>Your readout will show up here.</h3>
              <p>Paste something you’re unsure about and run a check. We’ll explain what stood out and what you can do next.</p>
              <div className="empty-divider" />
              <p className="empty-small">
                <span>✦</span> A low score doesn’t prove a message is safe.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
