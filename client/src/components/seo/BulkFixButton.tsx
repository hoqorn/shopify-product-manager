import { useState, useCallback, useRef, useEffect, useContext } from "react";
import { Button, ProgressBar } from "@carbon/react";
import { Wand2, Loader2, Square, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { RefreshContext } from "@/hooks/use-seo-context";
import type { AppliedFix, LogEntry } from "./shared";

export default function BulkFixButton({ productIds, label = "AI Bulk Fix All", description }: {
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

  const handleJobComplete = useCallback((status: string, job?: any) => {
    stopPolling();
    setBulkFixing(false);
    jobIdRef.current = null;

    if (job?.result?.appliedFixes) {
      setAppliedFixes(job.result.appliedFixes);
    }

    if (job?.logs) {
      const logs = Array.isArray(job.logs) ? job.logs : [];
      setProgressLog(logs.map((log: any) => ({
        message: log.message,
        type: log.type,
        timestamp: new Date(log.timestamp),
      })));
    }

    const p = job?.progress || {};
    setBulkFixProgress(prev => ({
      current: p.current || prev.current || p.total || 0,
      total: p.total || prev.total || 0,
      status: status === "complete" ? "Done!" : status,
      batch: p.totalBatches || prev.totalBatches || 0,
      totalBatches: p.totalBatches || prev.totalBatches || 0,
    }));

    triggerRefresh();

    if (status === "complete") {
      toast({ title: "Bulk Fix Complete", description: "AI fixes have been applied and pushed to Shopify!" });
    } else if (status === "stopped") {
      toast({ title: "Bulk Fix Stopped", description: "Bulk fix was stopped." });
    } else if (status === "error") {
      toast({ title: "Bulk Fix Error", description: job?.error || "An error occurred during bulk fix.", variant: "destructive" });
    }
  }, [toast, triggerRefresh, stopPolling]);

  const pollJob = useCallback((jobId: string) => {
    stopPolling();
    lastLogCountRef.current = 0;

    pollingRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/jobs/${jobId}`);
        if (!res.ok) return;
        const job = await res.json();
        if (!job) return;

        const p = job.progress || {};
        setBulkFixProgress({
          current: p.current || 0,
          total: p.total || 0,
          status: job.status === "running" ? "Processing..." : job.status,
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

        if (p.appliedFixes && p.appliedFixes.length > 0) {
          setAppliedFixes(p.appliedFixes);
        }

        if (job.status === "complete" || job.status === "error" || job.status === "stopped") {
          handleJobComplete(job.status, job);
        }
      } catch (err) {
        console.error("Poll error:", err);
      }
    }, 1500);
  }, [stopPolling, handleJobComplete]);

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
          jobIdRef.current = job.id;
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
            lastLogCountRef.current = job.logs.length;
          }
          if (p.appliedFixes) {
            setAppliedFixes(p.appliedFixes);
          }
          pollJob(job.id);
        }
      } catch (err) {
        console.error("Error checking active job:", err);
      }
    })();
    return () => { cancelled = true; stopPolling(); };
  }, [pollJob, stopPolling]);

  const runBulkFix = useCallback(async () => {
    setBulkFixing(true);
    setBulkFixProgress({ current: 0, total: 0, status: "Starting...", batch: 0, totalBatches: 0 });
    setAppliedFixes([]);
    setProgressLog([]);
    setShowProgress(true);
    lastLogCountRef.current = 0;

    try {
      const response = await fetch("/api/seo/bulk-fix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIds }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 409 && data.jobId) {
          setProgressLog(prev => [...prev, { message: "Bulk fix is already running. Connecting...", type: "info" as const, timestamp: new Date() }]);
          jobIdRef.current = data.jobId;
          pollJob(data.jobId);
          return;
        }
        throw new Error(data.error || "Failed to start bulk fix");
      }

      setProgressLog(prev => [...prev, { message: `Started! Processing ${productIds.length} product(s)...`, type: "info" as const, timestamp: new Date() }]);
      jobIdRef.current = data.jobId;
      pollJob(data.jobId);
    } catch (error) {
      setProgressLog(prev => [...prev, { message: "Failed to start AI bulk fix", type: "error" as const, timestamp: new Date() }]);
      toast({ title: "Bulk Fix Failed", description: error instanceof Error ? error.message : "Failed to start. Please try again.", variant: "destructive" });
      setBulkFixing(false);
      setShowProgress(false);
    }
  }, [toast, pollJob, productIds]);

  const stopBulkFix = useCallback(async () => {
    try {
      if (jobIdRef.current) {
        await fetch(`/api/jobs/${jobIdRef.current}/stop`, { method: "POST" });
        setProgressLog(prev => [...prev, { message: "Stopping bulk fix...", type: "info" as const, timestamp: new Date() }]);
      }
    } catch (error) {
      console.error("Error stopping bulk fix:", error);
    }
  }, []);

  useEffect(() => {
    return () => { stopPolling(); };
  }, [stopPolling]);

  const isCompleted = !bulkFixing && showProgress && progressLog.some(l => l.type === "success");

  return (
    <div>
      <div className="flex-gap">
        {isCompleted ? (
          <Button
            kind="primary"
            size="sm"
            onClick={() => { setShowProgress(false); setAppliedFixes([]); setProgressLog([]); }}
            renderIcon={() => <CheckCircle className="w-4 h-4" />}
            style={{ background: '#0e6027' }}
          >
            Done! Fixed successfully
          </Button>
        ) : (
          <Button
            kind="secondary"
            size="sm"
            onClick={runBulkFix}
            disabled={bulkFixing || productIds.length === 0}
            renderIcon={() => bulkFixing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
          >
            {bulkFixing ? `Fixing ${bulkFixProgress.current}/${bulkFixProgress.total}...` : label}
          </Button>
        )}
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
              {bulkFixing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" style={{ color: '#0e6027' }} />}
              {bulkFixing
                ? bulkFixProgress.total > 0
                  ? `Processing ${bulkFixProgress.current}/${bulkFixProgress.total} products`
                  : "Starting..."
                : isCompleted ? "All fixes applied!" : "Finished"}
            </div>
          </div>
          {bulkFixProgress.total > 0 && (
            <ProgressBar
              value={bulkFixProgress.total > 0 ? (bulkFixProgress.current / bulkFixProgress.total) * 100 : 0}
              label={`${bulkFixProgress.current} / ${bulkFixProgress.total} products`}
              helperText={bulkFixProgress.totalBatches > 0 ? `Batch ${bulkFixProgress.batch} of ${bulkFixProgress.totalBatches}` : undefined}
            />
          )}
          <div
            ref={logContainerRef}
            className="progress-log"
            style={{ marginTop: '0.5rem', maxHeight: '200px', overflowY: 'auto' }}
          >
            {progressLog.length === 0 ? (
              <p className="text-secondary text-center text-xs" style={{ padding: '1rem 0' }}>
                {bulkFixing ? "Connecting to AI..." : "No log entries"}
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
        </div>
      )}
    </div>
  );
}
