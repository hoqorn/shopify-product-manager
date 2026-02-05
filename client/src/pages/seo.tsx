import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Search, AlertTriangle, AlertCircle, Info, RefreshCw, CheckCircle, Filter, Wand2, Loader2 } from "lucide-react";
import { useState, useCallback } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import type { SeoIssue, SeoAudit, Shop } from "@shared/schema";

interface AppliedFix {
  product: string;
  fixes: {
    title: string;
    description: string;
    handle: string;
    imageAlt: string;
    imageFilename: string | null;
  };
}

export default function SeoAuditPage() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [bulkFixing, setBulkFixing] = useState(false);
  const [bulkFixProgress, setBulkFixProgress] = useState({ current: 0, total: 0, status: "" });
  const [appliedFixes, setAppliedFixes] = useState<AppliedFix[]>([]);
  const [showFixes, setShowFixes] = useState(false);

  const runBulkFix = useCallback(async () => {
    setBulkFixing(true);
    setBulkFixProgress({ current: 0, total: 0, status: "" });
    setAppliedFixes([]);
    setShowFixes(true);

    try {
      const response = await fetch("/api/seo/bulk-fix", { method: "POST" });
      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.type === "start") {
              setBulkFixProgress({ current: 0, total: event.total, status: "Starting..." });
              if (event.total === 0) {
                toast({
                  title: "No Products to Fix",
                  description: "All products have been optimized. Run an audit first.",
                });
              }
            } else if (event.type === "generating") {
              setBulkFixProgress({ 
                current: event.current, 
                total: event.total, 
                status: `Generating fixes for: ${event.product}` 
              });
            } else if (event.type === "applied") {
              setBulkFixProgress({ 
                current: event.current, 
                total: event.total, 
                status: `Applied fixes to: ${event.product}` 
              });
              setAppliedFixes((prev) => [...prev, { product: event.product, fixes: event.fixes }]);
            } else if (event.type === "error_product") {
              setBulkFixProgress({ 
                current: event.current, 
                total: event.total, 
                status: `Failed: ${event.product}` 
              });
            } else if (event.type === "complete") {
              queryClient.invalidateQueries({ queryKey: ["/api/seo/issues"] });
              queryClient.invalidateQueries({ queryKey: ["/api/products"] });
              toast({
                title: "Bulk Fix Complete",
                description: event.applied > 0
                  ? `Successfully applied AI fixes to ${event.applied} products in Shopify!`
                  : "No products were fixed.",
              });
            } else if (event.type === "error") {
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
      toast({
        title: "Bulk Fix Failed",
        description: "Failed to connect to AI service. Please try again.",
        variant: "destructive",
      });
    } finally {
      setBulkFixing(false);
    }
  }, [toast]);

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
                ? bulkFixProgress.status || `Processing ${bulkFixProgress.current}/${bulkFixProgress.total} products...`
                : `${appliedFixes.length} products fixed and saved to Shopify!`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {bulkFixing && (
              <div className="mb-4 space-y-2">
                <Progress
                  value={
                    bulkFixProgress.total > 0
                      ? (bulkFixProgress.current / bulkFixProgress.total) * 100
                      : 0
                  }
                  className="h-2"
                />
                <p className="text-sm text-muted-foreground text-center">
                  {bulkFixProgress.current} / {bulkFixProgress.total} products
                </p>
              </div>
            )}
            {appliedFixes.length > 0 ? (
              <div className="space-y-3 max-h-[400px] overflow-y-auto">
                {appliedFixes.map((fix, index) => (
                  <div
                    key={index}
                    className="p-3 border rounded-lg space-y-2"
                    data-testid={`applied-fix-${index}`}
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-primary" />
                      <span className="font-medium text-sm truncate">
                        {fix.product}
                      </span>
                    </div>
                    <div className="grid gap-1 text-xs">
                      <div className="flex gap-2">
                        <Badge variant="outline" className="shrink-0">Title</Badge>
                        <span className="truncate text-muted-foreground">{fix.fixes.title}</span>
                      </div>
                      <div className="flex gap-2">
                        <Badge variant="outline" className="shrink-0">Handle</Badge>
                        <span className="truncate text-muted-foreground">{fix.fixes.handle}</span>
                      </div>
                      <div className="flex gap-2">
                        <Badge variant="outline" className="shrink-0">Image Alt</Badge>
                        <span className="truncate text-muted-foreground">{fix.fixes.imageAlt}</span>
                      </div>
                      {fix.fixes.imageFilename && (
                        <div className="flex gap-2">
                          <Badge variant="outline" className="shrink-0">Image File</Badge>
                          <span className="truncate text-muted-foreground">{fix.fixes.imageFilename}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : !bulkFixing ? (
              <p className="text-muted-foreground text-center py-4">
                No products fixed yet. Click "AI Bulk Fix" to optimize all products with SEO issues.
              </p>
            ) : null}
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
