import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Tile, Button, Tag, Checkbox, Dropdown, SkeletonText, Search as CarbonSearch } from "@carbon/react";
import { AlertTriangle, CheckCircle, AlertCircle, Info, Filter, RefreshCw, Wand2 } from "lucide-react";
import { useState, useMemo, useContext } from "react";
import { useToast } from "@/hooks/use-toast";
import { RefreshContext } from "@/hooks/use-seo-context";
import BulkFixButton from "@/components/seo/BulkFixButton";
import type { SeoIssue, SeoAudit } from "@shared/schema";

export default function AuditTab() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [selectedIssueIds, setSelectedIssueIds] = useState<Set<string>>(new Set());

  const { refreshKey } = useContext(RefreshContext);

  const { data: issues, isLoading: issuesLoading } = useQuery<SeoIssue[]>({
    queryKey: [`/api/seo/issues?r=${refreshKey}`],
  });

  const { data: audit } = useQuery<SeoAudit | null>({
    queryKey: [`/api/seo/audit?r=${refreshKey}`],
  });

  const { triggerRefresh: auditTriggerRefresh } = useContext(RefreshContext);

  const runAuditMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/seo/audit"),
    onSuccess: () => {
      auditTriggerRefresh();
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
      auditTriggerRefresh();
      toast({
        title: "Issue Resolved",
        description: "The issue has been marked as resolved.",
      });
    },
  });

  const unresolvedIssues = issues?.filter((issue) => !issue.isResolved) || [];

  const allProductIds = useMemo(() => {
    const ids = new Set<string>();
    for (const issue of unresolvedIssues) {
      if (issue.productId) ids.add(issue.productId);
    }
    return Array.from(ids);
  }, [unresolvedIssues]);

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

  const handleResolveSelected = async () => {
    if (selectedIssueIds.size === 0) return;
    const idsToResolve = Array.from(selectedIssueIds);
    for (const issueId of idsToResolve) {
      await resolveIssueMutation.mutateAsync(issueId);
    }
    setSelectedIssueIds(new Set());
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case "critical":
        return <AlertTriangle className="w-4 h-4" style={{ color: '#da1e28' }} />;
      case "warning":
        return <AlertCircle className="w-4 h-4" style={{ color: '#8e6a00' }} />;
      case "info":
        return <Info className="w-4 h-4" style={{ color: '#0043ce' }} />;
      default:
        return null;
    }
  };

  const getSeverityTag = (severity: string) => {
    switch (severity) {
      case "critical":
        return <Tag type="red" size="sm">Critical</Tag>;
      case "warning":
        return <Tag type="purple" size="sm">Warning</Tag>;
      case "info":
        return <Tag type="blue" size="sm">Info</Tag>;
      default:
        return <Tag type="cyan" size="sm">{severity}</Tag>;
    }
  };

  const formatIssueType = (type: string) => {
    return type
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const severityItems = [
    { id: "all", text: "All Severities" },
    { id: "critical", text: "Critical" },
    { id: "warning", text: "Warning" },
    { id: "info", text: "Info" },
  ];

  const typeItems = [
    { id: "all", text: "All Types" },
    ...issueTypes.map(type => ({ id: type, text: formatIssueType(type) })),
  ];

  return (
    <div className="space-y-4">
      <div className="flex-between" style={{ justifyContent: 'flex-end' }}>
        <div className="flex-gap" style={{ alignItems: 'flex-start' }}>
          <BulkFixButton productIds={allProductIds} label="AI Bulk Fix All" />
          <Button
            kind="primary"
            size="sm"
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
          <Tile>
            <div className="stat-tile">
              <div>
                <div className="stat-label">Products Analyzed</div>
                <div className="stat-value">{liveStats.totalProducts}</div>
              </div>
            </div>
          </Tile>
          <Tile>
            <div className="stat-tile">
              <div>
                <div className="stat-label">Critical Issues</div>
                <div className="stat-value" style={{ color: '#da1e28' }}>
                  {liveStats.criticalCount}
                </div>
              </div>
            </div>
          </Tile>
          <Tile>
            <div className="stat-tile">
              <div>
                <div className="stat-label">Warnings</div>
                <div className="stat-value" style={{ color: '#8e6a00' }}>
                  {liveStats.warningCount}
                </div>
              </div>
            </div>
          </Tile>
          <Tile>
            <div className="stat-tile">
              <div>
                <div className="stat-label">Info</div>
                <div className="stat-value" style={{ color: '#0043ce' }}>
                  {liveStats.infoCount}
                </div>
              </div>
            </div>
          </Tile>
        </div>
      )}

      <Tile>
        <h4 className="section-title flex-gap mb-3">
          <Filter className="w-5 h-5" />
          Filter Issues
        </h4>
        <div className="flex-gap" style={{ flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ flex: 1, minWidth: '200px' }}>
            <CarbonSearch
              labelText=""
              placeholder="Search issues..."
              value={searchTerm}
              onChange={(e: any) => setSearchTerm(e.target.value)}
              data-testid="input-search-issues"
              size="md"
            />
          </div>
          <div style={{ width: '180px' }}>
            <Dropdown
              id="severity-filter"
              label="Severity"
              titleText=""
              items={severityItems}
              itemToString={(item: any) => item?.text || ''}
              selectedItem={severityItems.find(i => i.id === severityFilter) || severityItems[0]}
              onChange={({ selectedItem }: any) => setSeverityFilter(selectedItem?.id || "all")}
              data-testid="select-severity"
              size="md"
            />
          </div>
          <div style={{ width: '200px' }}>
            <Dropdown
              id="type-filter"
              label="Issue Type"
              titleText=""
              items={typeItems}
              itemToString={(item: any) => item?.text || ''}
              selectedItem={typeItems.find(i => i.id === typeFilter) || typeItems[0]}
              onChange={({ selectedItem }: any) => setTypeFilter(selectedItem?.id || "all")}
              data-testid="select-type"
              size="md"
            />
          </div>
        </div>
      </Tile>

      <Tile>
        <div className="flex-between mb-3">
          <div>
            <h4 className="section-title">
              Issues Found ({filteredIssues?.length || 0})
            </h4>
            <p className="text-secondary text-sm">
              {selectedIssueIds.size > 0
                ? `${selectedIssueIds.size} issue${selectedIssueIds.size !== 1 ? 's' : ''} selected (${selectedProductIds.length} product${selectedProductIds.length !== 1 ? 's' : ''})`
                : "Select issues to fix or resolve them in bulk"}
            </p>
          </div>
          {selectedIssueIds.size > 0 && (
            <div className="flex-gap" style={{ alignItems: 'flex-start' }}>
              <Button
                kind="secondary"
                size="sm"
                onClick={handleResolveSelected}
                disabled={resolveIssueMutation.isPending}
                data-testid="button-resolve-selected"
                renderIcon={() => <CheckCircle className="w-4 h-4" />}
              >
                Resolve Selected
              </Button>
              <BulkFixButton productIds={selectedProductIds} label={`Fix Selected (${selectedProductIds.length})`} />
            </div>
          )}
        </div>

        {issuesLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <SkeletonText key={i} paragraph lineCount={3} />
            ))}
          </div>
        ) : filteredIssues && filteredIssues.length > 0 ? (
          <div className="space-y-4">
            <div className="flex-gap" style={{ paddingBottom: '0.5rem', borderBottom: '1px solid var(--cds-border-subtle)' }}>
              <Checkbox
                id="select-all-issues"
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
                  border: `1px solid ${selectedIssueIds.has(issue.id) ? '#0043ce' : 'var(--cds-border-subtle)'}`,
                  borderRadius: '4px',
                  background: selectedIssueIds.has(issue.id) ? 'var(--cds-layer-selected)' : undefined,
                }}
                data-testid={`issue-${issue.id}`}
              >
                <div className="flex-between" style={{ alignItems: 'flex-start' }}>
                  <div className="flex-gap" style={{ alignItems: 'flex-start', flex: 1, minWidth: 0 }}>
                    <Checkbox
                      id={`issue-checkbox-${issue.id}`}
                      labelText=""
                      checked={selectedIssueIds.has(issue.id)}
                      onChange={() => toggleIssueSelection(issue.id)}
                      data-testid={`checkbox-issue-${issue.id}`}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="flex-gap" style={{ flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                        {getSeverityIcon(issue.severity)}
                        <span className="font-medium truncate">
                          {issue.resourceTitle || "Unknown Product"}
                        </span>
                        {getSeverityTag(issue.severity)}
                        <Tag type="cyan" size="sm">
                          {formatIssueType(issue.issueType)}
                        </Tag>
                      </div>
                      <p className="text-secondary text-sm mb-2">
                        {issue.message}
                      </p>
                      {issue.currentValue && (
                        <div style={{ fontSize: '0.75rem', background: 'var(--cds-layer-02)', padding: '0.5rem', borderRadius: '4px', marginBottom: '0.5rem', overflow: 'hidden' }}>
                          <span className="font-medium">Current: </span>
                          <span style={{ wordBreak: 'break-all' }}>{issue.currentValue}</span>
                        </div>
                      )}
                      {issue.recommendation && (
                        <div style={{ fontSize: '0.75rem', color: '#0043ce' }}>
                          <span className="font-medium">Recommendation: </span>
                          {issue.recommendation}
                        </div>
                      )}
                    </div>
                  </div>
                  <Button
                    kind="ghost"
                    size="sm"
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
            <CheckCircle />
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
