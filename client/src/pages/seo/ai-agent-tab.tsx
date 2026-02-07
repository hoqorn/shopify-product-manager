import { Tile, Button, Tag } from "@carbon/react";
import { Bot, Zap, Loader2, AlertTriangle, CheckCircle, Target, Star, ArrowUpRight, RefreshCw } from "lucide-react";
import { useState, useContext } from "react";
import { useToast } from "@/hooks/use-toast";
import { QuickTestContext, QUICK_TEST_LIMIT } from "@/hooks/use-seo-context";
import { getGradeColor, type AgentReport } from "@/components/seo/shared";

export default function AiAgentTab() {
  const { toast } = useToast();
  const [analyzing, setAnalyzing] = useState(false);
  const [report, setReport] = useState<AgentReport | null>(null);
  const [rawResponse, setRawResponse] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { quickTest } = useContext(QuickTestContext);

  const runAnalysis = async (limit?: number) => {
    const effectiveLimit = limit ?? (quickTest ? QUICK_TEST_LIMIT : undefined);
    setAnalyzing(true);
    setReport(null);
    setRawResponse("");
    setError(null);

    try {
      const response = await fetch("/api/seo/ai-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(effectiveLimit ? { limit: effectiveLimit } : {}),
      });

      if (!response.ok) {
        let errMsg = "Failed to run analysis";
        try { const d = await response.json(); errMsg = d.error || errMsg; } catch {}
        throw new Error(errMsg);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response stream");

      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value, { stream: true });
        const lines = text.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.done) {
                try {
                  let jsonStr = accumulated.trim();
                  if (jsonStr.startsWith("```json")) jsonStr = jsonStr.replace(/^```json\s*/, "").replace(/```\s*$/, "");
                  if (jsonStr.startsWith("```")) jsonStr = jsonStr.replace(/^```\s*/, "").replace(/```\s*$/, "");
                  const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
                  if (jsonMatch) jsonStr = jsonMatch[0];
                  const parsed = JSON.parse(jsonStr);
                  setReport({
                    overallGrade: parsed.overallGrade || "?",
                    overallSummary: parsed.overallSummary || "Analysis complete.",
                    categories: Array.isArray(parsed.categories) ? parsed.categories : [],
                    topPriorities: Array.isArray(parsed.topPriorities) ? parsed.topPriorities : [],
                    quickWins: Array.isArray(parsed.quickWins) ? parsed.quickWins : [],
                  });
                } catch (e) {
                  console.error("Failed to parse AI response:", e);
                  setError("AI returned an unexpected format. Please try again.");
                }
              } else if (data.content) {
                accumulated += data.content;
                setRawResponse(accumulated);
              } else if (data.error) {
                throw new Error(data.error);
              }
            } catch (e) {
              if (e instanceof Error && e.message !== "Failed to parse AI response:") {
                // Skip JSON parse errors for SSE chunks
              }
            }
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Analysis failed";
      setError(msg);
      toast({ title: "Analysis Failed", description: msg, variant: "destructive" });
    } finally {
      setAnalyzing(false);
    }
  };

  const getStatusTag = (status: string) => {
    switch (status) {
      case "good": return <Tag type="green" size="sm">Good</Tag>;
      case "warning": return <Tag type="purple" size="sm">Needs Work</Tag>;
      case "critical": return <Tag type="red" size="sm">Critical</Tag>;
      default: return <Tag type="gray" size="sm">{status}</Tag>;
    }
  };

  const getImpactTag = (impact: string) => {
    switch (impact) {
      case "high": return <Tag type="red" size="sm">High Impact</Tag>;
      case "medium": return <Tag type="purple" size="sm">Medium</Tag>;
      case "low": return <Tag type="teal" size="sm">Low</Tag>;
      default: return null;
    }
  };

  const getEffortTag = (effort: string) => {
    switch (effort) {
      case "easy": return <Tag type="green" size="sm">Easy</Tag>;
      case "medium": return <Tag type="cyan" size="sm">Medium</Tag>;
      case "hard": return <Tag type="purple" size="sm">Hard</Tag>;
      default: return null;
    }
  };

  return (
    <div className="space-y-4">
      <Tile>
        <div className="flex-between">
          <div>
            <h4 className="section-title flex-gap">
              <Bot className="w-5 h-5" />
              AI SEO Agent
            </h4>
            <p className="text-secondary text-sm">
              ChatGPT analyzes all your SEO data across every category and gives you a prioritized improvement plan
            </p>
          </div>
          <div className="flex-gap">
            <Button
              kind="secondary"
              size="md"
              onClick={() => runAnalysis(2)}
              disabled={analyzing}
              renderIcon={() => analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
            >
              Quick Test (2 Products)
            </Button>
            <Button
              kind="primary"
              size="md"
              onClick={() => runAnalysis()}
              disabled={analyzing}
              renderIcon={() => analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
            >
              {analyzing ? "Analyzing..." : "Run Full Analysis"}
            </Button>
          </div>
        </div>
      </Tile>

      {analyzing && !report && (
        <Tile>
          <div style={{ textAlign: 'center', padding: '2rem' }}>
            <Loader2 className="w-8 h-8 animate-spin" style={{ margin: '0 auto 1rem', color: '#0043ce' }} />
            <h4 className="font-medium mb-2">ChatGPT is analyzing your store...</h4>
            <p className="text-secondary text-sm">Checking SEO scores, keywords, content, images, links, and more</p>
            {rawResponse && (
              <div style={{ marginTop: '1rem', textAlign: 'left', background: 'var(--cds-layer-02)', borderRadius: '4px', padding: '0.75rem', maxHeight: '100px', overflowY: 'auto', fontSize: '0.75rem', color: '#525252' }}>
                <span style={{ opacity: 0.5 }}>Generating report...</span>
              </div>
            )}
          </div>
        </Tile>
      )}

      {error && !report && !analyzing && (
        <Tile>
          <div className="empty-state">
            <AlertTriangle style={{ color: '#da1e28' }} />
            <h3>Analysis Failed</h3>
            <p>{error}</p>
            <Button kind="secondary" size="sm" onClick={() => runAnalysis()}>Try Again</Button>
          </div>
        </Tile>
      )}

      {report && (
        <>
          <Tile>
            <div style={{ textAlign: 'center', padding: '1rem 0' }}>
              <div style={{
                width: '80px', height: '80px', borderRadius: '50%',
                background: getGradeColor(report.overallGrade),
                color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '2rem', fontWeight: 700, margin: '0 auto 1rem',
              }}>
                {report.overallGrade}
              </div>
              <h3 className="font-semibold" style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>
                Overall SEO Grade
              </h3>
              <p className="text-secondary" style={{ maxWidth: '600px', margin: '0 auto' }}>
                {report.overallSummary}
              </p>
            </div>
          </Tile>

          <div className="stats-grid">
            {report.categories.map((cat, idx) => (
              <Tile key={idx}>
                <div style={{ padding: '0.25rem 0' }}>
                  <div className="flex-between mb-2">
                    <span className="font-medium text-sm">{cat.name}</span>
                    <div className="flex-gap">
                      {getStatusTag(cat.status)}
                      <span style={{ color: getGradeColor(cat.grade), fontWeight: 700, fontSize: '1.25rem' }}>
                        {cat.grade}
                      </span>
                    </div>
                  </div>
                  <p className="text-secondary text-sm mb-2">{cat.finding}</p>
                  {cat.recommendations.length > 0 && (
                    <div style={{ borderTop: '1px solid var(--cds-border-subtle)', paddingTop: '0.5rem' }}>
                      {cat.recommendations.map((rec, ri) => (
                        <div key={ri} className="flex-gap text-sm" style={{ marginBottom: '0.25rem', alignItems: 'flex-start' }}>
                          <ArrowUpRight className="w-3 h-3" style={{ color: '#0043ce', flexShrink: 0, marginTop: '3px' }} />
                          <span>{rec}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Tile>
            ))}
          </div>

          {report.topPriorities && report.topPriorities.length > 0 && (
            <Tile>
              <h4 className="section-title flex-gap mb-3">
                <Target className="w-5 h-5" />
                Top Priorities
              </h4>
              <div className="space-y-4">
                {report.topPriorities.map((p, idx) => (
                  <div key={idx} style={{
                    padding: '0.75rem',
                    border: '1px solid var(--cds-border-subtle)',
                    borderRadius: '4px',
                    borderLeft: `4px solid ${p.impact === 'high' ? '#da1e28' : p.impact === 'medium' ? '#8e6a00' : '#0043ce'}`,
                  }}>
                    <div className="flex-between mb-1">
                      <div className="flex-gap">
                        <span style={{
                          width: '24px', height: '24px', borderRadius: '50%',
                          background: '#0043ce', color: 'white', display: 'flex',
                          alignItems: 'center', justifyContent: 'center',
                          fontSize: '0.75rem', fontWeight: 700, flexShrink: 0,
                        }}>
                          {p.priority}
                        </span>
                        <span className="font-medium">{p.action}</span>
                      </div>
                      <div className="flex-gap">
                        {getImpactTag(p.impact)}
                        {getEffortTag(p.effort)}
                      </div>
                    </div>
                    <p className="text-secondary text-sm" style={{ marginLeft: '2rem' }}>{p.explanation}</p>
                  </div>
                ))}
              </div>
            </Tile>
          )}

          {report.quickWins && report.quickWins.length > 0 && (
            <Tile>
              <h4 className="section-title flex-gap mb-3">
                <Star className="w-5 h-5" />
                Quick Wins
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '0.5rem' }}>
                {report.quickWins.map((win, idx) => (
                  <div key={idx} className="flex-gap" style={{
                    padding: '0.5rem 0.75rem',
                    background: 'var(--cds-layer-02)',
                    borderRadius: '4px',
                    fontSize: '0.875rem',
                    alignItems: 'flex-start',
                  }}>
                    <CheckCircle className="w-4 h-4" style={{ color: '#0e6027', flexShrink: 0, marginTop: '2px' }} />
                    <span>{win}</span>
                  </div>
                ))}
              </div>
            </Tile>
          )}

          <div style={{ textAlign: 'right' }}>
            <Button kind="ghost" size="sm" onClick={() => runAnalysis()}>
              <RefreshCw className="w-4 h-4" style={{ marginRight: '0.5rem' }} />
              Re-run Analysis
            </Button>
          </div>
        </>
      )}

      {!report && !analyzing && !error && (
        <Tile>
          <div className="empty-state">
            <Bot />
            <h3>AI SEO Analysis</h3>
            <p>Click "Run AI Analysis" to have ChatGPT check all your SEO data and give you a detailed report with prioritized recommendations.</p>
          </div>
        </Tile>
      )}
    </div>
  );
}
