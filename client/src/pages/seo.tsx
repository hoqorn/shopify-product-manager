import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Search, AlertTriangle, AlertCircle, Info, RefreshCw, CheckCircle, Filter, Wand2, Loader2 } from "lucide-react";
import { useState, useCallback, useRef, useEffect } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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

  const runBulkFix = useCallback(async () => {
    setBulkFixing(true);
    setBulkFixProgress({ current: 0, total: 0, status: "Connecting...", batch: 0, totalBatches: 0 });
    setAppliedFixes([]);
    setProgressLog([]);
    setShowFixes(true);
    
    // Add initial log entry immediately
    addLogEntry("Connecting to AI service...", "info");

    try {
      const response = await fetch("/api/seo/bulk-fix", { 
        method: "POST",
        headers: {
          "Accept": "text/event-stream",
          "Cache-Control": "no-cache",
        },
      });
      
      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }
      
      addLogEntry("Connected! Waiting for first product...", "info");
      
      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let buffer = "";

      // Process stream in real-time
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        // Decode chunk and add to buffer
        const chunk = decoder.decode(value, { stream: true });
        buffer += chunk;
        
        // Process all complete lines immediately
        let newlineIndex;
        while ((newlineIndex = buffer.indexOf("\n")) !== -1) {
          const line = buffer.slice(0, newlineIndex).trim();
          buffer = buffer.slice(newlineIndex + 1);
          
          if (!line.startsWith("data: ")) continue;
          
          try {
            const event = JSON.parse(line.slice(6));
          
            if (event.type === "start") {
              setBulkFixProgress({ 
                current: 0, 
                total: event.total, 
                status: "Starting...",
                batch: 0,
                totalBatches: event.totalBatches || 1
              });
              const providerInfo = event.aiProvider ? ` using ${event.aiProvider}` : "";
              addLogEntry(`Starting AI Bulk Fix${providerInfo} for ${event.total} products (${event.totalBatches} batches of ${event.batchSize})`, "info");
              if (event.total === 0) {
                toast({
                  title: "No Products to Fix",
                  description: "All products have been optimized. Run an audit first.",
                });
              }
            } else if (event.type === "batch_start") {
              setBulkFixProgress((prev) => ({ 
                ...prev, 
                batch: event.batch,
                totalBatches: event.totalBatches,
                status: `Batch ${event.batch}/${event.totalBatches}` 
              }));
              addLogEntry(`━━━ Batch ${event.batch}/${event.totalBatches} (products ${event.batchStart}-${event.batchEnd}) ━━━`, "batch");
            } else if (event.type === "log") {
              setBulkFixProgress((prev) => ({ 
                ...prev, 
                current: event.current, 
                status: event.message 
              }));
              addLogEntry(event.message, "info");
            } else if (event.type === "applied") {
              setBulkFixProgress((prev) => ({ 
                ...prev, 
                current: event.current, 
                status: event.message 
              }));
              setAppliedFixes((prev) => [...prev, { product: event.product, fixes: event.fixes }]);
              addLogEntry(event.message, "success");
            } else if (event.type === "error_product") {
              setBulkFixProgress((prev) => ({ 
                ...prev, 
                current: event.current, 
                status: event.message 
              }));
              addLogEntry(event.message, "error");
            } else if (event.type === "batch_complete") {
              addLogEntry(event.message, "batch");
            } else if (event.type === "complete") {
              queryClient.invalidateQueries({ queryKey: ["/api/seo/issues"] });
              queryClient.invalidateQueries({ queryKey: ["/api/products"] });
              addLogEntry(event.message, "success");
              toast({
                title: "Bulk Fix Complete",
                description: event.applied > 0
                  ? `Successfully applied AI fixes to ${event.applied} products in Shopify!`
                  : "No products were fixed.",
              });
            } else if (event.type === "error") {
              addLogEntry(`Error: ${event.error}`, "error");
              toast({
                title: "Bulk Fix Error",
                description: event.error || "An error occurred.",
                variant: "destructive",
              });
            }
          } catch (e) {
            if (!(e instanceof SyntaxError)) {
              console.error("Bulk fix parse error:", e);
            }
          }
        }
      }
    } catch (error) {
      addLogEntry("Failed to connect to AI service", "error");
      toast({
        title: "Bulk Fix Failed",
        description: "Failed to connect to AI service. Please try again.",
        variant: "destructive",
      });
    } finally {
      setBulkFixing(false);
    }
  }, [toast, addLogEntry]);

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

  const issueTypes = issues
    ? Array.from(new Set(issues.map((i) => i.issueType)))
    : [];

  const filteredIssues = issues?.filter((issue) => {
    const matchesSearch =
      issue.resourceTitle?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      issue.message.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSeverity =
      severityFilter === "all" || issue.severity === severityFilter;
    const matchesType = typeFilter === "all" || issue.issueType === typeFilter;
    const notResolved = !issue.isResolved;
    return matchesSearch && matchesSeverity && matchesType && notResolved;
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
            onClick={runBulkFix}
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
              <CardTitle className="text-2xl">{audit.totalProducts}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Critical Issues</CardDescription>
              <CardTitle className="text-2xl text-destructive">
                {audit.criticalCount}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Warnings</CardDescription>
              <CardTitle className="text-2xl text-yellow-500">
                {audit.warningCount}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Info</CardDescription>
              <CardTitle className="text-2xl text-blue-500">
                {audit.infoCount}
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
          <CardTitle>
            Issues Found ({filteredIssues?.length || 0})
          </CardTitle>
          <CardDescription>
            Click on an issue to see details and recommendations
          </CardDescription>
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
              {filteredIssues.map((issue) => (
                <div
                  key={issue.id}
                  className="p-4 border rounded-lg hover-elevate"
                  data-testid={`issue-${issue.id}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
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
                        <div className="text-xs bg-muted p-2 rounded mb-2 overflow-hidden">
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
