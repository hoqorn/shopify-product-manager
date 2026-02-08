import { useState, useCallback, useRef, useEffect, useContext } from "react";
import { Button, ProgressBar } from "@carbon/react";
import { Wand2, Loader2, Square, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useSSEJob } from "@/hooks/use-sse-job";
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
  const { triggerRefresh } = useContext(RefreshContext);

  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [progressLog]);

  const { connectToJob, restoreJobState, disconnect, jobIdRef } = useSSEJob({
    onUpdate: useCallback((data: any) => {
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
    }, []),
    onFinished: useCallback((status: string) => {
      setBulkFixing(false);
      setBulkFixProgress(prev => ({ ...prev, status: status === "complete" ? "Done!" : status }));
      triggerRefresh();
      if (status === "complete") {
        toast({ title: "Bulk Fix Complete", description: "AI fixes have been applied and pushed to Shopify!" });
      } else if (status === "stopped") {
        toast({ title: "Bulk Fix Stopped", description: "Bulk fix was stopped." });
      } else if (status === "error") {
        toast({ title: "Bulk Fix Error", description: "An error occurred during bulk fix.", variant: "destructive" });
      }
    }, [toast, triggerRefresh]),
    onConnectionLost: useCallback(() => {
      setBulkFixing(false);
      toast({ title: "Connection Lost", description: "Lost connection to bulk fix process. You can restart when ready.", variant: "destructive" });
    }, [toast]),
  });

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
          setProgressLog((prev) => [...prev, { message: "Bulk fix is already running. Connecting to progress...", type: "info" as const, timestamp: new Date() }]);
          connectToJob(data.jobId);
          return;
        }
        throw new Error(data.error || "Failed to start bulk fix");
      }

      setProgressLog((prev) => [...prev, { message: "Connected! Waiting for first product...", type: "info" as const, timestamp: new Date() }]);
      connectToJob(data.jobId);
    } catch (error) {
      setProgressLog((prev) => [...prev, { message: "Failed to start AI bulk fix", type: "error" as const, timestamp: new Date() }]);
      toast({ title: "Bulk Fix Failed", description: error instanceof Error ? error.message : "Failed to start. Please try again.", variant: "destructive" });
      setBulkFixing(false);
      setShowProgress(false);
    }
  }, [toast, connectToJob, productIds]);

  const stopBulkFix = useCallback(async () => {
    try {
      if (jobIdRef.current) {
        await fetch(`/api/jobs/${jobIdRef.current}/stop`, { method: "POST" });
        setProgressLog((prev) => [...prev, { message: "Stopping bulk fix...", type: "info" as const, timestamp: new Date() }]);
      }
    } catch (error) {
      console.error("Error stopping bulk fix:", error);
    }
  }, [jobIdRef]);

  const isCompleted = !bulkFixing && showProgress && appliedFixes.length > 0;

  return (
    <div>
      <div className="flex-gap">
        {isCompleted ? (
          <Button
            kind="primary"
            size="sm"
            onClick={() => { setShowProgress(false); setAppliedFixes([]); }}
            renderIcon={() => <CheckCircle className="w-4 h-4" />}
            style={{ background: '#0e6027' }}
          >
            Done! {appliedFixes.length} products fixed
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
