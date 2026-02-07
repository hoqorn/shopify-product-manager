import { Tile, Tag, ProgressBar } from "@carbon/react";
import { AlertTriangle } from "lucide-react";

export interface AppliedFix {
  product: string;
  fixes: {
    title: string;
    handle: string;
    imageAlt: string;
    imageFilename: string | null;
  };
}

export interface LogEntry {
  message: string;
  type: "info" | "success" | "error" | "batch";
  timestamp: Date;
}

export interface AgentReport {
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

export function GradeBadge({ grade }: { grade: string }) {
  return (
    <span className={`seo-grade grade-${grade}`} data-testid={`badge-grade-${grade}`}>
      {grade}
    </span>
  );
}

export function ScoreBar({ score, label }: { score: number; label: string }) {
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

export function ErrorState({ message }: { message: string }) {
  return (
    <Tile>
      <div className="empty-state">
        <AlertTriangle style={{ color: '#da1e28' }} />
        <p className="text-sm text-secondary">{message}</p>
      </div>
    </Tile>
  );
}

export function StrengthBar({ strength }: { strength: number }) {
  return (
    <div className="flex-gap" style={{ gap: '0.5rem' }}>
      <div style={{ flex: 1 }}>
        <ProgressBar value={strength} label="Strength" hideLabel size="small" />
      </div>
      <span className="text-xs text-secondary" style={{ width: '32px', textAlign: 'right', flexShrink: 0 }}>{strength}%</span>
    </div>
  );
}

export function getGradeColor(grade: string) {
  switch (grade) {
    case "A": return "#0e6027";
    case "B": return "#0043ce";
    case "C": return "#8e6a00";
    case "D": return "#ba4e00";
    case "F": return "#da1e28";
    default: return "#525252";
  }
}

export function getLogColor(level: string) {
  switch (level) {
    case "success": return "#42be65";
    case "error": return "#da1e28";
    case "batch": return "#4589ff";
    case "warning": return "#f1c21b";
    default: return "#c6c6c6";
  }
}
