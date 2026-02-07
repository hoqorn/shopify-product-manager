import { Tile, Button, Tag, ProgressBar } from "@carbon/react";
import { Zap, AlertTriangle, Square, Loader2 } from "lucide-react";
import { useState, useCallback, useRef, useEffect, useContext } from "react";
import { useToast } from "@/hooks/use-toast";
import { getLogColor } from "@/components/seo/shared";
import { RefreshContext } from "@/hooks/use-seo-context";

export default function CleanupTab() {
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
