import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Tile, Button, Tag, ProgressBar, SkeletonPlaceholder } from "@carbon/react";
import { TextInput, Select, SelectItem, Checkbox } from "@carbon/react";
import { useToast } from "@/hooks/use-toast";
import { Search, AlertTriangle, AlertCircle, Info, RefreshCw, CheckCircle, Filter, Wand2, Loader2, Square, CheckSquare } from "lucide-react";
import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import type { SeoIssue, SeoAudit, Shop } from "@shared/schema";

interface AppliedFix {
  product: string;
  fixes: {
    title: string;
    handle: string;
    imageAlt: string;
    imageFilename: string | null;
  };
}

interface LogEntry {
  message: string;
  type: "info" | "success" | "error" | "batch";
  timestamp: Date;
}

export default function SeoAuditPage() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [bulkFixing, setBulkFixing] = useState(false);
  const [bulkFixProgress, setBulkFixProgress] = useState({ 
    current: 0, 
    total: 0, 
    status: "",
    batch: 0,
    totalBatches: 0
  });
  const [appliedFixes, setAppliedFixes] = useState<AppliedFix[]>([]);
  const [progressLog, setProgressLog] = useState<LogEntry[]>([]);
  const [showFixes, setShowFixes] = useState(false);
  const [selectedIssueIds, setSelectedIssueIds] = useState<Set<string>>(new Set());
  const logContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [progressLog]);

  const addLogEntry = useCallback((message: string, type: LogEntry["type"]) => {
    setProgressLog((prev) => [...prev, { message, type, timestamp: new Date() }]);
  }, []);

  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const lastLogIndexRef = useRef(0);

  useEffect(() => {
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, []);

  const pollProgress = useCallback(async () => {
    try {
      const response = await fetch(`/api/seo/bulk-fix/progress?lastLogIndex=${lastLogIndexRef.current}`);
      if (!response.ok) return;
      
      const data = await response.json();
      
      setBulkFixProgress({
        current: data.current,
        total: data.total,
        status: data.status === "running" ? "Processing..." : data.status,
        batch: data.batch,
        totalBatches: data.totalBatches,
      });

      if (data.logs && data.logs.length > 0) {
        for (const log of data.logs) {
          addLogEntry(log.message, log.type);
        }
        lastLogIndexRef.current = data.lastLogIndex;
      }

      if (data.appliedFixes && data.appliedFixes.length > 0) {
        setAppliedFixes(data.appliedFixes);
      }

      if (data.status === "complete") {
        if (pollingRef.current) {
          clearInterval(pollingRef.current);
          pollingRef.current = null;
        }
        setBulkFixing(false);
        queryClient.invalidateQueries({ queryKey: ["/api/seo/issues"] });
        queryClient.invalidateQueries({ queryKey: ["/api/products"] });
        toast({
          title: "Bulk Fix Complete",
          description: data.appliedFixes?.length > 0
            ? `Successfully applied AI fixes to ${data.appliedFixes.length} products!`
            : "No products were fixed.",
        });
      } else if (data.status === "stopped") {
        if (pollingRef.current) {
          clearInterval(pollingRef.current);
          pollingRef.current = null;
        }
        setBulkFixing(false);
        queryClient.invalidateQueries({ queryKey: ["/api/seo/issues"] });
        queryClient.invalidateQueries({ queryKey: ["/api/products"] });
        toast({
          title: "Bulk Fix Stopped",
          description: `Stopped after fixing ${data.appliedFixes?.length || 0} products.`,
        });
      } else if (data.status === "error") {
        if (pollingRef.current) {
          clearInterval(pollingRef.current);
          pollingRef.current = null;
        }
        setBulkFixing(false);
        toast({
          title: "Bulk Fix Error",
          description: data.error || "An error occurred.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error polling progress:", error);
    }
  }, [toast, addLogEntry]);

  const runBulkFix = useCallback(async (selectedProductIds?: string[]) => {
    setBulkFixing(true);
    setBulkFixProgress({ current: 0, total: 0, status: "Starting...", batch: 0, totalBatches: 0 });
    setAppliedFixes([]);
    setProgressLog([]);
    setShowFixes(true);
    lastLogIndexRef.current = 0;
    
    addLogEntry("Starting AI Bulk Fix...", "info");

    try {
      const body = selectedProductIds ? JSON.stringify({ productIds: selectedProductIds }) : undefined;
      const response = await fetch("/api/seo/bulk-fix", { 
        method: "POST",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body,
      });
      const data = await response.json();
      
      if (!response.ok) {
        if (response.status === 409) {
          addLogEntry("Bulk fix is already running. Connecting to progress...", "info");
        } else {
          throw new Error(data.error || "Failed to start bulk fix");
        }
      } else {
        addLogEntry("Connected! Waiting for first product...", "info");
      }
      
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
      pollingRef.current = setInterval(pollProgress, 500);
      
      pollProgress();
      
    } catch (error) {
      addLogEntry("Failed to start AI bulk fix", "error");
      toast({
        title: "Bulk Fix Failed",
        description: error instanceof Error ? error.message : "Failed to start. Please try again.",
        variant: "destructive",
      });
      setBulkFixing(false);
    }
  }, [toast, addLogEntry, pollProgress]);

  const stopBulkFix = useCallback(async () => {
    try {
      await fetch("/api/seo/bulk-fix/stop", { method: "POST" });
      addLogEntry("Stopping bulk fix...", "info");
    } catch (error) {
      console.error("Error stopping bulk fix:", error);
    }
  }, [addLogEntry]);

  const { data: shop, isLoading: shopLoading } = useQuery<Shop | null>({
    queryKey: ["/api/shop"],
  });

  const { data: issues, isLoading: issuesLoading } = useQuery<SeoIssue[]>({
    queryKey: ["/api/seo/issues"],
    enabled: !!shop,
  });

  const { data: audit, isLoading: auditLoading } = useQuery<SeoAudit | null>({
    queryKey: ["/api/seo/audit"],
    enabled: !!shop,
  });

  const runAuditMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/seo/audit"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/seo/issues"] });
      queryClient.invalidateQueries({ queryKey: ["/api/seo/audit"] });
      toast({
        title: "Audit Complete",
        description: "SEO audit has been completed successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Audit Failed",
        description: "Failed to run SEO audit. Please try again.",
        variant: "destructive",
      });
    },
  });

  const resolveIssueMutation = useMutation({
    mutationFn: (issueId: string) =>
      apiRequest("POST", `/api/seo/issues/${issueId}/resolve`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/seo/issues"] });
      toast({
        title: "Issue Resolved",
        description: "The issue has been marked as resolved.",
      });
    },
  });

  const unresolvedIssues = issues?.filter((issue) => !issue.isResolved) || [];

  const selectedProductIds = useMemo(() => {
    if (selectedIssueIds.size === 0) return [];
    const productIds = new Set<string>();
    for (const issue of unresolvedIssues) {
      if (selectedIssueIds.has(issue.id) && issue.productId) {
        productIds.add(issue.productId);
      }
    }
    return Array.from(productIds);
  }, [selectedIssueIds, unresolvedIssues]);

  if (shopLoading) {
    return (
      <div className="space-y-6">
        <SkeletonPlaceholder style={{ width: '12rem', height: '2rem' }} />
        <SkeletonPlaceholder style={{ width: '100%', height: '8rem' }} />
      </div>
    );
  }

  if (!shop) {
    return (
      <div className="space-y-6">
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 600 }}>SEO Audit</h1>
          <p className="text-secondary">Analyze your products for SEO issues</p>
        </div>
        <Tile>
          <div className="empty-state">
            <Search />
            <h3>No Store Connected</h3>
            <p>
              Connect your Shopify store to run SEO audits on your products.
            </p>
          </div>
        </Tile>
      </div>
    );
  }

  const toggleIssueSelection = (issueId: string) => {
    setSelectedIssueIds(prev => {
      const next = new Set(prev);
      if (next.has(issueId)) {
        next.delete(issueId);
      } else {
        next.add(issueId);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (!filteredIssues) return;
    if (selectedIssueIds.size === filteredIssues.length) {
      setSelectedIssueIds(new Set());
    } else {
      setSelectedIssueIds(new Set(filteredIssues.map(i => i.id)));
    }
  };

  const handleFixSelected = () => {
    if (selectedProductIds.length === 0) return;
    runBulkFix(selectedProductIds);
    setSelectedIssueIds(new Set());
  };

  const handleResolveSelected = async () => {
    if (selectedIssueIds.size === 0) return;
    const idsToResolve = Array.from(selectedIssueIds);
    for (const issueId of idsToResolve) {
      await resolveIssueMutation.mutateAsync(issueId);
    }
    setSelectedIssueIds(new Set());
  };

  const liveStats = {
    totalProducts: audit?.totalProducts || 0,
    criticalCount: unresolvedIssues.filter((i) => i.severity === "critical").length,
    warningCount: unresolvedIssues.filter((i) => i.severity === "warning").length,
    infoCount: unresolvedIssues.filter((i) => i.severity === "info").length,
  };

  const issueTypes = unresolvedIssues.length > 0
    ? Array.from(new Set(unresolvedIssues.map((i) => i.issueType)))
    : [];

  const filteredIssues = unresolvedIssues.filter((issue) => {
    const matchesSearch =
      issue.resourceTitle?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      issue.message.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSeverity =
      severityFilter === "all" || issue.severity === severityFilter;
    const matchesType = typeFilter === "all" || issue.issueType === typeFilter;
    return matchesSearch && matchesSeverity && matchesType;
  });

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case "critical":
        return <AlertTriangle className="w-4 h-4" style={{ color: 'var(--cds-support-error)' }} />;
      case "warning":
        return <AlertCircle className="w-4 h-4" style={{ color: 'var(--cds-support-warning)' }} />;
      case "info":
        return <Info className="w-4 h-4" style={{ color: 'var(--cds-support-info)' }} />;
      default:
        return null;
    }
  };

  const getSeverityTag = (severity: string) => {
    switch (severity) {
      case "critical":
        return <Tag type="red" size="sm">Critical</Tag>;
      case "warning":
        return <Tag type="warm-gray" size="sm">Warning</Tag>;
      case "info":
        return <Tag type="blue" size="sm">Info</Tag>;
      default:
        return <Tag type="warm-gray" size="sm">{severity}</Tag>;
    }
  };

  const formatIssueType = (type: string) => {
    return type
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1>SEO Audit</h1>
          <p className="text-secondary">
            Analyze your products for SEO issues and recommendations
          </p>
        </div>
        <div className="flex-gap">
          <Button
            kind="secondary"
            onClick={() => runBulkFix()}
            disabled={bulkFixing || !filteredIssues?.length}
            data-testid="button-bulk-fix"
            renderIcon={() => bulkFixing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
          >
            {bulkFixing ? "Generating..." : "AI Bulk Fix"}
          </Button>
          {bulkFixing && (
            <Button
              kind="danger"
              onClick={stopBulkFix}
              data-testid="button-stop-bulk-fix"
              renderIcon={() => <Square className="w-4 h-4" />}
            >
              Stop
            </Button>
          )}
          <Button
            kind="primary"
            onClick={() => runAuditMutation.mutate()}
            disabled={runAuditMutation.isPending}
            data-testid="button-run-audit"
            renderIcon={() => <RefreshCw className={`w-4 h-4 ${runAuditMutation.isPending ? "animate-spin" : ""}`} />}
          >
            {runAuditMutation.isPending ? "Running Audit..." : "Run Audit"}
          </Button>
        </div>
      </div>

      {audit && (
        <div className="stats-grid">
          <Tile className="stat-tile">
            <div>
              <div className="stat-label">Products Analyzed</div>
              <div className="stat-value">{liveStats.totalProducts}</div>
            </div>
          </Tile>
          <Tile className="stat-tile">
            <div>
              <div className="stat-label">Critical Issues</div>
              <div className="stat-value" style={{ color: 'var(--cds-support-error)' }}>
                {liveStats.criticalCount}
              </div>
            </div>
          </Tile>
          <Tile className="stat-tile">
            <div>
              <div className="stat-label">Warnings</div>
              <div className="stat-value" style={{ color: 'var(--cds-support-warning)' }}>
                {liveStats.warningCount}
              </div>
            </div>
          </Tile>
          <Tile className="stat-tile">
            <div>
              <div className="stat-label">Info</div>
              <div className="stat-value" style={{ color: 'var(--cds-support-info)' }}>
                {liveStats.infoCount}
              </div>
            </div>
          </Tile>
        </div>
      )}

      {showFixes && (
        <Tile>
          <div className="flex-gap mb-2">
            <Wand2 className="w-5 h-5" />
            <h4 className="font-semibold">AI Bulk Fix Progress</h4>
          </div>
          <p className="text-secondary text-sm mb-4">
            {bulkFixing
              ? `Processing batch ${bulkFixProgress.batch}/${bulkFixProgress.totalBatches} • ${bulkFixProgress.current}/${bulkFixProgress.total} products`
              : `${appliedFixes.length} products fixed and saved to Shopify!`}
          </p>
          <div className="space-y-4">
            <div>
              <ProgressBar
                label="Bulk fix progress"
                value={
                  bulkFixProgress.total > 0
                    ? (bulkFixProgress.current / bulkFixProgress.total) * 100
                    : 0
                }
                max={100}
                hideLabel
              />
              <div className="flex-between text-xs text-secondary mt-1">
                <span>{bulkFixProgress.current} / {bulkFixProgress.total} products</span>
                {bulkFixProgress.totalBatches > 0 && (
                  <span>Batch {bulkFixProgress.batch} of {bulkFixProgress.totalBatches}</span>
                )}
              </div>
            </div>

            <div>
              <h4 className="text-sm font-medium mb-2">Progress Log</h4>
              <div 
                ref={logContainerRef}
                className="progress-log"
                data-testid="progress-log"
              >
                {progressLog.length === 0 ? (
                  <p className="text-secondary text-center" style={{ paddingTop: '2rem', paddingBottom: '2rem' }}>
                    {bulkFixing ? "Starting..." : "Click 'AI Bulk Fix' to begin"}
                  </p>
                ) : (
                  progressLog.map((entry, index) => (
                    <div 
                      key={index} 
                      className={`progress-log-entry ${entry.type}`}
                    >
                      <span style={{ opacity: 0.5, marginRight: '0.5rem' }}>
                        {entry.timestamp.toLocaleTimeString()}
                      </span>
                      {entry.message}
                    </div>
                  ))
                )}
              </div>
            </div>

            {appliedFixes.length > 0 && !bulkFixing && (
              <div>
                <h4 className="text-sm font-medium flex-gap mb-2">
                  <CheckCircle className="w-4 h-4" style={{ color: 'var(--cds-support-success)' }} />
                  Fixed Products ({appliedFixes.length})
                </h4>
                <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                  {appliedFixes.slice(0, 20).map((fix, index) => (
                    <div
                      key={index}
                      className="flex-between"
                      style={{ padding: '0.5rem', borderBottom: '1px solid var(--cds-border-subtle)' }}
                      data-testid={`applied-fix-${index}`}
                    >
                      <span className="font-medium truncate text-xs">{fix.product}</span>
                      <div className="flex-gap">
                        <Tag type="warm-gray" size="sm">Title</Tag>
                        <Tag type="warm-gray" size="sm">Handle</Tag>
                        <Tag type="warm-gray" size="sm">Alt</Tag>
                        {fix.fixes.imageFilename && (
                          <Tag type="warm-gray" size="sm">File</Tag>
                        )}
                      </div>
                    </div>
                  ))}
                  {appliedFixes.length > 20 && (
                    <p className="text-secondary text-center text-xs" style={{ padding: '0.25rem' }}>
                      +{appliedFixes.length - 20} more products fixed
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </Tile>
      )}

      <Tile>
        <div className="flex-gap mb-3">
          <Filter className="w-5 h-5" />
          <h4 className="font-semibold">Filter Issues</h4>
        </div>
        <div className="flex-gap-lg" style={{ flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '200px' }}>
            <TextInput
              id="search-issues"
              labelText=""
              placeholder="Search issues..."
              value={searchTerm}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
              data-testid="input-search-issues"
            />
          </div>
          <Select
            id="severity-filter"
            labelText=""
            value={severityFilter}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setSeverityFilter(e.target.value)}
            data-testid="select-severity"
            style={{ minWidth: '150px' }}
          >
            <SelectItem value="all" text="All Severities" />
            <SelectItem value="critical" text="Critical" />
            <SelectItem value="warning" text="Warning" />
            <SelectItem value="info" text="Info" />
          </Select>
          <Select
            id="type-filter"
            labelText=""
            value={typeFilter}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setTypeFilter(e.target.value)}
            data-testid="select-type"
            style={{ minWidth: '180px' }}
          >
            <SelectItem value="all" text="All Types" />
            {issueTypes.map((type) => (
              <SelectItem key={type} value={type} text={formatIssueType(type)} />
            ))}
          </Select>
        </div>
      </Tile>

      <Tile>
        <div className="flex-between mb-3">
          <div>
            <h4 className="font-semibold">
              Issues Found ({filteredIssues?.length || 0})
            </h4>
            <p className="text-secondary text-sm mt-1">
              {selectedIssueIds.size > 0
                ? `${selectedIssueIds.size} issue${selectedIssueIds.size !== 1 ? 's' : ''} selected (${selectedProductIds.length} product${selectedProductIds.length !== 1 ? 's' : ''})`
                : "Select issues to fix or resolve them in bulk"}
            </p>
          </div>
          {selectedIssueIds.size > 0 && (
            <div className="flex-gap">
              <Button
                size="sm"
                kind="secondary"
                onClick={handleResolveSelected}
                disabled={resolveIssueMutation.isPending}
                data-testid="button-resolve-selected"
                renderIcon={() => <CheckCircle className="w-4 h-4" />}
              >
                Resolve Selected
              </Button>
              <Button
                size="sm"
                kind="primary"
                onClick={handleFixSelected}
                disabled={bulkFixing}
                data-testid="button-fix-selected"
                renderIcon={() => <Wand2 className="w-4 h-4" />}
              >
                Fix Selected ({selectedProductIds.length})
              </Button>
            </div>
          )}
        </div>

        {issuesLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <SkeletonPlaceholder key={i} style={{ width: '100%', height: '6rem' }} />
            ))}
          </div>
        ) : filteredIssues && filteredIssues.length > 0 ? (
          <div className="space-y-4">
            <div className="flex-gap" style={{ paddingBottom: '0.5rem', borderBottom: '1px solid var(--cds-border-subtle)' }}>
              <Checkbox
                id="select-all"
                labelText={`Select All (${filteredIssues.length})`}
                checked={filteredIssues.length > 0 && selectedIssueIds.size === filteredIssues.length}
                onChange={() => toggleSelectAll()}
                data-testid="checkbox-select-all"
              />
            </div>
            {filteredIssues.map((issue) => (
              <div
                key={issue.id}
                style={{
                  padding: '1rem',
                  border: `1px solid ${selectedIssueIds.has(issue.id) ? 'var(--cds-interactive)' : 'var(--cds-border-subtle)'}`,
                  borderRadius: '4px',
                  background: selectedIssueIds.has(issue.id) ? 'var(--cds-layer-selected)' : 'transparent',
                }}
                data-testid={`issue-${issue.id}`}
              >
                <div className="flex-between">
                  <div className="flex-gap" style={{ alignItems: 'flex-start', flex: 1, minWidth: 0 }}>
                    <Checkbox
                      id={`issue-${issue.id}`}
                      labelText=""
                      checked={selectedIssueIds.has(issue.id)}
                      onChange={() => toggleIssueSelection(issue.id)}
                      data-testid={`checkbox-issue-${issue.id}`}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="flex-gap mb-2" style={{ flexWrap: 'wrap' }}>
                        {getSeverityIcon(issue.severity)}
                        <span className="font-medium truncate">
                          {issue.resourceTitle || "Unknown Product"}
                        </span>
                        {getSeverityTag(issue.severity)}
                        <Tag type="warm-gray" size="sm">
                          {formatIssueType(issue.issueType)}
                        </Tag>
                      </div>
                      <p className="text-sm text-secondary mb-2">
                        {issue.message}
                      </p>
                      {issue.currentValue && (
                        <div className="text-xs mb-2" style={{ background: 'var(--cds-layer-01)', padding: '0.5rem', borderRadius: '4px', overflow: 'hidden' }}>
                          <span className="font-medium">Current: </span>
                          <span style={{ wordBreak: 'break-all' }}>{issue.currentValue}</span>
                        </div>
                      )}
                      {issue.recommendation && (
                        <div className="text-xs" style={{ color: 'var(--cds-interactive)' }}>
                          <span className="font-medium">Recommendation: </span>
                          {issue.recommendation}
                        </div>
                      )}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    kind="ghost"
                    onClick={() => resolveIssueMutation.mutate(issue.id)}
                    disabled={resolveIssueMutation.isPending}
                    data-testid={`button-resolve-${issue.id}`}
                    renderIcon={() => <CheckCircle className="w-4 h-4" />}
                  >
                    Resolve
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <CheckCircle style={{ color: 'var(--cds-interactive)' }} />
            <h3>
              {issues?.length === 0
                ? "No Issues Found"
                : "No Matching Issues"}
            </h3>
            <p>
              {issues?.length === 0
                ? "Run an audit to check your products for SEO issues."
                : "Try adjusting your filters to see more issues."}
            </p>
          </div>
        )}
      </Tile>
    </div>
  );
}
