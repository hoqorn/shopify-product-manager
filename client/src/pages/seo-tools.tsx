import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Tile,
  Button,
  Tag,
  TextInput,
  Dropdown,
  ProgressBar,
  Checkbox,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  Search as CarbonSearch,
  SkeletonText,
  InlineLoading,
} from "@carbon/react";
import { useToast } from "@/hooks/use-toast";
import {
  BarChart3, Search, FileText, Image, Clock, Link2, Download, AlertTriangle,
  CheckCircle, XCircle, Copy, ChevronDown, ChevronUp, TrendingUp, Shield,
  Type, Globe, RefreshCw, GitBranch, ArrowRight, Layers, Wand2,
  Loader2, Square, Filter, Info, AlertCircle, CheckSquare, Bot,
  Zap, Target, Star, ArrowUpRight,
} from "lucide-react";
import { useState, useMemo, useCallback, useRef, useEffect, createContext, useContext } from "react";
import { useLocation, useRoute } from "wouter";
import type { Shop, SeoIssue, SeoAudit } from "@shared/schema";

type TabId = "agent" | "audit" | "scores" | "keywords" | "content" | "structured" | "images" | "stale" | "links" | "interlink" | "export" | "cleanup";

const QuickTestContext = createContext<{ quickTest: boolean; setQuickTest: (v: boolean) => void }>({ quickTest: false, setQuickTest: () => {} });
const RefreshContext = createContext<{ refreshKey: number; triggerRefresh: () => void }>({ refreshKey: 0, triggerRefresh: () => {} });
const QUICK_TEST_LIMIT = 2;

function useQuickTestQuery(baseKey: string) {
  const { quickTest } = useContext(QuickTestContext);
  const { refreshKey } = useContext(RefreshContext);
  const queryKey = quickTest ? `${baseKey}?limit=${QUICK_TEST_LIMIT}&r=${refreshKey}` : `${baseKey}?r=${refreshKey}`;
  return { queryKey, quickTest };
}

const tabs: Array<{ id: TabId; label: string; icon: typeof BarChart3; description: string }> = [
  { id: "cleanup", label: "Full Cleanup", icon: Zap, description: "Comprehensive SEO cleanup" },
  { id: "agent", label: "AI Agent", icon: Bot, description: "AI-powered SEO analysis" },
  { id: "audit", label: "Audit & Fix", icon: Wand2, description: "AI-powered bulk fix" },
  { id: "scores", label: "SEO Scores", icon: BarChart3, description: "Product SEO grades" },
  { id: "keywords", label: "Keywords", icon: Type, description: "Keyword density" },
  { id: "content", label: "Content Check", icon: FileText, description: "Duplicate & thin content" },
  { id: "structured", label: "Schema", icon: Globe, description: "Structured data" },
  { id: "images", label: "Images", icon: Image, description: "Image optimization" },
  { id: "stale", label: "Freshness", icon: Clock, description: "Stale content" },
  { id: "links", label: "Links", icon: Link2, description: "Link health" },
  { id: "interlink", label: "Interlinking", icon: GitBranch, description: "Product connections" },
  { id: "export", label: "Export", icon: Download, description: "CSV reports" },
];

interface AppliedFix {
  product: string;
  fixes: {
    title: string;
    handle: string;
    imageAlt: string;
    imageFilename: string | null;
  };
}

interface LogEntry {
  message: string;
  type: "info" | "success" | "error" | "batch";
  timestamp: Date;
}

interface AgentReport {
  overallGrade: string;
  overallSummary: string;
  categories: Array<{
    name: string;
    grade: string;
    status: "good" | "warning" | "critical";
    finding: string;
    recommendations: string[];
  }>;
  topPriorities: Array<{
    priority: number;
    action: string;
    impact: "high" | "medium" | "low";
    effort: "easy" | "medium" | "hard";
    explanation: string;
  }>;
  quickWins: string[];
}

