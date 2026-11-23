export type Severity = "low" | "medium" | "high" | "critical";

export type Finding = {
  id: string;
  title: string;
  severity: Severity;
  weight: number;
  why: string;
  advice: string;
};

export type Source = {
  title: string;
  url: string;
  snippet: string;
};

export type Analysis = {
  kind: "message" | "url";
  valid: boolean;
  score: number;
  label: string;
  color: string;
  summary: string;
  findings: Finding[];
  score_note: string;
  used_ai: boolean;
  ai_summary: string | null;
  next_steps: string[];
  search_takeaway: string | null;
  sources: Source[];
  notice: string | null;
};

export async function analyze(kind: "message" | "url", text: string): Promise<Analysis> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, text }),
  });
  if (!response.ok) {
    let detail = "The checker could not complete that request.";
    try {
      const payload = await response.json();
      if (typeof payload.detail === "string") detail = payload.detail;
    } catch {
      /* keep the fallback */
    }
    throw new Error(detail);
  }
  return response.json();
}
