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
              fontWeight: 600,
              color: trend.isPositive ? '#0e6027' : '#da1e28',
            }}
          >
            {trend.isPositive ? "+" : ""}{trend.value}% from last sync
          </span>
        )}
      </div>
      <div className="stat-icon">
        <Icon size={24} style={{ color: '#0043ce' }} />
      </div>
    </Tile>
  );
}