function CleanupTab() {
  const { toast } = useToast();
  const [isRunning, setIsRunning] = useState(false);
  const [accumulatedLogs, setAccumulatedLogs] = useState<Array<{ message: string; level: string; timestamp: number }>>([]);
  const logContainerRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const jobIdRef = useRef<string | null>(null);
  const retryCountRef = useRef(0);
  const healthCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { triggerRefresh } = useContext(RefreshContext);

  const MAX_RETRIES = 5;

  const [progress, setProgress] = useState<any>({
    status: "idle",
    phase: "",
    current: 0,
    total: 0,
    batch: 0,
    totalBatches: 0,
    analyzed: 0,
    fixesGenerated: 0,
    fixesApplied: 0,
    errors: 0,
    report: null,
  });

  const stopHealthCheck = useCallback(() => {
    if (healthCheckRef.current) {
      clearInterval(healthCheckRef.current);
      healthCheckRef.current = null;
    }
  }, []);

  const handleJobFinished = useCallback((status: string) => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    jobIdRef.current = null;
    retryCountRef.current = 0;
    stopHealthCheck();
    setIsRunning(false);
    triggerRefresh();

    if (status === "complete") {
      setProgress((prev: any) => ({ ...prev, status: "complete" }));
      toast({ title: "Cleanup Complete", description: "Full SEO cleanup has finished successfully." });
    } else if (status === "error") {
      setProgress((prev: any) => ({ ...prev, status: "error" }));
      toast({ title: "Cleanup Error", description: "An error occurred during cleanup.", variant: "destructive" });
    } else if (status === "stopped") {
      setProgress((prev: any) => ({ ...prev, status: "stopped" }));
      toast({ title: "Cleanup Stopped", description: "Cleanup was stopped by user." });
    }
  }, [toast, triggerRefresh, stopHealthCheck]);

  const restoreJobState = useCallback(async (jobId: string) => {
    try {
      const res = await fetch(`/api/jobs/${jobId}`);
      if (!res.ok) return;
      const job = await res.json();
      if (!job) return;

      if (job.status === "complete" || job.status === "error" || job.status === "stopped") {
        handleJobFinished(job.status);
        return;
      }

      const p = job.progress || {};
      setProgress((prev: any) => ({
        ...prev,
        status: job.status,
        phase: p.phase || prev.phase,
        current: p.current ?? prev.current,
        total: p.total ?? prev.total,
        batch: p.batch ?? prev.batch,
        totalBatches: p.totalBatches ?? prev.totalBatches,
        analyzed: p.analyzed ?? prev.analyzed,
        fixesGenerated: p.fixesGenerated ?? prev.fixesGenerated,
        fixesApplied: p.fixesApplied ?? prev.fixesApplied,
        errors: p.errors ?? prev.errors,
        report: job.result?.report || p.report || prev.report,
      }));
      if (job.logs && job.logs.length > 0) {
        setAccumulatedLogs(job.logs.map((l: any) => ({ message: l.message, level: l.type, timestamp: l.timestamp })));
      }
    } catch (err) {
      console.error("Error restoring job state:", err);
    }
  }, [handleJobFinished]);

  const startHealthCheck = useCallback((jobId: string) => {
    stopHealthCheck();
    healthCheckRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/jobs/${jobId}`);
        if (!res.ok) return;
        const job = await res.json();
        if (!job) return;
        if (job.status === "complete" || job.status === "error" || job.status === "stopped") {
          handleJobFinished(job.status);
        }
      } catch (err) {
        // ignore fetch errors in health check
      }
    }, 10000);
  }, [stopHealthCheck, handleJobFinished]);

  const connectToJob = useCallback((jobId: string) => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }
    jobIdRef.current = jobId;

    const es = new EventSource(`/api/jobs/${jobId}/stream`);
    eventSourceRef.current = es;

    startHealthCheck(jobId);

    es.onmessage = (event) => {
      try {
        retryCountRef.current = 0;
        const data = JSON.parse(event.data);

        if (data.type === "update") {
          const p = data.progress || {};
          setProgress((prev: any) => ({
            ...prev,
            status: data.status,
            phase: p.phase || prev.phase,
            current: p.current ?? prev.current,
            total: p.total ?? prev.total,
            batch: p.batch ?? prev.batch,
            totalBatches: p.totalBatches ?? prev.totalBatches,
            analyzed: p.analyzed ?? prev.analyzed,
            fixesGenerated: p.fixesGenerated ?? prev.fixesGenerated,
            fixesApplied: p.fixesApplied ?? prev.fixesApplied,
            errors: p.errors ?? prev.errors,
            report: data.result?.report || p.report || prev.report,
          }));

          if (data.logs && data.logs.length > 0) {
            setAccumulatedLogs(prev => [...prev, ...data.logs.map((l: any) => ({ message: l.message, level: l.type, timestamp: l.timestamp }))]);
          }
        }

        if (data.type === "done") {
          handleJobFinished(data.status);
        }
      } catch (err) {
        console.error("SSE parse error:", err);
      }
    };

    es.onerror = () => {
      es.close();
      eventSourceRef.current = null;

      const currentRetry = retryCountRef.current;
      if (currentRetry < MAX_RETRIES) {
        retryCountRef.current = currentRetry + 1;
        const delay = Math.pow(2, currentRetry + 1) * 1000;
        setTimeout(async () => {
          await restoreJobState(jobId);
          if (jobIdRef.current === jobId) {
            connectToJob(jobId);
          }
        }, delay);
      } else {
        stopHealthCheck();
        setIsRunning(false);
        setProgress((prev: any) => ({ ...prev, status: "error" }));
        toast({ title: "Connection Lost", description: "Lost connection to cleanup process. You can restart when ready.", variant: "destructive" });
      }
    };
  }, [toast, handleJobFinished, startHealthCheck, stopHealthCheck, restoreJobState]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/jobs/active?type=cleanup");
        if (cancelled) return;
        const job = await res.json();
        if (job && job.id) {
          setIsRunning(true);
          const p = job.progress || {};
          setProgress((prev: any) => ({
            ...prev,
            status: job.status,
            phase: p.phase || "",
            current: p.current || 0,
            total: p.total || 0,
            batch: p.batch || 0,
            totalBatches: p.totalBatches || 0,
            analyzed: p.analyzed || 0,
            fixesGenerated: p.fixesGenerated || 0,
            fixesApplied: p.fixesApplied || 0,
            errors: p.errors || 0,
            report: p.report || job.result?.report || null,
          }));
          if (job.logs && job.logs.length > 0) {
            setAccumulatedLogs(job.logs.map((l: any) => ({ message: l.message, level: l.type, timestamp: l.timestamp })));
          }
          connectToJob(job.id);
        }
      } catch (err) {
        console.error("Error checking active cleanup job:", err);
      }
    })();
    return () => { cancelled = true; };
  }, [connectToJob]);

  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      stopHealthCheck();
    };
  }, [stopHealthCheck]);

  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [accumulatedLogs]);

  const handleStart = async () => {
    try {
      setAccumulatedLogs([]);
      setProgress({
        status: "analyzing",
        phase: "Starting...",
        current: 0,
        total: 0,
        batch: 0,
        totalBatches: 0,
        analyzed: 0,
        fixesGenerated: 0,
        fixesApplied: 0,
        errors: 0,
        report: null,
      });
      const res = await fetch("/api/seo/cleanup/start", { method: "POST", headers: { "Content-Type": "application/json" } });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409 && data.jobId) {
          setIsRunning(true);
          connectToJob(data.jobId);
          return;
        }
        throw new Error(data.error || "Failed to start cleanup");
      }
      setIsRunning(true);
      connectToJob(data.jobId);
    } catch (err) {
      toast({ title: "Failed to Start", description: err instanceof Error ? err.message : "Could not start cleanup", variant: "destructive" });
    }
  };

  const handleStop = async () => {
    try {
      if (jobIdRef.current) {
        await fetch(`/api/jobs/${jobIdRef.current}/stop`, { method: "POST" });
      }
    } catch (err) {
      toast({ title: "Failed to Stop", description: err instanceof Error ? err.message : "Could not stop cleanup", variant: "destructive" });
    }
  };

  const getLogColor = (level: string) => {
    switch (level) {
      case "success": return "#42be65";
      case "error": return "#da1e28";
      case "batch": return "#4589ff";
      case "warning": return "#f1c21b";
      default: return "#c6c6c6";
    }
  };

  const getStatusTag = (status: string) => {
    switch (status) {
      case "analyzing": return <Tag type="blue" size="sm">Analyzing</Tag>;
      case "generating": return <Tag type="teal" size="sm">Generating</Tag>;
      case "applying": return <Tag type="purple" size="sm">Applying</Tag>;
      case "complete": return <Tag type="green" size="sm">Complete</Tag>;
      case "error": return <Tag type="red" size="sm">Error</Tag>;
      case "stopped": return <Tag type="gray" size="sm">Stopped</Tag>;
      default: return null;
    }
  };

  const isActive = progress.status === "analyzing" || progress.status === "generating" || progress.status === "applying";
  const pct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div className="space-y-4">
      <Tile>
        <div style={{ marginBottom: "1rem" }}>
          <h4 className="section-title flex-gap" style={{ marginBottom: "0.5rem" }}>
            <Zap className="w-5 h-5" />
            Full SEO Cleanup
          </h4>
          <p className="text-secondary text-sm" style={{ marginBottom: "0.75rem" }}>
            Comprehensive AI-powered cleanup of all SEO issues across every product. This will analyze all products, generate fixes with AI, and push changes directly to your Shopify store.
          </p>
          <div className="flex-gap" style={{ alignItems: "center" }}>
            <AlertTriangle className="w-4 h-4" style={{ color: "#f1c21b", flexShrink: 0 }} />
            <Tag type="warm-gray" size="sm">This will modify your Shopify products. Make sure you have a backup before proceeding.</Tag>
          </div>
        </div>
        <div className="flex-gap">
          <Button
            kind="primary"
            size="md"
            onClick={handleStart}
            disabled={isRunning || isActive}
            renderIcon={() => <Zap className="w-4 h-4" />}
          >
            Start Full Cleanup
          </Button>
          {isRunning && (
            <Button
              kind="danger--ghost"
              size="md"
              onClick={handleStop}
              renderIcon={() => <Square className="w-4 h-4" />}
            >
              Stop
            </Button>
          )}
        </div>
      </Tile>

      {progress.status !== "idle" && (
        <Tile>
          <div style={{ marginBottom: "1rem" }}>
            <div className="flex-between" style={{ marginBottom: "0.5rem" }}>
              <span className="font-medium text-sm">{progress.phase}</span>
              {getStatusTag(progress.status)}
            </div>
            <ProgressBar
              label={`${progress.current} / ${progress.total}`}
              value={pct}
            />
          </div>
          <div className="flex-gap" style={{ flexWrap: "wrap" }}>
            <Tag type="blue" size="sm">Analyzed: {progress.analyzed}</Tag>
            <Tag type="teal" size="sm">Fixes Generated: {progress.fixesGenerated}</Tag>
            <Tag type="purple" size="sm">Fixes Applied: {progress.fixesApplied}</Tag>
            <Tag type="red" size="sm">Errors: {progress.errors}</Tag>
          </div>
        </Tile>
      )}

      {accumulatedLogs.length > 0 && (
        <div
          ref={logContainerRef}
          style={{
            backgroundColor: "#1a1a2e",
            color: "#e0e0e0",
            fontFamily: "monospace",
            padding: "16px",
            borderRadius: "8px",
            maxHeight: "400px",
            overflowY: "auto" as const,
            fontSize: "0.8125rem",
            lineHeight: "1.6",
          }}
        >
          {accumulatedLogs.map((log, idx) => (
            <div key={idx} style={{ color: getLogColor(log.level) }}>
              {log.message}
            </div>
          ))}
        </div>
      )}

      {progress.report && (
        <div className="space-y-4">
          <Tile>
            <h4 className="section-title" style={{ marginBottom: "1rem" }}>Summary</h4>
            <div className="stats-grid">
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: "2rem", fontWeight: 700 }}>{progress.report.totalProducts}</div>
                <div className="text-secondary text-sm">Total Products</div>
              </div>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: "2rem", fontWeight: 700, color: "#42be65" }}>{progress.report.productsFixed}</div>
                <div className="text-secondary text-sm">Products Fixed</div>
              </div>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: "2rem", fontWeight: 700, color: "#8e6a00" }}>{progress.report.productsSkipped}</div>
                <div className="text-secondary text-sm">Skipped</div>
              </div>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: "2rem", fontWeight: 700, color: "#da1e28" }}>{progress.report.errors}</div>
                <div className="text-secondary text-sm">Errors</div>
              </div>
            </div>
          </Tile>

          <Tile>
            <h4 className="section-title" style={{ marginBottom: "1rem" }}>Changes Breakdown</h4>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "0.75rem" }}>
              {[
                { label: "Titles Shortened", value: progress.report.changes.titlesShortened },
                { label: "Keywords Added", value: progress.report.changes.keywordsAdded },
                { label: "Stuffing Removed", value: progress.report.changes.stuffingRemoved },
                { label: "Handles Fixed", value: progress.report.changes.handlesFixed },
                { label: "Descriptions Rewritten", value: progress.report.changes.descriptionsRewritten },
                { label: "Meta Descriptions Added", value: progress.report.changes.metaDescriptionsAdded },
                { label: "Product Types Set", value: progress.report.changes.productTypesSet },
                { label: "Alt Text Added", value: progress.report.changes.altTextAdded },
                { label: "Image Filenames Fixed", value: progress.report.changes.imageFilenamesFixed },
                { label: "Content Refreshed", value: progress.report.changes.contentRefreshed },
                { label: "Internal Links Added", value: progress.report.changes.internalLinksAdded },
              ].map((item, idx) => (
                <Tile key={idx}>
                  <div style={{ textAlign: "center", padding: "0.25rem 0" }}>
                    <div style={{ fontSize: "1.5rem", fontWeight: 700 }}>{item.value}</div>
                    <div className="text-secondary" style={{ fontSize: "0.75rem" }}>{item.label}</div>
                  </div>
                </Tile>
              ))}
            </div>
          </Tile>

          {progress.report.sampleChanges && progress.report.sampleChanges.length > 0 && (
            <Tile>
              <h4 className="section-title" style={{ marginBottom: "1rem" }}>Sample Changes</h4>
              <div className="space-y-4">
                {progress.report.sampleChanges.map((change: any, idx: number) => (
                  <div key={idx} style={{ padding: "0.75rem", border: "1px solid var(--cds-border-subtle)", borderRadius: "4px" }}>
                    <div className="flex-between" style={{ marginBottom: "0.5rem" }}>
                      <span className="font-medium text-sm">{change.title}</span>
                      <Tag type="cyan" size="sm">{change.field}</Tag>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                      <div>
                        <div className="text-secondary" style={{ fontSize: "0.75rem", marginBottom: "0.25rem" }}>Before</div>
                        <div style={{ fontSize: "0.8125rem", padding: "0.5rem", background: "var(--cds-layer-02)", borderRadius: "4px", wordBreak: "break-word" }}>
                          {change.before || "(empty)"}
                        </div>
                      </div>
                      <div>
                        <div className="text-secondary" style={{ fontSize: "0.75rem", marginBottom: "0.25rem" }}>After</div>
                        <div style={{ fontSize: "0.8125rem", padding: "0.5rem", background: "var(--cds-layer-02)", borderRadius: "4px", wordBreak: "break-word" }}>
                          {change.after || "(empty)"}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Tile>
          )}

          {progress.report.manualAttentionNeeded && progress.report.manualAttentionNeeded.length > 0 && (
            <Tile>
              <h4 className="section-title flex-gap" style={{ marginBottom: "1rem" }}>
                <AlertTriangle className="w-5 h-5" style={{ color: "#f1c21b" }} />
                Manual Attention Needed
              </h4>
              <div className="space-y-4">
                {progress.report.manualAttentionNeeded.map((item: any, idx: number) => (
                  <div key={idx} style={{ padding: "0.5rem 0.75rem", border: "1px solid var(--cds-border-subtle)", borderRadius: "4px", borderLeft: "4px solid #f1c21b" }}>
                    <div className="font-medium text-sm">{item.title}</div>
                    <div className="text-secondary text-sm">{item.reason}</div>
                  </div>
                ))}
              </div>
            </Tile>
          )}
        </div>
      )}

      {progress.status === "idle" && accumulatedLogs.length === 0 && (
        <Tile>
          <div className="empty-state">
            <Zap />
            <h3>Full SEO Cleanup</h3>
            <p>Click "Start Full Cleanup" to analyze all products, generate AI fixes, and push them to your Shopify store.</p>
          </div>
        </Tile>
      )}
    </div>
  );
}

function AiAgentTab() {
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

  const getGradeColor = (grade: string) => {
    switch (grade) {
      case "A": return "#0e6027";
      case "B": return "#0043ce";
      case "C": return "#8e6a00";
      case "D": return "#ba4e00";
      case "F": return "#da1e28";
      default: return "#525252";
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

function AuditTab() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [selectedIssueIds, setSelectedIssueIds] = useState<Set<string>>(new Set());

  const { refreshKey } = useContext(RefreshContext);

  const { data: issues, isLoading: issuesLoading } = useQuery<SeoIssue[]>({
    queryKey: [`/api/seo/issues?r=${refreshKey}`],
  });

  const { data: audit } = useQuery<SeoAudit | null>({
    queryKey: [`/api/seo/audit?r=${refreshKey}`],
  });

  const { triggerRefresh: auditTriggerRefresh } = useContext(RefreshContext);

  const runAuditMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/seo/audit"),
    onSuccess: () => {
      auditTriggerRefresh();
      toast({
        title: "Audit Complete",
        description: "SEO audit has been completed successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Audit Failed",
        description: "Failed to run SEO audit. Please try again.",
        variant: "destructive",
      });
    },
  });

  const resolveIssueMutation = useMutation({
    mutationFn: (issueId: string) =>
      apiRequest("POST", `/api/seo/issues/${issueId}/resolve`),
    onSuccess: () => {
      auditTriggerRefresh();
      toast({
        title: "Issue Resolved",
        description: "The issue has been marked as resolved.",
      });
    },
  });

  const unresolvedIssues = issues?.filter((issue) => !issue.isResolved) || [];

  const allProductIds = useMemo(() => {
    const ids = new Set<string>();
    for (const issue of unresolvedIssues) {
      if (issue.productId) ids.add(issue.productId);
    }
    return Array.from(ids);
  }, [unresolvedIssues]);

  const selectedProductIds = useMemo(() => {
    if (selectedIssueIds.size === 0) return [];
    const productIds = new Set<string>();
    for (const issue of unresolvedIssues) {
      if (selectedIssueIds.has(issue.id) && issue.productId) {
        productIds.add(issue.productId);
      }
    }
    return Array.from(productIds);
  }, [selectedIssueIds, unresolvedIssues]);

  const liveStats = {
    totalProducts: audit?.totalProducts || 0,
    criticalCount: unresolvedIssues.filter((i) => i.severity === "critical").length,
    warningCount: unresolvedIssues.filter((i) => i.severity === "warning").length,
    infoCount: unresolvedIssues.filter((i) => i.severity === "info").length,
  };

  const issueTypes = unresolvedIssues.length > 0
    ? Array.from(new Set(unresolvedIssues.map((i) => i.issueType)))
    : [];

  const filteredIssues = unresolvedIssues.filter((issue) => {
    const matchesSearch =
      issue.resourceTitle?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      issue.message.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSeverity =
      severityFilter === "all" || issue.severity === severityFilter;
    const matchesType = typeFilter === "all" || issue.issueType === typeFilter;
    return matchesSearch && matchesSeverity && matchesType;
  });

  const toggleIssueSelection = (issueId: string) => {
    setSelectedIssueIds(prev => {
      const next = new Set(prev);
      if (next.has(issueId)) {
        next.delete(issueId);
      } else {
        next.add(issueId);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (!filteredIssues) return;
    if (selectedIssueIds.size === filteredIssues.length) {
      setSelectedIssueIds(new Set());
    } else {
      setSelectedIssueIds(new Set(filteredIssues.map(i => i.id)));
    }
  };

  const handleResolveSelected = async () => {
    if (selectedIssueIds.size === 0) return;
    const idsToResolve = Array.from(selectedIssueIds);
    for (const issueId of idsToResolve) {
      await resolveIssueMutation.mutateAsync(issueId);
    }
    setSelectedIssueIds(new Set());
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case "critical":
        return <AlertTriangle className="w-4 h-4" style={{ color: '#da1e28' }} />;
      case "warning":
        return <AlertCircle className="w-4 h-4" style={{ color: '#8e6a00' }} />;
      case "info":
        return <Info className="w-4 h-4" style={{ color: '#0043ce' }} />;
      default:
        return null;
    }
  };

  const getSeverityTag = (severity: string) => {
    switch (severity) {
      case "critical":
        return <Tag type="red" size="sm">Critical</Tag>;
      case "warning":
        return <Tag type="purple" size="sm">Warning</Tag>;
      case "info":
        return <Tag type="blue" size="sm">Info</Tag>;
      default:
        return <Tag type="cyan" size="sm">{severity}</Tag>;
    }
  };

  const formatIssueType = (type: string) => {
    return type
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const severityItems = [
    { id: "all", text: "All Severities" },
    { id: "critical", text: "Critical" },
    { id: "warning", text: "Warning" },
    { id: "info", text: "Info" },
  ];

  const typeItems = [
    { id: "all", text: "All Types" },
    ...issueTypes.map(type => ({ id: type, text: formatIssueType(type) })),
  ];

  return (
    <div className="space-y-4">
      <div className="flex-between" style={{ justifyContent: 'flex-end' }}>
        <div className="flex-gap" style={{ alignItems: 'flex-start' }}>
          <BulkFixButton productIds={allProductIds} label="AI Bulk Fix All" />
          <Button
            kind="primary"
            size="sm"
            onClick={() => runAuditMutation.mutate()}
            disabled={runAuditMutation.isPending}
            data-testid="button-run-audit"
            renderIcon={() => <RefreshCw className={`w-4 h-4 ${runAuditMutation.isPending ? "animate-spin" : ""}`} />}
          >
            {runAuditMutation.isPending ? "Running Audit..." : "Run Audit"}
          </Button>
        </div>
      </div>

      {audit && (
        <div className="stats-grid">
          <Tile>
            <div className="stat-tile">
              <div>
                <div className="stat-label">Products Analyzed</div>
                <div className="stat-value">{liveStats.totalProducts}</div>
              </div>
            </div>
          </Tile>
          <Tile>
            <div className="stat-tile">
              <div>
                <div className="stat-label">Critical Issues</div>
                <div className="stat-value" style={{ color: '#da1e28' }}>
                  {liveStats.criticalCount}
                </div>
              </div>
            </div>
          </Tile>
          <Tile>
            <div className="stat-tile">
              <div>
                <div className="stat-label">Warnings</div>
                <div className="stat-value" style={{ color: '#8e6a00' }}>
                  {liveStats.warningCount}
                </div>
              </div>
            </div>
          </Tile>
          <Tile>
            <div className="stat-tile">
              <div>
                <div className="stat-label">Info</div>
                <div className="stat-value" style={{ color: '#0043ce' }}>
                  {liveStats.infoCount}
                </div>
              </div>
            </div>
          </Tile>
        </div>
      )}

      <Tile>
        <h4 className="section-title flex-gap mb-3">
          <Filter className="w-5 h-5" />
          Filter Issues
        </h4>
        <div className="flex-gap" style={{ flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ flex: 1, minWidth: '200px' }}>
            <CarbonSearch
              labelText=""
              placeholder="Search issues..."
              value={searchTerm}
              onChange={(e: any) => setSearchTerm(e.target.value)}
              data-testid="input-search-issues"
              size="md"
            />
          </div>
          <div style={{ width: '180px' }}>
            <Dropdown
              id="severity-filter"
              label="Severity"
              titleText=""
              items={severityItems}
              itemToString={(item: any) => item?.text || ''}
              selectedItem={severityItems.find(i => i.id === severityFilter) || severityItems[0]}
              onChange={({ selectedItem }: any) => setSeverityFilter(selectedItem?.id || "all")}
              data-testid="select-severity"
              size="md"
            />
          </div>
          <div style={{ width: '200px' }}>
            <Dropdown
              id="type-filter"
              label="Issue Type"
              titleText=""
              items={typeItems}
              itemToString={(item: any) => item?.text || ''}
              selectedItem={typeItems.find(i => i.id === typeFilter) || typeItems[0]}
              onChange={({ selectedItem }: any) => setTypeFilter(selectedItem?.id || "all")}
              data-testid="select-type"
              size="md"
            />
          </div>
        </div>
      </Tile>

      <Tile>
        <div className="flex-between mb-3">
          <div>
            <h4 className="section-title">
              Issues Found ({filteredIssues?.length || 0})
            </h4>
            <p className="text-secondary text-sm">
              {selectedIssueIds.size > 0
                ? `${selectedIssueIds.size} issue${selectedIssueIds.size !== 1 ? 's' : ''} selected (${selectedProductIds.length} product${selectedProductIds.length !== 1 ? 's' : ''})`
                : "Select issues to fix or resolve them in bulk"}
            </p>
          </div>
          {selectedIssueIds.size > 0 && (
            <div className="flex-gap" style={{ alignItems: 'flex-start' }}>
              <Button
                kind="secondary"
                size="sm"
                onClick={handleResolveSelected}
                disabled={resolveIssueMutation.isPending}
                data-testid="button-resolve-selected"
                renderIcon={() => <CheckCircle className="w-4 h-4" />}
              >
                Resolve Selected
              </Button>
              <BulkFixButton productIds={selectedProductIds} label={`Fix Selected (${selectedProductIds.length})`} />
            </div>
          )}
        </div>

        {issuesLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <SkeletonText key={i} paragraph lineCount={3} />
            ))}
          </div>
        ) : filteredIssues && filteredIssues.length > 0 ? (
          <div className="space-y-4">
            <div className="flex-gap" style={{ paddingBottom: '0.5rem', borderBottom: '1px solid var(--cds-border-subtle)' }}>
              <Checkbox
                id="select-all-issues"
                labelText={`Select All (${filteredIssues.length})`}
                checked={filteredIssues.length > 0 && selectedIssueIds.size === filteredIssues.length}
                onChange={() => toggleSelectAll()}
                data-testid="checkbox-select-all"
              />
            </div>
            {filteredIssues.map((issue) => (
              <div
                key={issue.id}
                style={{
                  padding: '1rem',
                  border: `1px solid ${selectedIssueIds.has(issue.id) ? '#0043ce' : 'var(--cds-border-subtle)'}`,
                  borderRadius: '4px',
                  background: selectedIssueIds.has(issue.id) ? 'var(--cds-layer-selected)' : undefined,
                }}
                data-testid={`issue-${issue.id}`}
              >
                <div className="flex-between" style={{ alignItems: 'flex-start' }}>
                  <div className="flex-gap" style={{ alignItems: 'flex-start', flex: 1, minWidth: 0 }}>
                    <Checkbox
                      id={`issue-checkbox-${issue.id}`}
                      labelText=""
                      checked={selectedIssueIds.has(issue.id)}
                      onChange={() => toggleIssueSelection(issue.id)}
                      data-testid={`checkbox-issue-${issue.id}`}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="flex-gap" style={{ flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                        {getSeverityIcon(issue.severity)}
                        <span className="font-medium truncate">
                          {issue.resourceTitle || "Unknown Product"}
                        </span>
                        {getSeverityTag(issue.severity)}
                        <Tag type="cyan" size="sm">
                          {formatIssueType(issue.issueType)}
                        </Tag>
                      </div>
                      <p className="text-secondary text-sm mb-2">
                        {issue.message}
                      </p>
                      {issue.currentValue && (
                        <div style={{ fontSize: '0.75rem', background: 'var(--cds-layer-02)', padding: '0.5rem', borderRadius: '4px', marginBottom: '0.5rem', overflow: 'hidden' }}>
                          <span className="font-medium">Current: </span>
                          <span style={{ wordBreak: 'break-all' }}>{issue.currentValue}</span>
                        </div>
                      )}
                      {issue.recommendation && (
                        <div style={{ fontSize: '0.75rem', color: '#0043ce' }}>
                          <span className="font-medium">Recommendation: </span>
                          {issue.recommendation}
                        </div>
                      )}
                    </div>
                  </div>
                  <Button
                    kind="ghost"
                    size="sm"
                    onClick={() => resolveIssueMutation.mutate(issue.id)}
                    disabled={resolveIssueMutation.isPending}
                    data-testid={`button-resolve-${issue.id}`}
                    renderIcon={() => <CheckCircle className="w-4 h-4" />}
                  >
                    Resolve
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <CheckCircle />
            <h3>
              {issues?.length === 0
                ? "No Issues Found"
                : "No Matching Issues"}
            </h3>
            <p>
              {issues?.length === 0
                ? "Run an audit to check your products for SEO issues."
                : "Try adjusting your filters to see more issues."}
            </p>
          </div>
        )}
      </Tile>
    </div>
  );
}

function BulkFixButton({ productIds, label = "AI Bulk Fix All", description }: {
  productIds: string[];
  label?: string;
  description?: string;
}) {
  const { toast } = useToast();
  const [bulkFixing, setBulkFixing] = useState(false);
  const [bulkFixProgress, setBulkFixProgress] = useState({ current: 0, total: 0, status: "", batch: 0, totalBatches: 0 });
  const [progressLog, setProgressLog] = useState<LogEntry[]>([]);
  const [appliedFixes, setAppliedFixes] = useState<AppliedFix[]>([]);
  const [showProgress, setShowProgress] = useState(false);
  const eventSourceRef = useRef<EventSource | null>(null);
  const jobIdRef = useRef<string | null>(null);
  const logContainerRef = useRef<HTMLDivElement>(null);
  const retryCountRef = useRef(0);
  const healthCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const MAX_RETRIES = 5;

  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [progressLog]);

  const { triggerRefresh } = useContext(RefreshContext);

  const invalidateAll = useCallback(() => {
    triggerRefresh();
  }, [triggerRefresh]);

  const stopHealthCheck = useCallback(() => {
    if (healthCheckRef.current) {
      clearInterval(healthCheckRef.current);
      healthCheckRef.current = null;
    }
  }, []);

  const handleJobFinished = useCallback((status: string) => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    jobIdRef.current = null;
    retryCountRef.current = 0;
    stopHealthCheck();
    setBulkFixing(false);
    invalidateAll();

    if (status === "complete") {
      toast({ title: "Bulk Fix Complete", description: "AI fixes have been applied successfully!" });
    } else if (status === "stopped") {
      toast({ title: "Bulk Fix Stopped", description: "Bulk fix was stopped." });
    } else if (status === "error") {
      toast({ title: "Bulk Fix Error", description: "An error occurred during bulk fix.", variant: "destructive" });
    }
  }, [toast, invalidateAll, stopHealthCheck]);

  const restoreJobState = useCallback(async (jobId: string) => {
    try {
      const res = await fetch(`/api/jobs/${jobId}`);
      if (!res.ok) return;
      const job = await res.json();
      if (!job) return;

      if (job.status === "complete" || job.status === "error" || job.status === "stopped") {
        handleJobFinished(job.status);
        return;
      }

      const p = job.progress || {};
      setBulkFixProgress({
        current: p.current || 0,
        total: p.total || 0,
        status: job.status === "running" ? "Processing..." : job.status,
        batch: p.batch || 0,
        totalBatches: p.totalBatches || 0,
      });
      if (job.logs && job.logs.length > 0) {
        setProgressLog(job.logs.map((log: any) => ({ message: log.message, type: log.type, timestamp: new Date(log.timestamp) })));
      }
      if (p.appliedFixes) {
        setAppliedFixes(p.appliedFixes);
      }
      if (job.result?.appliedFixes) {
        setAppliedFixes(job.result.appliedFixes);
      }
    } catch (err) {
      console.error("Error restoring bulk fix job state:", err);
    }
  }, [handleJobFinished]);

  const startHealthCheck = useCallback((jobId: string) => {
    stopHealthCheck();
    healthCheckRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/jobs/${jobId}`);
        if (!res.ok) return;
        const job = await res.json();
        if (!job) return;
        if (job.status === "complete" || job.status === "error" || job.status === "stopped") {
          handleJobFinished(job.status);
        }
      } catch (err) {
        // ignore fetch errors in health check
      }
    }, 10000);
  }, [stopHealthCheck, handleJobFinished]);

  const connectToJob = useCallback((jobId: string) => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }
    jobIdRef.current = jobId;

    const es = new EventSource(`/api/jobs/${jobId}/stream`);
    eventSourceRef.current = es;

    startHealthCheck(jobId);

    es.onmessage = (event) => {
      try {
        retryCountRef.current = 0;
        const data = JSON.parse(event.data);

        if (data.type === "error") {
          handleJobFinished("error");
          toast({ title: "Bulk Fix Error", description: data.error || "An error occurred.", variant: "destructive" });
          return;
        }

        if (data.type === "update") {
          const p = data.progress || {};
          setBulkFixProgress({
            current: p.current || 0,
            total: p.total || 0,
            status: data.status === "running" ? "Processing..." : data.status,
            batch: p.batch || 0,
            totalBatches: p.totalBatches || 0,
          });

          if (data.logs && data.logs.length > 0) {
            setProgressLog((prev) => [
              ...prev,
              ...data.logs.map((log: any) => ({ message: log.message, type: log.type, timestamp: new Date(log.timestamp) })),
            ]);
          }

          if (p.appliedFixes && p.appliedFixes.length > 0) {
            setAppliedFixes(p.appliedFixes);
          }
          if (data.result?.appliedFixes) {
            setAppliedFixes(data.result.appliedFixes);
          }
        }

        if (data.type === "done") {
          handleJobFinished(data.status);
        }
      } catch (err) {
        console.error("SSE parse error:", err);
      }
    };

    es.onerror = () => {
      es.close();
      eventSourceRef.current = null;

      const currentRetry = retryCountRef.current;
      if (currentRetry < MAX_RETRIES) {
        retryCountRef.current = currentRetry + 1;
        const delay = Math.pow(2, currentRetry + 1) * 1000;
        setTimeout(async () => {
          await restoreJobState(jobId);
          if (jobIdRef.current === jobId) {
            connectToJob(jobId);
          }
        }, delay);
      } else {
        stopHealthCheck();
        setBulkFixing(false);
        toast({ title: "Connection Lost", description: "Lost connection to bulk fix process. You can restart when ready.", variant: "destructive" });
      }
    };
  }, [toast, handleJobFinished, startHealthCheck, stopHealthCheck, restoreJobState]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/jobs/active?type=bulk_fix");
        if (cancelled) return;
        const job = await res.json();
        if (job && job.id) {
          setBulkFixing(true);
          setShowProgress(true);
          const p = job.progress || {};
          setBulkFixProgress({
            current: p.current || 0,
            total: p.total || 0,
            status: "Processing...",
            batch: p.batch || 0,
            totalBatches: p.totalBatches || 0,
          });
          if (job.logs && job.logs.length > 0) {
            setProgressLog(job.logs.map((log: any) => ({ message: log.message, type: log.type, timestamp: new Date(log.timestamp) })));
          }
          if (p.appliedFixes) {
            setAppliedFixes(p.appliedFixes);
          }
          connectToJob(job.id);
        }
      } catch (err) {
        console.error("Error checking active job:", err);
      }
    })();
    return () => { cancelled = true; };
  }, [connectToJob]);

  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      stopHealthCheck();
    };
  }, [stopHealthCheck]);

  const runBulkFix = useCallback(async () => {
    setBulkFixing(true);
    setBulkFixProgress({ current: 0, total: 0, status: "Starting...", batch: 0, totalBatches: 0 });
    setAppliedFixes([]);
    setProgressLog([]);
    setShowProgress(true);

    try {
      const response = await fetch("/api/seo/bulk-fix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIds }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 409 && data.jobId) {
          setProgressLog((prev) => [...prev, { message: "Bulk fix is already running. Connecting to progress...", type: "info", timestamp: new Date() }]);
          connectToJob(data.jobId);
          return;
        }
        throw new Error(data.error || "Failed to start bulk fix");
      }

      setProgressLog((prev) => [...prev, { message: "Connected! Waiting for first product...", type: "info", timestamp: new Date() }]);
      connectToJob(data.jobId);
    } catch (error) {
      setProgressLog((prev) => [...prev, { message: "Failed to start AI bulk fix", type: "error", timestamp: new Date() }]);
      toast({ title: "Bulk Fix Failed", description: error instanceof Error ? error.message : "Failed to start. Please try again.", variant: "destructive" });
      setBulkFixing(false);
      setShowProgress(false);
    }
  }, [toast, connectToJob, productIds]);

  const stopBulkFix = useCallback(async () => {
    try {
      if (jobIdRef.current) {
        await fetch(`/api/jobs/${jobIdRef.current}/stop`, { method: "POST" });
        setProgressLog((prev) => [...prev, { message: "Stopping bulk fix...", type: "info", timestamp: new Date() }]);
      }
    } catch (error) {
      console.error("Error stopping bulk fix:", error);
    }
  }, []);

  return (
    <div>
      <div className="flex-gap">
        <Button
          kind="secondary"
          size="sm"
          onClick={runBulkFix}
          disabled={bulkFixing || productIds.length === 0}
          renderIcon={() => bulkFixing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
        >
          {bulkFixing ? `Fixing ${bulkFixProgress.current}/${bulkFixProgress.total}...` : label}
        </Button>
        {bulkFixing && (
          <Button
            kind="danger"
            size="sm"
            onClick={stopBulkFix}
            renderIcon={() => <Square className="w-4 h-4" />}
          >
            Stop
          </Button>
        )}
      </div>
      {showProgress && (
        <div style={{ marginTop: '0.5rem', border: '1px solid var(--cds-border-subtle)', borderRadius: '4px', padding: '0.75rem', background: 'var(--cds-layer-02)' }}>
          <div style={{ marginBottom: '0.5rem' }}>
            <div className="text-sm font-medium flex-gap">
              <Wand2 className="w-4 h-4" />
              {bulkFixing
                ? `Processing batch ${bulkFixProgress.batch}/${bulkFixProgress.totalBatches} • ${bulkFixProgress.current}/${bulkFixProgress.total} products`
                : `${appliedFixes.length} products fixed`}
            </div>
          </div>
          <ProgressBar
            value={bulkFixProgress.total > 0 ? (bulkFixProgress.current / bulkFixProgress.total) * 100 : 0}
            label={`${bulkFixProgress.current} / ${bulkFixProgress.total} products`}
            helperText={bulkFixProgress.totalBatches > 0 ? `Batch ${bulkFixProgress.batch} of ${bulkFixProgress.totalBatches}` : undefined}
          />
          <div
            ref={logContainerRef}
            className="progress-log"
            style={{ marginTop: '0.5rem', maxHeight: '150px', overflowY: 'auto' }}
          >
            {progressLog.length === 0 ? (
              <p className="text-secondary text-center text-xs" style={{ padding: '1rem 0' }}>
                {bulkFixing ? "Starting..." : "No log entries"}
              </p>
            ) : (
              progressLog.map((entry, index) => (
                <div key={index} className={`progress-log-entry ${entry.type}`}>
                  <span style={{ opacity: 0.5, marginRight: '0.5rem' }}>{entry.timestamp.toLocaleTimeString()}</span>
                  {entry.message}
                </div>
              ))
            )}
          </div>
          {appliedFixes.length > 0 && !bulkFixing && (
            <div style={{ marginTop: '0.5rem' }}>
              <div className="text-xs font-medium flex-gap" style={{ marginBottom: '0.25rem' }}>
                <CheckCircle className="w-3 h-3" style={{ color: '#0e6027' }} />
                Fixed {appliedFixes.length} products
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AiFixButton({ productId, fields, size = "sm", label = "AI Fix", onApplied }: {
  productId: string;
  fields: string[];
  size?: "sm" | "default" | "icon";
  label?: string;
  onApplied?: () => void;
}) {
  const { toast } = useToast();
  const { triggerRefresh: fixTriggerRefresh } = useContext(RefreshContext);
  const [generating, setGenerating] = useState(false);
  const [fixes, setFixes] = useState<Record<string, { before: string; after: string }> | null>(null);
  const [applying, setApplying] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });

  const generate = async () => {
    setGenerating(true);
    setFixes(null);
    setProgress({ current: 0, total: 0 });
    try {
      const res = await fetch(`/api/products/${productId}/ai-fix`, { method: "POST" });
      const reader = res.body?.getReader();
      if (!reader) throw new Error("No response stream");

      const decoder = new TextDecoder();
      let buffer = "";
      const collectedFixes: Record<string, { before: string; after: string }> = {};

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
            if (event.type === "start") {
              setProgress({ current: 0, total: event.total });
            }
            if (event.type === "fix" && event.fix) {
              if (fields.includes(event.fix.field)) {
                collectedFixes[event.fix.field] = {
                  before: event.fix.field === "title" ? (event.fix.productTitle || "")
                    : event.fix.field === "description" ? "(current description)"
                    : event.fix.field === "imageAlt" ? "(current alt text)"
                    : event.fix.field === "handle" ? "(current handle)"
                    : "",
                  after: event.fix.suggestion,
                };
              }
              setProgress({ current: event.current, total: event.total });
            }
            if (event.type === "complete") {
              setProgress({ current: event.total, total: event.total });
            }
          } catch (parseError: any) {
            if (parseError.message && !parseError.message.includes("JSON")) {
              throw parseError;
            }
          }
        }
      }

      if (Object.keys(collectedFixes).length > 0) {
        setFixes(collectedFixes);
      } else {
        toast({ title: "No Fixes", description: "AI did not generate fixes for the requested fields." });
      }
    } catch (error: any) {
      toast({ title: "AI Fix Error", description: error.message, variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  };

  const apply = async () => {
    if (!fixes) return;
    setApplying(true);
    try {
      const fixValues: Record<string, string> = {};
      for (const [field, fix] of Object.entries(fixes)) {
        fixValues[field] = fix.after;
      }
      const res = await fetch(`/api/products/${productId}/ai-fix/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fixes: fixValues }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to apply fix");
      toast({ title: "Fix Applied", description: "Changes saved to Shopify successfully." });
      setFixes(null);
      fixTriggerRefresh();
      onApplied?.();
    } catch (error: any) {
      toast({ title: "Apply Error", description: error.message, variant: "destructive" });
    } finally {
      setApplying(false);
    }
  };

  if (fixes) {
    return (
      <div style={{ marginTop: '0.5rem', border: '1px solid var(--cds-border-subtle)', borderRadius: '4px', padding: '0.75rem', background: 'var(--cds-layer-02)' }}>
        <div className="text-secondary text-xs flex-gap mb-2">
          <Wand2 className="w-3 h-3" /> AI Suggestions
        </div>
        {Object.entries(fixes).map(([field, fix]) => (
          <div key={field} style={{ marginBottom: '0.5rem' }}>
            <div className="text-xs font-medium" style={{ textTransform: 'capitalize' }}>{field === "imageAlt" ? "Image Alt Text" : field === "imageFilename" ? "Image Filename" : field}</div>
            <div className="text-xs text-secondary" style={{ textDecoration: 'line-through' }}>{fix.before || "(empty)"}</div>
            <div className="text-xs">{fix.after}</div>
          </div>
        ))}
        <div className="flex-gap mt-2">
          <Button kind="primary" size="sm" onClick={apply} disabled={applying} data-testid={`button-apply-fix-${productId}`}>
            {applying ? <Loader2 className="w-3 h-3 mr-2 animate-spin" /> : <CheckCircle className="w-3 h-3 mr-2" />}
            {applying ? "Applying..." : "Apply to Shopify"}
          </Button>
          <Button kind="secondary" size="sm" onClick={() => setFixes(null)} data-testid={`button-cancel-fix-${productId}`}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Button
      kind="tertiary"
      size="sm"
      onClick={generate}
      disabled={generating}
      data-testid={`button-ai-fix-${productId}`}
    >
      {generating ? <Loader2 className="w-3 h-3 mr-2 animate-spin" /> : <Wand2 className="w-3 h-3 mr-2" />}
      {generating ? (progress.total > 0 ? `${progress.current}/${progress.total}` : "Starting...") : label}
    </Button>
  );
}

function GradeBadge({ grade }: { grade: string }) {
  return (
    <span className={`seo-grade grade-${grade}`} data-testid={`badge-grade-${grade}`}>
      {grade}
    </span>
  );
}

function ScoreBar({ score, label }: { score: number; label: string }) {
  return (
    <div className="flex-gap" style={{ gap: '0.5rem' }}>
      <span className="text-xs text-secondary" style={{ width: '80px', flexShrink: 0 }}>{label}</span>
      <div style={{ flex: 1 }}>
        <ProgressBar value={score} label={label} hideLabel size="small" />
      </div>
      <span className="text-xs font-medium" style={{ width: '32px', textAlign: 'right' }}>{score}</span>
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <Tile>
      <div className="empty-state">
        <AlertTriangle style={{ color: '#da1e28' }} />
        <p className="text-sm text-secondary">{message}</p>
      </div>
    </Tile>
  );
}

function ScoresTab() {
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const { queryKey: scoresKey } = useQuickTestQuery("/api/seo-tools/scores");

  const { data, isLoading, isError } = useQuery<{
    scores: Array<{
      productId: string; shopifyProductId: string; title: string; imageUrl: string | null;
      overallScore: number; grade: string;
      breakdown: { titleScore: number; descriptionScore: number; imageScore: number; handleScore: number; contentQuality: number };
      issues: string[]; strengths: string[];
    }>;
    summary: { totalProducts: number; averageScore: number; gradeDistribution: Record<string, number> };
  }>({ queryKey: [scoresKey] });

  const filtered = useMemo(() => {
    if (!data?.scores) return [];
    return data.scores.filter(s => {
      if (gradeFilter !== "all" && s.grade !== gradeFilter) return false;
      if (search && !s.title.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [data?.scores, gradeFilter, search]);

  const topIssues = useMemo(() => {
    if (!data?.scores) return [];
    const issueCounts: Record<string, number> = {};
    data.scores.forEach(s => {
      s.issues.forEach(issue => {
        issueCounts[issue] = (issueCounts[issue] || 0) + 1;
      });
    });
    return Object.entries(issueCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [data?.scores]);

  const toggleExpand = (id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <SkeletonText key={i} paragraph lineCount={3} />)}</div>;
  if (isError) return <Tile><div className="empty-state"><AlertTriangle style={{ color: '#da1e28' }} /><p className="text-sm text-secondary">Failed to load SEO scores. Please try again later.</p></div></Tile>;

  const summary = data?.summary;
  const avgGrade = (summary?.averageScore || 0) >= 90 ? "A" : (summary?.averageScore || 0) >= 75 ? "B" : (summary?.averageScore || 0) >= 60 ? "C" : (summary?.averageScore || 0) >= 40 ? "D" : "F";

  const gradeItems = [
    { id: "all", text: "All Grades" },
    ...["A", "B", "C", "D", "F"].map(g => ({ id: g, text: `Grade ${g}` })),
  ];

  return (
    <div className="space-y-4">
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
        <Tile>
          <div className="text-secondary text-sm">Average Score</div>
          <div className="flex-gap mt-1">
            <span style={{ fontSize: '1.5rem', fontWeight: 700 }} data-testid="text-avg-score">{summary?.averageScore || 0}</span>
            <GradeBadge grade={avgGrade} />
          </div>
        </Tile>
        {["A", "B", "C", "D", "F"].map(g => (
          <Tile key={g}>
            <div className="flex-between">
              <GradeBadge grade={g} />
              <span style={{ fontSize: '1.25rem', fontWeight: 700 }} data-testid={`text-grade-count-${g}`}>{summary?.gradeDistribution?.[g] || 0}</span>
            </div>
            <div className="text-xs text-secondary mt-1">
              {g === "A" ? "Excellent" : g === "B" ? "Good" : g === "C" ? "Average" : g === "D" ? "Poor" : "Failing"}
            </div>
          </Tile>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <BulkFixButton productIds={data?.scores?.filter(s => s.grade !== "A").map(s => s.productId) || []} label="AI Bulk Fix" />
      </div>

      {topIssues.length > 0 && (
        <Tile data-testid="text-top-issues">
          <h4 className="section-title flex-gap mb-2">
            <AlertTriangle className="w-4 h-4" /> Top Issues
          </h4>
          <div className="space-y-4">
            {topIssues.map(([issue, count]) => (
              <div key={issue} className="flex-between">
                <span className="text-sm">{issue}</span>
                <Tag type="cyan" size="sm">{count} product{count !== 1 ? "s" : ""}</Tag>
              </div>
            ))}
          </div>
        </Tile>
      )}

      <div className="flex-gap" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ flex: 1, minWidth: '200px' }}>
          <CarbonSearch
            labelText=""
            placeholder="Search products..."
            value={search}
            onChange={(e: any) => setSearch(e.target.value)}
            data-testid="input-search-scores"
            size="md"
          />
        </div>
        <div style={{ width: '180px' }}>
          <Dropdown
            id="grade-filter"
            label="All Grades"
            titleText=""
            items={gradeItems}
            itemToString={(item: any) => item?.text || ''}
            selectedItem={gradeItems.find(i => i.id === gradeFilter) || gradeItems[0]}
            onChange={({ selectedItem }: any) => setGradeFilter(selectedItem?.id || "all")}
            data-testid="select-grade-filter"
            size="md"
          />
        </div>
      </div>

      <div className="text-sm text-secondary">{filtered.length} products</div>

      <div className="space-y-4">
        {filtered.map(score => (
          <Tile key={score.productId}>
            <div className="flex-gap" style={{ alignItems: 'flex-start', gap: '0.75rem' }}>
              <GradeBadge grade={score.grade} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="flex-between">
                  <h4 className="font-medium text-sm truncate" data-testid={`text-product-title-${score.productId}`}>{score.title}</h4>
                  <span className="text-sm font-semibold">{score.overallScore}/100</span>
                </div>
                <div className="mt-2">
                  <ProgressBar value={score.overallScore} label="Score" hideLabel size="small" />
                </div>
                <div className="flex-gap mt-2">
                  <AiFixButton productId={score.productId} fields={["title", "description", "imageAlt"]} label="AI Fix" />
                  <Button kind="ghost" size="sm" onClick={() => toggleExpand(score.productId)} data-testid={`button-expand-${score.productId}`}>
                    {expanded.has(score.productId) ? <ChevronUp className="w-3 h-3 mr-2" /> : <ChevronDown className="w-3 h-3 mr-2" />}
                    {expanded.has(score.productId) ? "Less" : "Details"}
                  </Button>
                </div>
                {expanded.has(score.productId) && (
                  <div className="mt-3 space-y-4">
                    <div>
                      <ScoreBar score={score.breakdown.titleScore} label="Title" />
                      <ScoreBar score={score.breakdown.descriptionScore} label="Description" />
                      <ScoreBar score={score.breakdown.imageScore} label="Images" />
                      <ScoreBar score={score.breakdown.handleScore} label="URL Handle" />
                      <ScoreBar score={score.breakdown.contentQuality} label="Content" />
                    </div>
                    {score.issues.length > 0 && (
                      <div>
                        <div className="text-xs font-medium text-secondary mb-1">Issues</div>
                        <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
                          {score.issues.map((issue, i) => (
                            <Tag key={i} type="cyan" size="sm">{issue}</Tag>
                          ))}
                        </div>
                      </div>
                    )}
                    {score.strengths.length > 0 && (
                      <div>
                        <div className="text-xs font-medium text-secondary mb-1">Strengths</div>
                        <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
                          {score.strengths.map((s, i) => (
                            <Tag key={i} type="green" size="sm">{s}</Tag>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </Tile>
        ))}
      </div>
    </div>
  );
}

function KeywordsTab() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<string>("worst");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const { queryKey: keywordsKey } = useQuickTestQuery("/api/seo-tools/keywords");

  const { data, isLoading, isError } = useQuery<{
    products: Array<{
      productId: string; title: string; handle: string | null; wordCount: number;
      keywords: Array<{ word: string; count: number; density: number; inTitle: boolean; inDescription: boolean; inHandle: boolean }>;
      titleKeywords: string[]; topKeywords: string[]; missingFromTitle: string[]; keywordStuffing: string[];
      suggestedTitle: string | null; keywordScore: number;
    }>;
    summary: { totalProducts: number; avgKeywordScore: number; withStuffing: number; missingTitleKeywords: number; noDescription: number; avgWordCount: number };
  }>({ queryKey: [keywordsKey] });

  const filtered = useMemo(() => {
    if (!data?.products) return [];
    let items = data.products.filter(k => !search || k.title.toLowerCase().includes(search.toLowerCase()));
    items = [...items].sort((a, b) => sortOrder === "best" ? b.keywordScore - a.keywordScore : a.keywordScore - b.keywordScore);
    return items;
  }, [data?.products, search, sortOrder]);

  const toggleExpand = (id: string) => {
    setExpanded(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  };

  const copyTitle = (title: string, productId: string) => {
    navigator.clipboard.writeText(title);
    toast({ title: "Copied", description: "Suggested title copied to clipboard" });
  };

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <SkeletonText key={i} paragraph lineCount={2} />)}</div>;
  if (isError) return <Tile><div className="empty-state"><AlertTriangle style={{ color: '#da1e28' }} /><p className="text-sm text-secondary">Failed to load keyword data.</p></div></Tile>;

  const summary = data?.summary;

  const sortItems = [
    { id: "worst", text: "Worst Score First" },
    { id: "best", text: "Best Score First" },
  ];

  return (
    <div className="space-y-4">
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        <Tile>
          <div className="text-sm text-secondary">Avg Keyword Score</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }} data-testid="text-avg-kw-score">{summary?.avgKeywordScore || 0}</div>
          <div className="mt-2">
            <ProgressBar value={summary?.avgKeywordScore || 0} label="Keyword Score" hideLabel size="small" />
          </div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Products Analyzed</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }} data-testid="text-keyword-count">{summary?.totalProducts || 0}</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Keyword Stuffing</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#da1e28' }}>{summary?.withStuffing || 0}</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Missing Title Keywords</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#8e6a00' }}>{summary?.missingTitleKeywords || 0}</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Avg Word Count</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{summary?.avgWordCount || 0}</div>
        </Tile>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <BulkFixButton productIds={data?.products?.filter(p => p.keywordScore < 70 || p.keywordStuffing.length > 0 || p.missingFromTitle.length > 0).map(p => p.productId) || []} label="AI Bulk Fix" />
      </div>

      <div className="flex-gap" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ flex: 1, minWidth: '200px' }}>
          <CarbonSearch
            labelText=""
            placeholder="Search products..."
            value={search}
            onChange={(e: any) => setSearch(e.target.value)}
            data-testid="input-search-keywords"
            size="md"
          />
        </div>
        <div style={{ width: '200px' }}>
          <Dropdown
            id="keyword-sort"
            label="Sort by score"
            titleText=""
            items={sortItems}
            itemToString={(item: any) => item?.text || ''}
            selectedItem={sortItems.find(i => i.id === sortOrder) || sortItems[0]}
            onChange={({ selectedItem }: any) => setSortOrder(selectedItem?.id || "worst")}
            data-testid="select-keyword-sort"
            size="md"
          />
        </div>
      </div>

      <div className="space-y-4">
        {filtered.slice(0, 50).map(item => (
          <Tile key={item.productId}>
            <div className="flex-between" style={{ flexWrap: 'wrap' }}>
              <h4 className="font-medium text-sm truncate" style={{ flex: 1 }}>{item.title}</h4>
              <div className="flex-gap">
                <span className="text-sm font-semibold">{item.keywordScore}</span>
                <span className="text-xs text-secondary">{item.wordCount} words</span>
                {item.keywordStuffing.length > 0 && <Tag type="red" size="sm">Stuffing</Tag>}
                <AiFixButton productId={item.productId} fields={["title", "description"]} label="AI Fix" />
                <Button kind="ghost" size="sm" hasIconOnly renderIcon={() => expanded.has(item.productId) ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />} iconDescription="Toggle details" onClick={() => toggleExpand(item.productId)} data-testid={`button-expand-kw-${item.productId}`} />
              </div>
            </div>
            <div className="mt-2">
              <ProgressBar value={item.keywordScore} label="Score" hideLabel size="small" />
            </div>
            {expanded.has(item.productId) && (
              <div className="mt-3 space-y-4">
                {item.suggestedTitle && (
                  <div className="flex-gap" style={{ alignItems: 'flex-start', background: 'var(--cds-layer-02)', borderRadius: '4px', padding: '0.75rem' }}>
                    <Wand2 className="w-4 h-4" style={{ flexShrink: 0, marginTop: '2px', color: '#525252' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="text-xs font-medium text-secondary mb-1">Suggested Title</div>
                      <div className="text-sm">{item.suggestedTitle}</div>
                    </div>
                    <Button kind="ghost" size="sm" hasIconOnly renderIcon={() => <Copy className="w-3 h-3" />} iconDescription="Copy title" onClick={() => copyTitle(item.suggestedTitle!, item.productId)} data-testid={`button-copy-title-${item.productId}`} />
                  </div>
                )}
                <div className="two-column-grid">
                  <div>
                    <div className="text-xs font-medium mb-1">Top Keywords</div>
                    <div>
                      {item.keywords.slice(0, 8).map(kw => (
                        <div key={kw.word} className="flex-between text-xs" style={{ padding: '2px 0' }}>
                          <span className="flex-gap">
                            <span style={{ fontFamily: 'monospace' }}>{kw.word}</span>
                            {kw.inTitle && <Tag type="cool-gray" size="sm">title</Tag>}
                            {kw.inHandle && <Tag type="cool-gray" size="sm">url</Tag>}
                          </span>
                          <span className="text-secondary">{kw.count}x ({kw.density}%)</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-4">
                    {item.missingFromTitle.length > 0 && (
                      <div>
                        <div className="text-xs font-medium mb-1" style={{ color: '#8e6a00' }}>Missing from Title</div>
                        <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
                          {item.missingFromTitle.map(w => <Tag key={w} type="cyan" size="sm">{w}</Tag>)}
                        </div>
                      </div>
                    )}
                    {item.keywordStuffing.length > 0 && (
                      <div>
                        <div className="text-xs font-medium mb-1" style={{ color: '#da1e28' }}>Over-used Keywords (&gt;3%)</div>
                        <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
                          {item.keywordStuffing.map(w => <Tag key={w} type="red" size="sm">{w}</Tag>)}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </Tile>
        ))}
      </div>
    </div>
  );
}

function ContentCheckTab() {
  const { queryKey: contentKey } = useQuickTestQuery("/api/seo-tools/duplicate-content");
  const { data, isLoading, isError } = useQuery<{
    groups: Array<{ similarity: number; products: Array<{ productId: string; title: string; descriptionPreview: string }> }>;
    thinContent: Array<{ productId: string; title: string; wordCount: number; reason: string }>;
    supplierUrls: Array<{ productId: string; title: string; urls: string[] }>;
  }>({ queryKey: [contentKey] });

  const allProductIds = useMemo(() => {
    const ids = new Set<string>();
    data?.groups?.forEach(g => g.products.forEach(p => ids.add(p.productId)));
    data?.thinContent?.forEach(p => ids.add(p.productId));
    data?.supplierUrls?.forEach(p => ids.add(p.productId));
    return Array.from(ids);
  }, [data]);

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <SkeletonText key={i} paragraph lineCount={2} />)}</div>;
  if (isError) return <ErrorState message="Failed to load content analysis." />;

  return (
    <div className="space-y-6">
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <Tile>
          <div className="flex-gap"><FileText className="w-4 h-4" style={{ color: '#da1e28' }} /><span className="text-sm text-secondary">Duplicate Groups</span></div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }} data-testid="text-duplicate-groups">{data?.groups.length || 0}</div>
        </Tile>
        <Tile>
          <div className="flex-gap"><AlertTriangle className="w-4 h-4" style={{ color: '#8e6a00' }} /><span className="text-sm text-secondary">Thin Content</span></div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{data?.thinContent.length || 0}</div>
        </Tile>
        <Tile>
          <div className="flex-gap"><Shield className="w-4 h-4" style={{ color: '#da1e28' }} /><span className="text-sm text-secondary">Supplier URLs</span></div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{data?.supplierUrls.length || 0}</div>
        </Tile>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <BulkFixButton productIds={allProductIds} label="AI Bulk Fix" />
      </div>

      {(data?.groups.length || 0) > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-2">Duplicate Content Groups</h3>
          <div className="space-y-4">
            {data!.groups.map((group, gi) => (
              <Tile key={gi}>
                <div className="flex-gap mb-2">
                  <Tag type="red" size="sm">{group.similarity}% similar</Tag>
                  <span className="text-xs text-secondary">{group.products.length} products</span>
                </div>
                <div className="space-y-4">
                  {group.products.map(p => (
                    <div key={p.productId} style={{ paddingLeft: '0.75rem', borderLeft: '2px solid var(--cds-border-subtle)' }}>
                      <div className="flex-between" style={{ flexWrap: 'wrap' }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="font-medium text-sm">{p.title}</div>
                          <div className="text-xs text-secondary mt-1" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.descriptionPreview}</div>
                        </div>
                        <AiFixButton productId={p.productId} fields={["description"]} label="Rewrite" />
                      </div>
                    </div>
                  ))}
                </div>
              </Tile>
            ))}
          </div>
        </div>
      )}

      {(data?.thinContent.length || 0) > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-2">Thin Content</h3>
          <div className="space-y-4">
            {data!.thinContent.map(item => (
              <Tile key={item.productId}>
                <div className="flex-between" style={{ flexWrap: 'wrap' }}>
                  <div>
                    <div className="font-medium text-sm">{item.title}</div>
                    <div className="text-xs text-secondary">{item.reason}</div>
                  </div>
                  <div className="flex-gap">
                    <Tag type="cyan" size="sm">{item.wordCount} words</Tag>
                    <AiFixButton productId={item.productId} fields={["description"]} label="AI Fix" />
                  </div>
                </div>
              </Tile>
            ))}
          </div>
        </div>
      )}

      {(data?.supplierUrls.length || 0) > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-2">Supplier URLs Detected</h3>
          <div className="space-y-4">
            {data!.supplierUrls.map(item => (
              <Tile key={item.productId}>
                <div className="font-medium text-sm">{item.title}</div>
                <div className="flex-gap mt-1" style={{ flexWrap: 'wrap' }}>
                  {item.urls.map((url, i) => (
                    <Tag key={i} type="red" size="sm" style={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>{url.substring(0, 60)}...</Tag>
                  ))}
                </div>
                <div className="flex-gap mt-2 text-xs" style={{ color: '#8e6a00' }}>
                  <AlertTriangle className="w-3 h-3" style={{ flexShrink: 0 }} />
                  <span>Remove supplier URLs before publishing</span>
                </div>
              </Tile>
            ))}
          </div>
        </div>
      )}

      {!data?.groups.length && !data?.thinContent.length && !data?.supplierUrls.length && (
        <Tile>
          <div className="empty-state">
            <CheckCircle style={{ color: '#0e6027' }} />
            <h3>No Content Issues Found</h3>
            <p>Your product content looks unique and well-written.</p>
          </div>
        </Tile>
      )}
    </div>
  );
}

function StructuredDataTab() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const { queryKey: schemaKey } = useQuickTestQuery("/api/seo-tools/structured-data");

  const { data, isLoading, isError } = useQuery<Array<{
    productId: string; title: string; jsonLd: object; missingFields: string[]; score: number;
  }>>({ queryKey: [schemaKey] });

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.filter(d => !search || d.title.toLowerCase().includes(search.toLowerCase()));
  }, [data, search]);

  const toggleExpand = (id: string) => {
    setExpanded(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  };

  const copyJsonLd = (jsonLd: object) => {
    const script = `<script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 2)}\n</script>`;
    navigator.clipboard.writeText(script);
    toast({ title: "Copied", description: "Schema markup copied to clipboard" });
  };

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <SkeletonText key={i} paragraph lineCount={2} />)}</div>;
  if (isError) return <ErrorState message="Failed to load structured data." />;

  const avgScore = filtered.length > 0 ? Math.round(filtered.reduce((s, d) => s + d.score, 0) / filtered.length) : 0;
  const fullSchema = filtered.filter(d => d.missingFields.length === 0).length;

  return (
    <div className="space-y-4">
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <Tile><div className="text-sm text-secondary">Average Completeness</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{avgScore}%</div></Tile>
        <Tile><div className="text-sm text-secondary">Complete Schema</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#0e6027' }}>{fullSchema}</div></Tile>
        <Tile><div className="text-sm text-secondary">Incomplete</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#8e6a00' }}>{filtered.length - fullSchema}</div></Tile>
      </div>

      <CarbonSearch
        labelText=""
        placeholder="Search products..."
        value={search}
        onChange={(e: any) => setSearch(e.target.value)}
        data-testid="input-search-schema"
        size="md"
      />

      <div className="space-y-4">
        {filtered.slice(0, 50).map(item => (
          <Tile key={item.productId}>
            <div className="flex-between" style={{ flexWrap: 'wrap' }}>
              <div className="flex-gap" style={{ flex: 1, minWidth: 0 }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', flexShrink: 0, background: item.score === 100 ? '#0e6027' : item.score >= 67 ? '#8e6a00' : '#da1e28' }} />
                <h4 className="font-medium text-sm truncate">{item.title}</h4>
              </div>
              <div className="flex-gap">
                <span className="text-xs text-secondary">{item.score}%</span>
                {item.missingFields.length > 0 && (
                  <Tag type="cyan" size="sm">{item.missingFields.length} missing</Tag>
                )}
                <Button kind="ghost" size="sm" hasIconOnly renderIcon={() => <Copy className="w-3 h-3" />} iconDescription="Copy schema" onClick={() => copyJsonLd(item.jsonLd)} data-testid={`button-copy-schema-${item.productId}`} />
                <Button kind="ghost" size="sm" hasIconOnly renderIcon={() => expanded.has(item.productId) ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />} iconDescription="Toggle details" onClick={() => toggleExpand(item.productId)} data-testid={`button-expand-schema-${item.productId}`} />
              </div>
            </div>
            {expanded.has(item.productId) && (
              <div className="mt-3 space-y-4">
                {item.missingFields.length > 0 && (
                  <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
                    {item.missingFields.map(f => <Tag key={f} type="red" size="sm">Missing: {f}</Tag>)}
                  </div>
                )}
                <pre style={{ fontSize: '0.75rem', background: 'var(--cds-layer-02)', padding: '0.75rem', borderRadius: '4px', overflowX: 'auto', maxHeight: '240px' }}>{JSON.stringify(item.jsonLd, null, 2)}</pre>
              </div>
            )}
          </Tile>
        ))}
      </div>
    </div>
  );
}

function ImagesTab() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [issueFilter, setIssueFilter] = useState<string>("all");
  const { queryKey: imagesKey } = useQuickTestQuery("/api/seo-tools/image-audit");

  const { data, isLoading, isError } = useQuery<{
    results: Array<{
      productId: string; title: string; imageUrl: string | null; altText: string | null;
      score: number; issues: string[]; recommendations: string[];
      hasImage: boolean; altTextLength: number; filenameOptimized: boolean;
      suggestedAltText: string | null; suggestedFilename: string | null;
    }>;
    summary: { totalImages: number; missingImages: number; missingAltText: number; averageScore: number };
  }>({ queryKey: [imagesKey] });

  const filtered = useMemo(() => {
    if (!data?.results) return [];
    return data.results.filter(r => {
      if (search && !r.title.toLowerCase().includes(search.toLowerCase())) return false;
      if (issueFilter === "missing-image" && r.hasImage) return false;
      if (issueFilter === "missing-alt" && r.altTextLength > 0) return false;
      if (issueFilter === "bad-filename" && r.filenameOptimized) return false;
      return true;
    });
  }, [data?.results, search, issueFilter]);

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied", description: `${label} copied to clipboard` });
  };

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <SkeletonText key={i} paragraph lineCount={2} />)}</div>;
  if (isError) return <ErrorState message="Failed to load image audit data." />;

  const summary = data?.summary;

  const imageFilterItems = [
    { id: "all", text: "All Products" },
    { id: "missing-image", text: "Missing Image" },
    { id: "missing-alt", text: "Missing Alt Text" },
    { id: "bad-filename", text: "Bad Filename" },
  ];

  return (
    <div className="space-y-4">
      <div className="stats-grid">
        <Tile><div className="text-sm text-secondary">Average Score</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{summary?.averageScore || 0}/100</div></Tile>
        <Tile><div className="text-sm text-secondary">With Images</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#0e6027' }}>{summary?.totalImages || 0}</div></Tile>
        <Tile><div className="text-sm text-secondary">Missing Images</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#da1e28' }}>{summary?.missingImages || 0}</div></Tile>
        <Tile><div className="text-sm text-secondary">Missing Alt Text</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#8e6a00' }}>{summary?.missingAltText || 0}</div></Tile>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <BulkFixButton productIds={data?.results?.filter(r => r.score < 80).map(r => r.productId) || []} label="AI Bulk Fix" />
      </div>

      <div className="flex-gap" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ flex: 1, minWidth: '200px' }}>
          <CarbonSearch
            labelText=""
            placeholder="Search products..."
            value={search}
            onChange={(e: any) => setSearch(e.target.value)}
            data-testid="input-search-images"
            size="md"
          />
        </div>
        <div style={{ width: '200px' }}>
          <Dropdown
            id="image-filter"
            label="All Issues"
            titleText=""
            items={imageFilterItems}
            itemToString={(item: any) => item?.text || ''}
            selectedItem={imageFilterItems.find(i => i.id === issueFilter) || imageFilterItems[0]}
            onChange={({ selectedItem }: any) => setIssueFilter(selectedItem?.id || "all")}
            data-testid="select-image-filter"
            size="md"
          />
        </div>
      </div>

      <div className="space-y-4">
        {filtered.slice(0, 50).map(item => (
          <Tile key={item.productId}>
            <div className="flex-gap" style={{ alignItems: 'flex-start', gap: '0.75rem' }}>
              {item.imageUrl ? (
                <img src={item.imageUrl} alt={item.altText || ""} className="product-thumbnail" style={{ width: '48px', height: '48px' }} />
              ) : (
                <div style={{ width: '48px', height: '48px', borderRadius: '4px', background: 'var(--cds-layer-02)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <XCircle className="w-5 h-5" style={{ color: '#525252' }} />
                </div>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="flex-between" style={{ flexWrap: 'wrap' }}>
                  <h4 className="font-medium text-sm truncate">{item.title}</h4>
                  <span className="text-sm font-semibold">{item.score}/100</span>
                  <AiFixButton productId={item.productId} fields={["imageAlt"]} label="AI Fix" />
                </div>
                {item.issues.length > 0 && (
                  <div className="flex-gap mt-1" style={{ flexWrap: 'wrap' }}>
                    {item.issues.map((issue, i) => <Tag key={i} type="cyan" size="sm">{issue}</Tag>)}
                  </div>
                )}
                {item.recommendations.length > 0 && (
                  <div className="mt-1">
                    {item.recommendations.map((rec, i) => (
                      <div key={i} className="text-xs text-secondary flex-gap" style={{ marginBottom: '2px' }}>
                        <TrendingUp className="w-3 h-3" style={{ flexShrink: 0 }} />
                        {rec}
                      </div>
                    ))}
                  </div>
                )}
                {item.suggestedAltText && (
                  <div className="flex-gap mt-2" style={{ alignItems: 'flex-start', background: 'var(--cds-layer-02)', borderRadius: '4px', padding: '0.5rem' }}>
                    <Wand2 className="w-3 h-3" style={{ flexShrink: 0, marginTop: '2px', color: '#525252' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="text-xs font-medium text-secondary" style={{ fontSize: '10px' }}>Suggested Alt Text</div>
                      <div className="text-xs mt-1">{item.suggestedAltText}</div>
                    </div>
                    <Button kind="ghost" size="sm" hasIconOnly renderIcon={() => <Copy className="w-3 h-3" />} iconDescription="Copy alt text" onClick={() => copyText(item.suggestedAltText!, "Suggested alt text")} data-testid={`button-copy-alt-${item.productId}`} />
                  </div>
                )}
                {item.suggestedFilename && (
                  <div className="flex-gap mt-1" style={{ alignItems: 'flex-start', background: 'var(--cds-layer-02)', borderRadius: '4px', padding: '0.5rem' }}>
                    <Wand2 className="w-3 h-3" style={{ flexShrink: 0, marginTop: '2px', color: '#525252' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="text-xs font-medium text-secondary" style={{ fontSize: '10px' }}>Suggested Filename</div>
                      <div className="text-xs mt-1" style={{ fontFamily: 'monospace' }}>{item.suggestedFilename}</div>
                    </div>
                    <Button kind="ghost" size="sm" hasIconOnly renderIcon={() => <Copy className="w-3 h-3" />} iconDescription="Copy filename" onClick={() => copyText(item.suggestedFilename!, "Suggested filename")} data-testid={`button-copy-filename-${item.productId}`} />
                  </div>
                )}
              </div>
            </div>
          </Tile>
        ))}
      </div>
    </div>
  );
}

function StaleContentTab() {
  const { queryKey: staleKey } = useQuickTestQuery("/api/seo-tools/stale-content");
  const { data, isLoading, isError } = useQuery<{
    staleProducts: Array<{
      productId: string; title: string; lastSyncedAt: string | null;
      daysSinceUpdate: number; severity: string;
    }>;
    freshCount: number; staleCount: number; averageAge: number;
  }>({ queryKey: [staleKey] });

  const severityCounts = useMemo(() => {
    if (!data?.staleProducts) return { critical: 0, warning: 0, info: 0 };
    return data.staleProducts.reduce(
      (acc, p) => {
        if (p.severity === "critical") acc.critical++;
        else if (p.severity === "warning") acc.warning++;
        else acc.info++;
        return acc;
      },
      { critical: 0, warning: 0, info: 0 }
    );
  }, [data?.staleProducts]);

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <SkeletonText key={i} paragraph lineCount={2} />)}</div>;
  if (isError) return <ErrorState message="Failed to load freshness data." />;

  return (
    <div className="space-y-4">
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <Tile><div className="text-sm text-secondary">Good Content</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#0e6027' }}>{data?.freshCount || 0}</div><div className="text-xs text-secondary">Well-structured descriptions</div></Tile>
        <Tile><div className="text-sm text-secondary">Needs Improvement</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#8e6a00' }}>{data?.staleCount || 0}</div><div className="text-xs text-secondary">Thin or missing content</div></Tile>
        <Tile><div className="text-sm text-secondary">Content Quality</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{data?.averageAge || 0}<span className="text-sm text-secondary">/100</span></div><div className="text-xs text-secondary">average score</div></Tile>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <BulkFixButton productIds={data?.staleProducts?.map(p => p.productId) || []} label="AI Bulk Fix" />
      </div>

      {(data?.staleCount || 0) > 0 && (
        <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <Tile>
            <div className="flex-gap">
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#da1e28', flexShrink: 0 }} />
              <span className="text-sm text-secondary">Critical</span>
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#da1e28' }}>{severityCounts.critical}</div>
          </Tile>
          <Tile>
            <div className="flex-gap">
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#8e6a00', flexShrink: 0 }} />
              <span className="text-sm text-secondary">Warning</span>
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#8e6a00' }}>{severityCounts.warning}</div>
          </Tile>
          <Tile>
            <div className="flex-gap">
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#0043ce', flexShrink: 0 }} />
              <span className="text-sm text-secondary">Info</span>
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#0043ce' }}>{severityCounts.info}</div>
          </Tile>
        </div>
      )}

      {(data?.staleProducts.length || 0) > 0 ? (
        <div className="space-y-4">
          <div className="flex-gap text-xs text-secondary mb-2">
            <RefreshCw className="w-3 h-3" style={{ flexShrink: 0 }} />
            <span>Products with thin descriptions or missing structure need content improvements</span>
          </div>
          {data!.staleProducts.slice(0, 50).map(item => (
            <Tile key={item.productId}>
              <div className="flex-between" style={{ flexWrap: 'wrap' }}>
                <div className="flex-gap" style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', flexShrink: 0, background: item.severity === "critical" ? '#da1e28' : item.severity === "warning" ? '#8e6a00' : '#0043ce' }} />
                  <span className="font-medium text-sm truncate">{item.title}</span>
                </div>
                <div className="flex-gap">
                  <Tag type={item.severity === "critical" ? "red" : "cyan"} size="sm">
                    {item.daysSinceUpdate} days
                  </Tag>
                  {item.lastSyncedAt && (
                    <span className="text-xs text-secondary">
                      {new Date(item.lastSyncedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
            </Tile>
          ))}
        </div>
      ) : (
        <Tile>
          <div className="empty-state">
            <CheckCircle style={{ color: '#0e6027' }} />
            <h3>All Content is Fresh</h3>
            <p>Your products have been updated recently.</p>
          </div>
        </Tile>
      )}
    </div>
  );
}

function LinksTab() {
  const { toast } = useToast();
  const { queryKey: linksKey } = useQuickTestQuery("/api/seo-tools/link-audit");
  const { data, isLoading, isError } = useQuery<{
    results: Array<{
      productId: string; title: string;
      externalLinks: Array<{ url: string; hasNofollow: boolean; hasSponsored: boolean; isSupplierUrl: boolean; domain: string }>;
      issues: string[];
    }>;
    summary: { totalProducts: number; productsWithLinks: number; productsWithoutLinks: number; productsWithEmptyDescriptions: number; totalExternalLinks: number; supplierLinks: number; missingNofollow: number };
  }>({ queryKey: [linksKey] });

  const copySnippet = () => {
    navigator.clipboard.writeText('rel="nofollow noopener"');
    toast({ title: "Copied", description: 'rel="nofollow noopener" copied to clipboard' });
  };

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <SkeletonText key={i} paragraph lineCount={2} />)}</div>;
  if (isError) return <ErrorState message="Failed to load link audit data." />;

  const summary = data?.summary;

  return (
    <div className="space-y-4">
      <div className="stats-grid">
        <Tile><div className="text-sm text-secondary">Total Products</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{summary?.totalProducts || 0}</div></Tile>
        <Tile><div className="text-sm text-secondary">Products with Links</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{summary?.productsWithLinks || 0}</div><div className="text-xs text-secondary">{summary?.productsWithoutLinks || 0} without links</div></Tile>
        <Tile><div className="text-sm text-secondary">External Links</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{summary?.totalExternalLinks || 0}</div><div className="text-xs text-secondary">{summary?.supplierLinks || 0} supplier links</div></Tile>
        <Tile><div className="text-sm text-secondary">Missing nofollow</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: summary?.missingNofollow ? '#da1e28' : '#0e6027' }}>{summary?.missingNofollow || 0}</div></Tile>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <BulkFixButton productIds={data?.results?.map(r => r.productId) || []} label="AI Bulk Fix" />
      </div>

      {(summary?.productsWithLinks || 0) > 0 ? (
        <div className="space-y-4">
          {data!.results.filter(item => item.externalLinks.length > 0).map(item => (
            <Tile key={item.productId}>
              <h4 className="font-medium text-sm mb-2">{item.title}</h4>
              {item.issues.map((issue, i) => (
                <div key={i} className="text-xs text-secondary flex-gap mb-1">
                  <AlertTriangle className="w-3 h-3" style={{ flexShrink: 0, color: '#8e6a00' }} />
                  {issue}
                </div>
              ))}
              <div className="flex-gap mt-2" style={{ flexWrap: 'wrap' }}>
                {item.externalLinks.map((link, i) => (
                  <div key={i}>
                    <Tag type={link.isSupplierUrl ? "red" : "cyan"} size="sm">
                      {link.domain}
                      {link.hasNofollow && " [nofollow]"}
                      {link.hasSponsored && " [sponsored]"}
                    </Tag>
                    {!link.hasNofollow && (
                      <div className="flex-gap mt-1">
                        <code style={{ fontSize: '10px', background: 'var(--cds-layer-02)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'monospace' }}>rel="nofollow noopener"</code>
                        <Button kind="ghost" size="sm" hasIconOnly renderIcon={() => <Copy className="w-3 h-3" />} iconDescription="Copy nofollow" onClick={copySnippet} data-testid={`button-copy-nofollow-${item.productId}-${i}`} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Tile>
          ))}
        </div>
      ) : (
        <Tile>
          <div className="empty-state">
            <CheckCircle style={{ color: '#0e6027' }} />
            <h3>Clean Link Profile</h3>
            <p>None of your {summary?.totalProducts || 0} products contain external links in their descriptions. This is good for SEO - no link juice is leaking to external sites.</p>
          </div>
        </Tile>
      )}
    </div>
  );
}

function StrengthBar({ strength }: { strength: number }) {
  return (
    <div className="flex-gap" style={{ gap: '0.5rem' }}>
      <div style={{ flex: 1 }}>
        <ProgressBar value={strength} label="Strength" hideLabel size="small" />
      </div>
      <span className="text-xs text-secondary" style={{ width: '32px', textAlign: 'right', flexShrink: 0 }}>{strength}%</span>
    </div>
  );
}

function InterlinkingTab() {
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [minStrength, setMinStrength] = useState<string>("all");
  const { queryKey: interlinkKey } = useQuickTestQuery("/api/seo-tools/interlinking");

  const { data, isLoading, isError } = useQuery<{
    suggestions: Array<{
      productId: string;
      title: string;
      imageUrl: string | null;
      productType: string | null;
      vendor: string | null;
      relatedProducts: Array<{
        productId: string;
        title: string;
        imageUrl: string | null;
        handle: string | null;
        strength: number;
        reasons: string[];
      }>;
      linkCount: number;
    }>;
    summary: {
      totalProducts: number;
      productsWithLinks: number;
      totalSuggestions: number;
      averageConnections: number;
      clusters: Array<{ name: string; count: number; productIds: string[] }>;
    };
  }>({ queryKey: [interlinkKey] });

  const filtered = useMemo(() => {
    if (!data?.suggestions) return [];
    return data.suggestions.filter(s => {
      if (search && !s.title.toLowerCase().includes(search.toLowerCase())) return false;
      if (minStrength !== "all") {
        const threshold = parseInt(minStrength);
        if (!s.relatedProducts.some(r => r.strength >= threshold)) return false;
      }
      return true;
    });
  }, [data?.suggestions, search, minStrength]);

  const toggleExpand = (id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <SkeletonText key={i} paragraph lineCount={3} />)}</div>;
  if (isError) return <Tile><div className="empty-state"><AlertTriangle style={{ color: '#da1e28' }} /><p className="text-sm text-secondary">Failed to load interlinking data. Please try again later.</p></div></Tile>;

  const summary = data?.summary;
  const clusters = summary?.clusters || [];

  const strengthItems = [
    { id: "all", text: "All Strengths" },
    { id: "70", text: "Strong (70%+)" },
    { id: "45", text: "Medium (45%+)" },
    { id: "25", text: "Weak (25%+)" },
  ];

  return (
    <div className="space-y-4">
      <div className="stats-grid">
        <Tile>
          <div className="text-sm text-secondary">Products Linked</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }} data-testid="text-products-linked">{summary?.productsWithLinks || 0}</div>
          <div className="text-xs text-secondary">of {summary?.totalProducts || 0} total</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Total Suggestions</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }} data-testid="text-total-suggestions">{summary?.totalSuggestions || 0}</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Avg Connections</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }} data-testid="text-avg-connections">{summary?.averageConnections || 0}</div>
          <div className="text-xs text-secondary">per product</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Product Clusters</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }} data-testid="text-cluster-count">{clusters.length}</div>
          <div className="text-xs text-secondary">groups found</div>
        </Tile>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <BulkFixButton productIds={data?.suggestions?.filter(s => s.linkCount === 0).map(s => s.productId) || []} label="AI Bulk Fix" />
      </div>

      {clusters.length > 0 && (
        <Tile>
          <h4 className="section-title flex-gap mb-2">
            <Layers className="w-4 h-4" /> Product Clusters
          </h4>
          <p className="section-description">Groups of related products by type</p>
          <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
            {clusters.slice(0, 12).map(cluster => (
              <Tag key={cluster.name} type="cool-gray" size="sm" data-testid={`badge-cluster-${cluster.name}`}>
                {cluster.name} ({cluster.count})
              </Tag>
            ))}
          </div>
        </Tile>
      )}

      <div className="flex-gap" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ flex: 1, minWidth: '200px' }}>
          <CarbonSearch
            labelText=""
            placeholder="Search products..."
            value={search}
            onChange={(e: any) => setSearch(e.target.value)}
            data-testid="input-search-interlink"
            size="md"
          />
        </div>
        <div style={{ width: '200px' }}>
          <Dropdown
            id="strength-filter"
            label="All Strengths"
            titleText=""
            items={strengthItems}
            itemToString={(item: any) => item?.text || ''}
            selectedItem={strengthItems.find(i => i.id === minStrength) || strengthItems[0]}
            onChange={({ selectedItem }: any) => setMinStrength(selectedItem?.id || "all")}
            data-testid="select-strength-filter"
            size="md"
          />
        </div>
      </div>

      <div className="text-sm text-secondary">{filtered.length} products with suggestions</div>

      <div className="space-y-4">
        {filtered.map(suggestion => (
          <Tile key={suggestion.productId}>
            <div className="flex-gap" style={{ alignItems: 'flex-start', gap: '0.75rem' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '4px', background: 'var(--cds-layer-02)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <GitBranch className="w-4 h-4" style={{ color: '#525252' }} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="flex-between" style={{ flexWrap: 'wrap' }}>
                  <h4 className="font-medium text-sm truncate" data-testid={`text-interlink-product-${suggestion.productId}`}>{suggestion.title}</h4>
                  <Tag type="cool-gray" size="sm">{suggestion.linkCount} link{suggestion.linkCount !== 1 ? "s" : ""}</Tag>
                </div>
                <div className="flex-gap mt-1 text-xs text-secondary" style={{ flexWrap: 'wrap' }}>
                  {suggestion.productType && <span>{suggestion.productType}</span>}
                  {suggestion.vendor && <span>{suggestion.vendor}</span>}
                </div>
                <Button kind="ghost" size="sm" onClick={() => toggleExpand(suggestion.productId)} data-testid={`button-expand-interlink-${suggestion.productId}`} style={{ marginTop: '0.5rem' }}>
                  {expanded.has(suggestion.productId) ? <ChevronUp className="w-3 h-3 mr-2" /> : <ChevronDown className="w-3 h-3 mr-2" />}
                  {expanded.has(suggestion.productId) ? "Hide" : "Show"} connections
                </Button>
                {expanded.has(suggestion.productId) && (
                  <div className="mt-3 space-y-4">
                    {suggestion.relatedProducts.map(related => (
                      <div key={related.productId} style={{ border: '1px solid var(--cds-border-subtle)', borderRadius: '4px', padding: '0.75rem' }}>
                        <div className="flex-between" style={{ flexWrap: 'wrap' }}>
                          <div className="flex-gap" style={{ minWidth: 0, flex: 1 }}>
                            <ArrowRight className="w-3 h-3" style={{ color: '#525252', flexShrink: 0 }} />
                            <span className="text-sm font-medium truncate">{related.title}</span>
                          </div>
                        </div>
                        <StrengthBar strength={related.strength} />
                        <div className="flex-gap mt-2" style={{ flexWrap: 'wrap' }}>
                          {related.reasons.map((reason, idx) => (
                            <Tag key={idx} type="cyan" size="sm">
                              {reason}
                            </Tag>
                          ))}
                        </div>
                        {related.handle && (
                          <div className="text-xs text-secondary mt-1">/products/{related.handle}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Tile>
        ))}
        {filtered.length === 0 && (
          <Tile>
            <div className="empty-state">
              <GitBranch />
              <p className="text-sm text-secondary">No interlinking suggestions found matching your filters.</p>
            </div>
          </Tile>
        )}
      </div>
    </div>
  );
}

function ExportTab() {
  const { toast } = useToast();
  const [downloading, setDownloading] = useState(false);
  const { quickTest } = useContext(QuickTestContext);

  const handleExport = async () => {
    setDownloading(true);
    try {
      const exportUrl = quickTest ? `/api/seo-tools/export?limit=${QUICK_TEST_LIMIT}` : "/api/seo-tools/export";
      const response = await fetch(exportUrl);
      if (!response.ok) throw new Error("Export failed");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `seo-report-${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast({ title: "Export Complete", description: "SEO report downloaded successfully." });
    } catch {
      toast({ title: "Export Failed", description: "Could not generate the report.", variant: "destructive" });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      <Tile>
        <h4 className="section-title">SEO Report Export</h4>
        <p className="section-description">Download a comprehensive CSV report of all product SEO scores and metrics.</p>
        <div className="space-y-4">
          <div className="text-sm">
            <div className="font-medium mb-2">Report includes:</div>
            <ul style={{ listStyle: 'none', padding: 0 }}>
              <li className="flex-gap mb-1"><CheckCircle className="w-3 h-3" style={{ color: '#0e6027' }} /> SEO grade and score per product (A-F)</li>
              <li className="flex-gap mb-1"><CheckCircle className="w-3 h-3" style={{ color: '#0e6027' }} /> Title, description, image, handle, and content scores</li>
              <li className="flex-gap mb-1"><CheckCircle className="w-3 h-3" style={{ color: '#0e6027' }} /> Product metadata (handle, vendor, type, price, status)</li>
              <li className="flex-gap mb-1"><CheckCircle className="w-3 h-3" style={{ color: '#0e6027' }} /> Image and alt text status</li>
              <li className="flex-gap mb-1"><CheckCircle className="w-3 h-3" style={{ color: '#0e6027' }} /> Top SEO issues per product</li>
            </ul>
          </div>
          <Button
            kind="primary"
            size="md"
            onClick={handleExport}
            disabled={downloading}
            data-testid="button-export-csv"
            renderIcon={() => downloading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          >
            {downloading ? "Generating..." : "Download CSV Report"}
          </Button>
        </div>
      </Tile>
    </div>
  );
}

export default function SeoToolsPage() {
  const [, params] = useRoute("/seo-tools/:tab");
  const [, navigate] = useLocation();
  const tabParam = params?.tab as TabId | undefined;
  const [activeTab, setActiveTab] = useState<TabId>(tabParam && tabs.some(t => t.id === tabParam) ? tabParam : "agent");
  const [quickTest, setQuickTest] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const triggerRefresh = useCallback(() => setRefreshKey(k => k + 1), []);

  useEffect(() => {
    if (tabParam && tabs.some(t => t.id === tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const { data: shop, isLoading: shopLoading } = useQuery<Shop | null>({ queryKey: ["/api/shop"] });

  if (shopLoading) {
    return (
      <div className="space-y-6">
        <SkeletonText heading width="200px" />
        <SkeletonText paragraph lineCount={4} />
      </div>
    );
  }

  if (!shop) {
    return (
      <div className="space-y-6">
        <div className="page-header">
          <div>
            <h1>SEO Tools</h1>
            <p>Advanced SEO analysis and optimization tools</p>
          </div>
        </div>
        <Tile>
          <div className="empty-state">
            <BarChart3 />
            <h3>No Store Connected</h3>
            <p>Connect your Shopify store to use SEO tools.</p>
          </div>
        </Tile>
      </div>
    );
  }

  const tabIndex = tabs.findIndex(t => t.id === activeTab);

  return (
    <div className="space-y-4">
      <div className="page-header">
        <div>
          <h1 data-testid="text-seo-tools-heading">SEO Tools</h1>
          <p>Advanced SEO analysis for ecommerce, dropshipping, and affiliate stores</p>
        </div>
        <Button
          kind={quickTest ? "primary" : "secondary"}
          size="sm"
          onClick={() => setQuickTest(!quickTest)}
          renderIcon={() => <Bot className="w-4 h-4" />}
        >
          {quickTest ? "Quick Test ON (2 Products)" : "Quick Test (2 Products)"}
        </Button>
      </div>

      {quickTest && (
        <Tag type="blue" size="md">Testing with 2 products only — toggle off to see all products</Tag>
      )}

      <RefreshContext.Provider value={{ refreshKey, triggerRefresh }}>
      <QuickTestContext.Provider value={{ quickTest, setQuickTest }}>
        <Tabs
          selectedIndex={tabIndex >= 0 ? tabIndex : 0}
          onChange={({ selectedIndex }: { selectedIndex: number }) => {
            const tab = tabs[selectedIndex];
            if (tab) {
              navigate(`/seo-tools/${tab.id}`);
              setActiveTab(tab.id);
            }
          }}
        >
          <TabList aria-label="SEO Tools tabs" contained>
            {tabs.map(tab => {
              const Icon = tab.icon;
              return (
                <Tab key={tab.id} data-testid={`tab-${tab.id}`}>
                  <span className="flex-gap">
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </span>
                </Tab>
              );
            })}
          </TabList>
          <TabPanels>
            <TabPanel><CleanupTab /></TabPanel>
            <TabPanel><AiAgentTab /></TabPanel>
            <TabPanel><AuditTab /></TabPanel>
            <TabPanel><ScoresTab /></TabPanel>
            <TabPanel><KeywordsTab /></TabPanel>
            <TabPanel><ContentCheckTab /></TabPanel>
            <TabPanel><StructuredDataTab /></TabPanel>
            <TabPanel><ImagesTab /></TabPanel>
            <TabPanel><StaleContentTab /></TabPanel>
            <TabPanel><LinksTab /></TabPanel>
            <TabPanel><InterlinkingTab /></TabPanel>
            <TabPanel><ExportTab /></TabPanel>
          </TabPanels>
        </Tabs>
      </QuickTestContext.Provider>
      </RefreshContext.Provider>
    </div>
  );
}
