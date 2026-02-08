import { useState, useContext } from "react";
import { Button, Tag, ProgressBar } from "@carbon/react";
import { Wand2, Loader2, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { RefreshContext } from "@/hooks/use-seo-context";

interface FixerReport {
  scoreBefore: number;
  scoreAfter: number;
  attemptsUsed: number;
  needsReview: boolean;
  noChangesNeeded: boolean;
  applied: boolean;
  dryRun?: boolean;
  message?: string;
  breakdownBefore: Record<string, number>;
  breakdownAfter: Record<string, number>;
  finalFields: Record<string, string>;
}

export default function AiFixButton({ productId, fields, size = "sm", label = "AI Fix", onApplied }: {
  productId: string;
  fields: string[];
  size?: "sm" | "default" | "icon";
  label?: string;
  onApplied?: () => void;
}) {
  const { toast } = useToast();
  const { triggerRefresh } = useContext(RefreshContext);
  const [generating, setGenerating] = useState(false);
  const [report, setReport] = useState<FixerReport | null>(null);
  const [attemptInfo, setAttemptInfo] = useState<{ attempt: number; score: number } | null>(null);

  const runFix = async (dryRun: boolean) => {
    setGenerating(true);
    setReport(null);
    setAttemptInfo(null);
    try {
      const res = await fetch(`/api/products/${productId}/ai-fix`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "text/event-stream" },
        body: JSON.stringify({ dryRun, fields }),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `Server error (${res.status})`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No response stream");

      const decoder = new TextDecoder();
      let buffer = "";
      let gotComplete = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.type === "error") {
              throw new Error(event.error);
            }
            if (event.type === "attempt") {
              setAttemptInfo({ attempt: event.attempt, score: event.score });
            }
            if (event.type === "complete" && event.report) {
              gotComplete = true;
              setReport(event.report);
              if (event.report.applied) {
                triggerRefresh();
                onApplied?.();
              }
            }
          } catch (parseError: any) {
            if (parseError.message && !parseError.message.includes("JSON")) {
              throw parseError;
            }
          }
        }
      }

      if (!gotComplete) {
        toast({ title: "AI Fix", description: "Fix completed but no result received. Please try again.", variant: "destructive" });
      }
    } catch (error: any) {
      toast({ title: "AI Fix Error", description: error.message || "Something went wrong", variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  };

  if (report) {
    return (
      <div style={{ marginTop: '0.5rem', border: '1px solid var(--cds-border-subtle)', borderRadius: '4px', padding: '0.75rem', background: 'var(--cds-layer-02)' }}>
        <div className="flex-between mb-2">
          <div className="text-secondary text-xs flex-gap">
            <Wand2 className="w-3 h-3" />
            AI Fix Result ({report.attemptsUsed} attempt{report.attemptsUsed !== 1 ? 's' : ''})
          </div>
          {report.applied && <Tag type="green" size="sm">Applied</Tag>}
          {report.noChangesNeeded && <Tag type="green" size="sm">Already 100</Tag>}
          {report.needsReview && <Tag type="red" size="sm">Needs Review</Tag>}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.5rem' }}>
          <div style={{ background: 'var(--cds-layer-01)', borderRadius: '4px', padding: '0.5rem' }}>
            <div className="text-xs text-secondary">Before</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{report.scoreBefore}</div>
          </div>
          <div style={{ background: 'var(--cds-layer-01)', borderRadius: '4px', padding: '0.5rem' }}>
            <div className="text-xs text-secondary">After</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: report.scoreAfter >= 100 ? '#0e6027' : '#8e6a00' }}>{report.scoreAfter}</div>
          </div>
        </div>

        {report.breakdownAfter && (
          <div style={{ marginBottom: '0.5rem' }}>
            <div className="text-xs font-medium mb-1">Score Breakdown</div>
            {Object.entries(report.breakdownAfter).map(([key, val]) => (
              <div key={key} className="flex-between text-xs" style={{ padding: '1px 0' }}>
                <span className="text-secondary">{formatBreakdownKey(key)}</span>
                <span style={{ color: val > 0 ? '#0e6027' : '#da1e28' }}>{val > 0 ? `+${val}` : val}</span>
              </div>
            ))}
          </div>
        )}

        {report.message && (
          <div className="text-xs" style={{ color: report.needsReview ? '#da1e28' : '#0e6027', marginBottom: '0.5rem' }}>
            {report.message}
          </div>
        )}

        <div className="flex-gap mt-2">
          <Button kind="secondary" size="sm" onClick={() => setReport(null)}>
            Dismiss
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
      <Button
        kind="tertiary"
        size="sm"
        onClick={() => runFix(false)}
        disabled={generating}
      >
        {generating ? <Loader2 className="w-3 h-3 mr-2 animate-spin" /> : <Wand2 className="w-3 h-3 mr-2" />}
        {generating
          ? attemptInfo
            ? `Attempt ${attemptInfo.attempt} (${attemptInfo.score})`
            : "Starting..."
          : label}
      </Button>
    </div>
  );
}

function formatBreakdownKey(key: string): string {
  const map: Record<string, string> = {
    hasDescription: "Has Description",
    wordCount: "Word Count (50+)",
    noStuffing: "No Stuffing",
    titleKeywords: "Title Keywords",
    titleDescOverlap: "Title/Desc Overlap",
  };
  return map[key] || key;
}
