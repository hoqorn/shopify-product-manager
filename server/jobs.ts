import { db } from "./storage";
import { backgroundJobs } from "@shared/schema";
import { eq, and, inArray } from "drizzle-orm";

const activeJobStatuses = ["running", "analyzing", "generating", "applying"];

export async function createJob(jobType: string): Promise<string> {
  const [job] = await db.insert(backgroundJobs).values({
    jobType,
    status: "running",
    progress: "{}",
    logs: "[]",
  }).returning();
  return job.id;
}

export async function updateJobProgress(jobId: string, progress: object): Promise<void> {
  await db.update(backgroundJobs)
    .set({ progress: JSON.stringify(progress), updatedAt: new Date() })
    .where(eq(backgroundJobs.id, jobId));
}

export async function updateJobStatus(jobId: string, status: string): Promise<void> {
  await db.update(backgroundJobs)
    .set({ status, updatedAt: new Date() })
    .where(eq(backgroundJobs.id, jobId));
}

export async function addJobLog(jobId: string, message: string, type: string): Promise<void> {
  const [job] = await db.select({ logs: backgroundJobs.logs })
    .from(backgroundJobs)
    .where(eq(backgroundJobs.id, jobId));
  if (!job) return;

  const logs = JSON.parse(job.logs);
  logs.push({ message, type, timestamp: Date.now() });
  await db.update(backgroundJobs)
    .set({ logs: JSON.stringify(logs), updatedAt: new Date() })
    .where(eq(backgroundJobs.id, jobId));
}

export async function addJobLogs(jobId: string, entries: Array<{ message: string; type: string }>): Promise<void> {
  if (entries.length === 0) return;
  const [job] = await db.select({ logs: backgroundJobs.logs })
    .from(backgroundJobs)
    .where(eq(backgroundJobs.id, jobId));
  if (!job) return;

  const logs = JSON.parse(job.logs);
  for (const entry of entries) {
    logs.push({ message: entry.message, type: entry.type, timestamp: Date.now() });
  }
  await db.update(backgroundJobs)
    .set({ logs: JSON.stringify(logs), updatedAt: new Date() })
    .where(eq(backgroundJobs.id, jobId));
}

export async function completeJob(jobId: string, result?: object, error?: string): Promise<void> {
  await db.update(backgroundJobs)
    .set({
      status: error ? "error" : "complete",
      result: result ? JSON.stringify(result) : null,
      error: error || null,
      updatedAt: new Date(),
    })
    .where(eq(backgroundJobs.id, jobId));
}

export async function getActiveJob(jobType: string): Promise<any | null> {
  const [job] = await db.select()
    .from(backgroundJobs)
    .where(
      and(
        eq(backgroundJobs.jobType, jobType),
        inArray(backgroundJobs.status, activeJobStatuses)
      )
    );
  if (!job) return null;
  return {
    ...job,
    progress: JSON.parse(job.progress),
    logs: JSON.parse(job.logs),
    result: job.result ? JSON.parse(job.result) : null,
  };
}

export async function getJob(jobId: string): Promise<any | null> {
  const [job] = await db.select()
    .from(backgroundJobs)
    .where(eq(backgroundJobs.id, jobId));
  if (!job) return null;
  return {
    ...job,
    progress: JSON.parse(job.progress),
    logs: JSON.parse(job.logs),
    result: job.result ? JSON.parse(job.result) : null,
  };
}

export async function getJobRaw(jobId: string): Promise<any | null> {
  const [job] = await db.select()
    .from(backgroundJobs)
    .where(eq(backgroundJobs.id, jobId));
  return job || null;
}

export async function getJobStatus(jobId: string): Promise<string | null> {
  const [job] = await db.select({ status: backgroundJobs.status })
    .from(backgroundJobs)
    .where(eq(backgroundJobs.id, jobId));
  return job?.status || null;
}

export async function stopJob(jobId: string): Promise<boolean> {
  const status = await getJobStatus(jobId);
  if (!status || !activeJobStatuses.includes(status)) return false;
  await db.update(backgroundJobs)
    .set({ status: "stopped", updatedAt: new Date() })
    .where(eq(backgroundJobs.id, jobId));
  return true;
}

const STALE_JOB_TIMEOUT_MS = 5 * 60 * 1000;

export async function markStaleJobsAsError(jobType: string): Promise<void> {
  const jobs = await db.select()
    .from(backgroundJobs)
    .where(
      and(
        eq(backgroundJobs.jobType, jobType),
        inArray(backgroundJobs.status, activeJobStatuses)
      )
    );

  const now = Date.now();
  for (const job of jobs) {
    const updatedAt = job.updatedAt ? new Date(job.updatedAt).getTime() : 0;
    if (now - updatedAt > STALE_JOB_TIMEOUT_MS) {
      await db.update(backgroundJobs)
        .set({
          status: "error",
          error: "Job timed out - server may have restarted",
          updatedAt: new Date(),
        })
        .where(eq(backgroundJobs.id, job.id));
    }
  }
}
