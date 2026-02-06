import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Search, AlertTriangle, AlertCircle, Info, RefreshCw, CheckCircle, Filter, Wand2, Loader2, Square, CheckSquare } from "lucide-react";
import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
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

  // Auto-scroll log to bottom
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

  // Cleanup polling on unmount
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
      
      // Update progress state
      setBulkFixProgress({
        current: data.current,
        total: data.total,
        status: data.status === "running" ? "Processing..." : data.status,
        batch: data.batch,
        totalBatches: data.totalBatches,
      });

      // Add new log entries
      if (data.logs && data.logs.length > 0) {
        for (const log of data.logs) {
          addLogEntry(log.message, log.type);
        }
        lastLogIndexRef.current = data.lastLogIndex;
      }

      // Update applied fixes
      if (data.appliedFixes && data.appliedFixes.length > 0) {
        setAppliedFixes(data.appliedFixes);
      }

      // Check if complete or error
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
      
      // Start polling for progress every 500ms
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
      pollingRef.current = setInterval(pollProgress, 500);
      
      // Also poll immediately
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
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!shop) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">SEO Audit</h1>
          <p className="text-muted-foreground">Analyze your products for SEO issues</p>
        </div>
        <Card>
          <CardContent className="p-6 text-center">
            <Search className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No Store Connected</h3>
            <p className="text-muted-foreground">
              Connect your Shopify store to run SEO audits on your products.
            </p>
          </CardContent>
        </Card>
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
        return <AlertTriangle className="w-4 h-4 text-destructive" />;
      case "warning":
        return <AlertCircle className="w-4 h-4 text-yellow-500" />;
      case "info":
        return <Info className="w-4 h-4 text-blue-500" />;
      default:
        return null;
    }
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case "critical":
        return <Badge variant="destructive">Critical</Badge>;
      case "warning":
        return <Badge className="bg-yellow-500 hover:bg-yellow-600">Warning</Badge>;
      case "info":
        return <Badge variant="secondary">Info</Badge>;
      default:
        return <Badge variant="outline">{severity}</Badge>;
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">SEO Audit</h1>
          <p className="text-muted-foreground">
            Analyze your products for SEO issues and recommendations
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => runBulkFix()}
            disabled={bulkFixing || !filteredIssues?.length}
            variant="outline"
            data-testid="button-bulk-fix"
          >
            {bulkFixing ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Wand2 className="w-4 h-4 mr-2" />
            )}
            {bulkFixing ? "Generating..." : "AI Bulk Fix"}
          </Button>
          {bulkFixing && (
            <Button
              onClick={stopBulkFix}
              variant="destructive"
              data-testid="button-stop-bulk-fix"
            >
              <Square className="w-4 h-4 mr-2" />
              Stop
            </Button>
          )}
          <Button
            onClick={() => runAuditMutation.mutate()}
            disabled={runAuditMutation.isPending}
            data-testid="button-run-audit"
          >
            <RefreshCw
              className={`w-4 h-4 mr-2 ${runAuditMutation.isPending ? "animate-spin" : ""}`}
            />
            {runAuditMutation.isPending ? "Running Audit..." : "Run Audit"}
          </Button>
        </div>
      </div>

      {audit && (
        <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Products Analyzed</CardDescription>
              <CardTitle className="text-2xl">{liveStats.totalProducts}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Critical Issues</CardDescription>
              <CardTitle className="text-2xl text-destructive">
                {liveStats.criticalCount}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Warnings</CardDescription>
              <CardTitle className="text-2xl text-yellow-500">
                {liveStats.warningCount}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Info</CardDescription>
              <CardTitle className="text-2xl text-blue-500">
                {liveStats.infoCount}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>
      )}

      {showFixes && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wand2 className="w-5 h-5" />
              AI Bulk Fix Progress
            </CardTitle>
            <CardDescription>
              {bulkFixing
                ? `Processing batch ${bulkFixProgress.batch}/${bulkFixProgress.totalBatches} • ${bulkFixProgress.current}/${bulkFixProgress.total} products`
                : `${appliedFixes.length} products fixed and saved to Shopify!`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Progress bar */}
            <div className="space-y-2">
              <Progress
                value={
                  bulkFixProgress.total > 0
                    ? (bulkFixProgress.current / bulkFixProgress.total) * 100
                    : 0
                }
                className="h-2"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{bulkFixProgress.current} / {bulkFixProgress.total} products</span>
                {bulkFixProgress.totalBatches > 0 && (
                  <span>Batch {bulkFixProgress.batch} of {bulkFixProgress.totalBatches}</span>
                )}
              </div>
            </div>

            {/* Real-time progress log */}
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Progress Log</h4>
              <div 
                ref={logContainerRef}
                className="bg-muted/50 rounded-lg p-3 h-[300px] overflow-y-auto font-mono text-xs space-y-1"
                data-testid="progress-log"
              >
                {progressLog.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">
                    {bulkFixing ? "Starting..." : "Click 'AI Bulk Fix' to begin"}
                  </p>
                ) : (
                  progressLog.map((entry, index) => (
                    <div 
                      key={index} 
                      className={`py-0.5 ${
                        entry.type === "success" ? "text-green-600 dark:text-green-400" :
                        entry.type === "error" ? "text-red-600 dark:text-red-400" :
                        entry.type === "batch" ? "text-primary font-medium" :
                        "text-muted-foreground"
                      }`}
                    >
                      <span className="opacity-50 mr-2">
                        {entry.timestamp.toLocaleTimeString()}
                      </span>
                      {entry.message}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Summary of applied fixes */}
            {appliedFixes.length > 0 && !bulkFixing && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                  Fixed Products ({appliedFixes.length})
                </h4>
                <div className="grid gap-2 max-h-[200px] overflow-y-auto">
                  {appliedFixes.slice(0, 20).map((fix, index) => (
                    <div
                      key={index}
                      className="p-2 border rounded text-xs flex items-center justify-between gap-2"
                      data-testid={`applied-fix-${index}`}
                    >
                      <span className="font-medium truncate">{fix.product}</span>
                      <div className="flex gap-1 shrink-0">
                        <Badge variant="outline" className="text-[10px]">Title</Badge>
                        <Badge variant="outline" className="text-[10px]">Handle</Badge>
                        <Badge variant="outline" className="text-[10px]">Alt</Badge>
                        {fix.fixes.imageFilename && (
                          <Badge variant="outline" className="text-[10px]">File</Badge>
                        )}
                      </div>
                    </div>
                  ))}
                  {appliedFixes.length > 20 && (
                    <p className="text-muted-foreground text-center text-xs py-1">
                      +{appliedFixes.length - 20} more products fixed
                    </p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="w-5 h-5" />
            Filter Issues
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <Input
                placeholder="Search issues..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                data-testid="input-search-issues"
              />
            </div>
            <Select value={severityFilter} onValueChange={setSeverityFilter}>
              <SelectTrigger className="w-[150px]" data-testid="select-severity">
                <SelectValue placeholder="Severity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Severities</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="warning">Warning</SelectItem>
                <SelectItem value="info">Info</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[180px]" data-testid="select-type">
                <SelectValue placeholder="Issue Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {issueTypes.map((type) => (
                  <SelectItem key={type} value={type}>
                    {formatIssueType(type)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <CardTitle>
                Issues Found ({filteredIssues?.length || 0})
              </CardTitle>
              <CardDescription>
                {selectedIssueIds.size > 0
                  ? `${selectedIssueIds.size} issue${selectedIssueIds.size !== 1 ? 's' : ''} selected (${selectedProductIds.length} product${selectedProductIds.length !== 1 ? 's' : ''})`
                  : "Select issues to fix or resolve them in bulk"}
              </CardDescription>
            </div>
            {selectedIssueIds.size > 0 && (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleResolveSelected}
                  disabled={resolveIssueMutation.isPending}
                  data-testid="button-resolve-selected"
                >
                  <CheckCircle className="w-4 h-4 mr-1" />
                  Resolve Selected
                </Button>
                <Button
                  size="sm"
                  onClick={handleFixSelected}
                  disabled={bulkFixing}
                  data-testid="button-fix-selected"
                >
                  <Wand2 className="w-4 h-4 mr-1" />
                  Fix Selected ({selectedProductIds.length})
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {issuesLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : filteredIssues && filteredIssues.length > 0 ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 pb-2 border-b">
                <Checkbox
                  checked={filteredIssues.length > 0 && selectedIssueIds.size === filteredIssues.length}
                  onCheckedChange={toggleSelectAll}
                  data-testid="checkbox-select-all"
                />
                <span className="text-sm text-muted-foreground">
                  Select All ({filteredIssues.length})
                </span>
              </div>
              {filteredIssues.map((issue) => (
                <div
                  key={issue.id}
                  className={`p-4 border rounded-md hover-elevate ${selectedIssueIds.has(issue.id) ? "border-primary bg-primary/5" : ""}`}
                  data-testid={`issue-${issue.id}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <Checkbox
                        checked={selectedIssueIds.has(issue.id)}
                        onCheckedChange={() => toggleIssueSelection(issue.id)}
                        className="mt-1"
                        data-testid={`checkbox-issue-${issue.id}`}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          {getSeverityIcon(issue.severity)}
                          <span className="font-medium truncate">
                            {issue.resourceTitle || "Unknown Product"}
                          </span>
                          {getSeverityBadge(issue.severity)}
                          <Badge variant="outline">
                            {formatIssueType(issue.issueType)}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">
                          {issue.message}
                        </p>
                        {issue.currentValue && (
                          <div className="text-xs bg-muted p-2 rounded-md mb-2 overflow-hidden">
                            <span className="font-medium">Current: </span>
                            <span className="break-all">{issue.currentValue}</span>
                          </div>
                        )}
                        {issue.recommendation && (
                          <div className="text-xs text-primary">
                            <span className="font-medium">Recommendation: </span>
                            {issue.recommendation}
                          </div>
                        )}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => resolveIssueMutation.mutate(issue.id)}
                      disabled={resolveIssueMutation.isPending}
                      data-testid={`button-resolve-${issue.id}`}
                    >
                      <CheckCircle className="w-4 h-4 mr-1" />
                      Resolve
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <CheckCircle className="w-12 h-12 mx-auto text-primary mb-4" />
              <h3 className="text-lg font-medium mb-2">
                {issues?.length === 0
                  ? "No Issues Found"
                  : "No Matching Issues"}
              </h3>
              <p className="text-muted-foreground">
                {issues?.length === 0
                  ? "Run an audit to check your products for SEO issues."
                  : "Try adjusting your filters to see more issues."}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
