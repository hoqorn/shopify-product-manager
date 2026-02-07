import { useRef, useCallback, useEffect } from "react";

const MAX_RETRIES = 5;

interface UseSSEJobOptions {
  onUpdate: (data: any) => void;
  onFinished: (status: string) => void;
  onConnectionLost: () => void;
}

export function useSSEJob({ onUpdate, onFinished, onConnectionLost }: UseSSEJobOptions) {
  const eventSourceRef = useRef<EventSource | null>(null);
  const jobIdRef = useRef<string | null>(null);
  const retryCountRef = useRef(0);
  const healthCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);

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
    onFinished(status);
  }, [onFinished, stopHealthCheck]);

  const restoreJobState = useCallback(async (jobId: string) => {
    try {
      const res = await fetch(`/api/jobs/${jobId}`);
      if (!res.ok) return null;
      const job = await res.json();
      if (!job) return null;

      if (job.status === "complete" || job.status === "error" || job.status === "stopped") {
        handleJobFinished(job.status);
        return job;
      }

      return job;
    } catch (err) {
      console.error("Error restoring job state:", err);
      return null;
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
          onUpdate(data);
        }

        if (data.type === "done") {
          handleJobFinished(data.status);
        }

        if (data.type === "error") {
          handleJobFinished("error");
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
        onConnectionLost();
      }
    };
  }, [onUpdate, handleJobFinished, startHealthCheck, stopHealthCheck, restoreJobState, onConnectionLost]);

  const disconnect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    jobIdRef.current = null;
    retryCountRef.current = 0;
    stopHealthCheck();
  }, [stopHealthCheck]);

  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      stopHealthCheck();
    };
  }, [stopHealthCheck]);

  return { connectToJob, restoreJobState, disconnect, jobIdRef };
}
