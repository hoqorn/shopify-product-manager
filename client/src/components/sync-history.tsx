import { CheckCircle2, XCircle, Clock, RefreshCw } from "lucide-react";
import { Tile, Tag } from '@carbon/react';
import { SkeletonText, SkeletonPlaceholder } from '@carbon/react';
import type { SyncLog } from "@shared/schema";

interface SyncHistoryProps {
  logs: SyncLog[];
  isLoading?: boolean;
}

export function SyncHistory({ logs, isLoading }: SyncHistoryProps) {
  const getStatusIcon = (status: string) => {
    switch (status) {
      case "success":
        return <CheckCircle2 size={16} style={{ color: 'var(--cds-support-success)' }} />;
      case "failed":
        return <XCircle size={16} style={{ color: 'var(--cds-support-error)' }} />;
      case "pending":
        return <Clock size={16} style={{ color: 'var(--cds-support-warning)' }} />;
      default:
        return <RefreshCw size={16} className="text-secondary" />;
    }
  };

  const getStatusTag = (status: string) => {
    switch (status) {
      case "success":
        return <Tag type="green" size="sm">Success</Tag>;
      case "failed":
        return <Tag type="red" size="sm">Failed</Tag>;
      case "pending":
        return <Tag type="warm-gray" size="sm">Pending</Tag>;
      default:
        return <Tag type="warm-gray" size="sm">{status}</Tag>;
    }
  };

  const formatDate = (date: Date | string | null) => {
    if (!date) return "N/A";
    return new Date(date).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (isLoading) {
    return (
      <Tile>
        <h4 className="section-title">Sync History</h4>
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="skeleton-row">
              <SkeletonPlaceholder style={{ width: 32, height: 32, borderRadius: '50%' }} />
              <div style={{ flex: 1 }}>
                <SkeletonText heading={false} lineCount={2} width="60%" />
              </div>
            </div>
          ))}
        </div>
      </Tile>
    );
  }

  if (logs.length === 0) {
    return (
      <Tile>
        <h4 className="section-title">Sync History</h4>
        <div className="empty-state">
          <RefreshCw />
          <p className="text-secondary">No sync history yet</p>
        </div>
      </Tile>
    );
  }

  return (
    <Tile>
      <h4 className="section-title">Sync History</h4>
      <div className="space-y-4">
        {logs.map((log) => (
          <div
            key={log.id}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '1rem',
              padding: '0.75rem',
              borderRadius: '4px',
              background: 'var(--cds-layer-01)',
            }}
            data-testid={`sync-log-${log.id}`}
          >
            <div style={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'var(--cds-background)',
            }}>
              {getStatusIcon(log.status)}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
                <span className="font-medium" style={{ textTransform: 'capitalize' }}>
                  {log.syncType.replace("_", " ")}
                </span>
                {getStatusTag(log.status)}
              </div>
              <p className="text-sm text-secondary mt-1">
                {log.message || `${log.productsAffected || 0} products affected`}
              </p>
              <p className="text-xs text-secondary mt-1">
                {formatDate(log.createdAt)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </Tile>
  );
}
