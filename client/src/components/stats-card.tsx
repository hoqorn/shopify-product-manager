import { Tile } from '@carbon/react';
import { type LucideIcon } from "lucide-react";

interface StatsCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: number;
    isPositive: boolean;
  };
}

export function StatsCard({ title, value, subtitle, icon: Icon, trend }: StatsCardProps) {
  return (
    <Tile className="stat-tile">
      <div>
        <div className="stat-label">{title}</div>
        <div className="stat-value">{value}</div>
        {subtitle && (
          <div className="stat-subtitle">{subtitle}</div>
        )}
        {trend && (
          <span
            style={{
              fontSize: '0.875rem',
              fontWeight: 500,
              color: trend.isPositive ? 'var(--cds-support-success)' : 'var(--cds-support-error)',
            }}
          >
            {trend.isPositive ? "+" : ""}{trend.value}% from last sync
          </span>
        )}
      </div>
      <div className="stat-icon">
        <Icon size={24} style={{ color: 'var(--cds-interactive)' }} />
      </div>
    </Tile>
  );
}
