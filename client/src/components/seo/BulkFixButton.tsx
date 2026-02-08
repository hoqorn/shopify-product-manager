import { useState, useCallback, useRef, useEffect, useContext } from "react";
import { Button, ProgressBar, Toggle } from "@carbon/react";
import { Wand2, Loader2, Square, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { RefreshContext } from "@/hooks/use-seo-context";
import { queryClient } from "@/lib/queryClient";
import type { LogEntry } from "./shared";

export default function BulkFixButton({ productIds, label = "AI Bulk Fix All", description }: {
  productIds: string[];
  label?: string;
  description?: string;
}) {
  const { toast } = useToast();
  const [phase, setPhase] = useState<"idle" | "running" | "done" | "error">("idle");
  const [progress, setProgress] = useState({ current: 0, total: 0, batch: 0, totalBatches: 0 });
  const [progressLog, setProgressLog] = useState<LogEntry[]>([]);
  const [showPanel, setShowPanel] = useState(false);
  const [dryRun, setDryRun] = useState(true);
  const logContainerRef = useRef<HTMLDivElement>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const jobIdRef = useRef<string | null>(null);
  const lastLogCountRef = useRef(0);
  const { triggerRefresh } = useContext(RefreshContext);

  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [progressLog]);

  const stopPolling = useCallback(() => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  }, []);

  const pollJob = useCallback((jobId: string) => {
    stopPolling();
    lastLogCountRef.current = 0;

    const poll = async () => {
      try {
        const res = await fetch(`/api/jobs/${jobId}`);
        if (!res.ok) return;
        const job = await res.json();
        if (!job) return;

        const p = job.progress || {};
        setProgress({
          current: p.current || 0,
          total: p.total || 0,
          batch: p.batch || 0,
          totalBatches: p.totalBatches || 0,
        });

        const logs = Array.isArray(job.logs) ? job.logs : [];
        if (logs.length > lastLogCountRef.current) {
          const newLogs = logs.slice(lastLogCountRef.current);
          setProgressLog(prev => [
            ...prev,
            ...newLogs.map((log: any) => ({
              message: log.message,
              type: log.type,
              timestamp: new Date(log.timestamp),
            })),
          ]);
          lastLogCountRef.current = logs.length;
        }

        if (job.status === "complete" || job.status === "error" || job.status === "stopped") {
          stopPolling();
          jobIdRef.current = null;
          setPhase(job.status === "complete" ? "done" : "error");
          triggerRefresh();
          queryClient.invalidateQueries({ queryKey: ["/api/products"] });
          queryClient.invalidateQueries({ queryKey: ["/api/seo"] });
          if (job.status === "complete") {
            toast({ title: "Bulk Fix Complete", description: "AI fixes applied and pushed to Shopify!" });
          } else if (job.status === "error") {
            toast({ title: "Bulk Fix Error", description: job.error || "An error occurred.", variant: "destructive" });
          }
        }
      } catch (err) {
        console.error("Poll error:", err);
      }
    };

    poll();
    pollingRef.current = setInterval(poll, 1500);
  }, [stopPolling, triggerRefresh, toast]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/jobs/active?type=bulk_fix");
        if (cancelled) return;
        const job = await res.json();
        if (job && job.id) {
          setPhase("running");
          setShowPanel(true);
          jobIdRef.current = job.id;
          if (job.logs && job.logs.length > 0) {
            setProgressLog(job.logs.map((log: any) => ({ message: log.message, type: log.type, timestamp: new Date(log.timestamp) })));
            lastLogCountRef.current = job.logs.length;
          }
          pollJob(job.id);
        }
      } catch (err) {
        console.error("Error checking active job:", err);
      }
    })();
    return () => { cancelled = true; stopPolling(); };
  }, []);

  const handleClick = async () => {
    if (productIds.length === 0) {
      toast({ title: "No products to fix", description: "All products look good!", variant: "destructive" });
      return;
    }

    setPhase("running");
    setProgress({ current: 0, total: 0, batch: 0, totalBatches: 0 });
    setProgressLog([{ message: `Starting AI Bulk Fix${dryRun ? " (Dry Run)" : ""}...`, type: "info", timestamp: new Date() }]);
    setShowPanel(true);
    lastLogCountRef.current = 0;

    try {
      const response = await fetch("/api/seo/bulk-fix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIds, dryRun }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 409 && data.jobId) {
          setProgressLog(prev => [...prev, { message: "Already running, reconnecting...", type: "info" as const, timestamp: new Date() }]);
          jobIdRef.current = data.jobId;
          pollJob(data.jobId);
          return;
        }
        throw new Error(data.error || "Failed to start bulk fix");
      }

      setProgressLog(prev => [...prev, { message: `Processing ${productIds.length} product(s) with One-Go Pipeline (max 4 attempts each)...`, type: "info" as const, timestamp: new Date() }]);
      jobIdRef.current = data.jobId;
      pollJob(data.jobId);
    } catch (error: any) {
      setProgressLog(prev => [...prev, { message: `Error: ${error.message}`, type: "error" as const, timestamp: new Date() }]);
      toast({ title: "Bulk Fix Failed", description: error.message || "Failed to start.", variant: "destructive" });
      setPhase("error");
    }
  };

  const handleStop = async () => {
    if (jobIdRef.current) {
      await fetch(`/api/jobs/${jobIdRef.current}/stop`, { method: "POST" });
      setProgressLog(prev => [...prev, { message: "Stopping...", type: "info" as const, timestamp: new Date() }]);
    }
  };

  const handleDismiss = () => {
    setShowPanel(false);
    setPhase("idle");
    setProgressLog([]);
  };

  useEffect(() => {
    return () => { stopPolling(); };
  }, [stopPolling]);

  const isRunning = phase === "running";
  const isDone = phase === "done";
  const isDisabled = isRunning || productIds.length === 0;

  return (
    <div style={{ width: '100%' }}>
      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', alignItems: 'center' }}>
        {!isRunning && !isDone && (
          <Toggle
            id="bulk-dry-run-toggle"
            labelText=""
            labelA="Live"
            labelB="Dry Run"
            toggled={dryRun}
            onToggle={(checked: boolean) => setDryRun(checked)}
            size="sm"
          />
        )}
        {isDone ? (
          <Button
            kind="primary"
            size="sm"
            onClick={handleDismiss}
            renderIcon={() => <CheckCircle className="w-4 h-4" />}
            style={{ background: '#0e6027' }}
          >
            Done! Fixes processed
          </Button>
        ) : (
          <>
            <Button
              kind="primary"
              size="sm"
              onClick={handleClick}
              disabled={isDisabled}
              renderIcon={() => isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
            >
              {isRunning
                ? progress.total > 0
                  ? `Fixing ${progress.current}/${progress.total}...`
                  : "Starting..."
                : `${label} (${productIds.length})`}
            </Button>
            {isRunning && (
              <Button kind="danger--tertiary" size="sm" onClick={handleStop}>
                Stop
              </Button>
            )}
          </>
        )}
      </div>

      {showPanel && (
        <div style={{ marginTop: '0.75rem', border: '1px solid var(--cds-border-subtle)', borderRadius: '4px', padding: '0.75rem', background: 'var(--cds-layer-02)' }}>
          <div style={{ marginBottom: '0.5rem' }}>
            <div className="text-sm font-medium flex-gap">
              {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" style={{ color: '#0e6027' }} />}
              {isRunning
                ? progress.total > 0
                  ? `Processing ${progress.current} of ${progress.total} products (One-Go Pipeline)...`
                  : "Connecting to AI..."
                : "Pipeline complete!"}
            </div>
          </div>
          {progress.total > 0 && (
            <ProgressBar
              value={progress.total > 0 ? (progress.current / progress.total) * 100 : 0}
              label={`${progress.current} / ${progress.total} products`}
            />
          )}
          <div
            ref={logContainerRef}
            className="progress-log"
            style={{ marginTop: '0.5rem', maxHeight: '200px', overflowY: 'auto', fontSize: '0.75rem', fontFamily: 'var(--cds-font-family-mono, monospace)' }}
          >
            {progressLog.map((entry, index) => (
              <div key={index} style={{
                padding: '2px 4px',
                color: entry.type === 'error' ? '#da1e28' : entry.type === 'success' ? '#0e6027' : 'inherit',
                borderLeft: entry.type === 'success' ? '2px solid #0e6027' : entry.type === 'error' ? '2px solid #da1e28' : '2px solid transparent',
                paddingLeft: '6px',
              }}>
                <span style={{ opacity: 0.4, marginRight: '0.5rem' }}>{entry.timestamp.toLocaleTimeString()}</span>
                {entry.message}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
