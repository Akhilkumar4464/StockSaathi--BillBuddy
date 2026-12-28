import { RefreshCw, Send, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api/client";

const SAMPLE_QUESTIONS = [
  "Which items need urgent restocking?",
  "इस महीने सबसे ज्यादा मुनाफा किस प्रोडक्ट से हुआ?",
  "Which slow-moving items should I discount?",
];

export function AiAssistantPanel({ startDate, endDate }) {
  const [insightsData, setInsightsData] = useState(null);
  const [loadingInsights, setLoadingInsights] = useState(true);
  const [insightsError, setInsightsError] = useState("");

  const [question, setQuestion] = useState("");
  const [language, setLanguage] = useState("auto");
  const [asking, setAsking] = useState(false);
  const [qaHistory, setQaHistory] = useState([]);

  const loadInsights = useCallback(
    async (refresh = false) => {
      setLoadingInsights(true);
      setInsightsError("");
      try {
        const params = new URLSearchParams();
        if (startDate) params.set("startDate", startDate);
        if (endDate) params.set("endDate", endDate);
        if (refresh) params.set("refresh", "true");
        const data = await apiRequest(`/ai/insights?${params.toString()}`);
        setInsightsData(data);
      } catch (err) {
        setInsightsError(err.message);
      } finally {
        setLoadingInsights(false);
      }
    },
    [startDate, endDate]
  );

  useEffect(() => {
    loadInsights(false);
  }, [loadInsights]);

  const handleAsk = async (e, overrideQuestion = null) => {
    if (e) e.preventDefault();
    const q = (overrideQuestion ?? question).trim();
    if (q.length < 2) return;

    setAsking(true);
    try {
      const data = await apiRequest("/ai/ask", {
        method: "POST",
        body: JSON.stringify({
          question: q,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          language,
        }),
      });
      setQaHistory((prev) => [
        { question: q, answer: data.answer, cached: data.cached, fallback: data.fallback },
        ...prev,
      ]);
      if (!overrideQuestion) setQuestion("");
    } catch (err) {
      setQaHistory((prev) => [
        { question: q, answer: `Error: ${err.message}`, fallback: true },
        ...prev,
      ]);
    } finally {
      setAsking(false);
    }
  };

  const insights = insightsData?.insights;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Structured AI Insights */}
      <div className="card p-5 lg:col-span-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-accent" />
            <h3 className="text-base font-bold text-ink">AI Sales &amp; Demand Insights</h3>
            {insightsData?.cached && (
              <span className="rounded bg-navy px-2 py-0.5 text-[10px] text-muted border border-border">
                Cached
              </span>
            )}
            {insightsData?.fallback && (
              <span className="rounded bg-warning/15 px-2 py-0.5 text-[10px] font-medium text-warning">
                Code Fallback
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={loadingInsights}
            onClick={() => loadInsights(true)}
            className="btn-secondary px-3 py-1 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingInsights ? "animate-spin" : ""}`} />
            Refresh AI
          </button>
        </div>

        {insightsData?.notice && (
          <div className="rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-xs text-accent">
            {insightsData.notice}
          </div>
        )}

        {insightsError && (
          <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {insightsError}
          </div>
        )}

        {loadingInsights ? (
          <p className="py-8 text-sm text-muted">Analyzing sales &amp; forecast figures...</p>
        ) : insights ? (
          <div className="space-y-4 text-sm">
            <div className="rounded-lg border border-accent/30 bg-navy/60 p-3.5 text-ink">
              {insights.summary}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-navy/50 p-3">
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-success">
                  <TrendingUp className="h-3.5 w-3.5" /> Fast Movers
                </h4>
                <ul className="space-y-1 text-xs text-muted list-disc pl-4">
                  {insights.fastMovers.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-border bg-navy/50 p-3">
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-warning">
                  <TrendingDown className="h-3.5 w-3.5" /> Slow Movers
                </h4>
                <ul className="space-y-1 text-xs text-muted list-disc pl-4">
                  {insights.slowMovers.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-navy/50 p-3">
                <h4 className="mb-2 text-xs font-semibold uppercase text-primary">Demand Trends</h4>
                <ul className="space-y-1 text-xs text-muted list-disc pl-4">
                  {insights.demandTrends.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-border bg-navy/50 p-3">
                <h4 className="mb-2 text-xs font-semibold uppercase text-accent">
                  Suggested Actions
                </h4>
                <ul className="space-y-1 text-xs text-ink list-disc pl-4">
                  {insights.suggestedActions.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Bilingual English / Hindi Q&A */}
      <div className="card flex flex-col p-5 lg:col-span-5 space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h3 className="text-base font-bold text-ink">Ask StockSaathi AI</h3>
            <p className="text-xs text-muted">Ask in plain English or Hindi (हिंदी / Hinglish)</p>
          </div>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="input-field w-auto text-xs py-1"
          >
            <option value="auto">Auto (EN / HI)</option>
            <option value="en">English</option>
            <option value="hi">Hindi (हिंदी)</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_QUESTIONS.map((sample) => (
            <button
              key={sample}
              type="button"
              disabled={asking}
              onClick={() => handleAsk(null, sample)}
              className="rounded-full border border-border bg-navy/70 px-2.5 py-1 text-[11px] text-muted hover:border-accent/60 hover:text-accent transition text-left"
            >
              {sample}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => handleAsk(e)} className="flex gap-2">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about sales, profit, or stock..."
            className="input-field flex-1"
          />
          <button type="submit" disabled={asking || question.trim().length < 2} className="btn-primary">
            <Send className="h-4 w-4" />
            {asking ? "..." : "Ask"}
          </button>
        </form>

        <div className="flex-1 max-h-72 space-y-3 overflow-y-auto pr-1">
          {qaHistory.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">
              No questions asked yet. Click a sample prompt above or type your own question.
            </p>
          ) : (
            qaHistory.map((entry, idx) => (
              <div key={idx} className="rounded-lg border border-border bg-navy/60 p-3 space-y-1.5">
                <p className="text-xs font-semibold text-accent">Q: {entry.question}</p>
                <p className="text-xs leading-relaxed text-ink whitespace-pre-line">
                  {entry.answer}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
