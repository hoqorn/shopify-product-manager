import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { 
  ArrowLeft, 
  AlertTriangle, 
  AlertCircle, 
  Info, 
  Wand2, 
  Save, 
  Loader2,
  CheckCircle,
  ArrowRight,
  ExternalLink
} from "lucide-react";
import { useState, useCallback } from "react";
import type { Product, SeoIssue, Shop } from "@shared/schema";

interface SeoFix {
  issueId: string;
  issueType: string;
  productId: string;
  productTitle: string;
  suggestion: string;
  field: "title" | "description" | "handle";
}

interface PendingChange {
  field: "title" | "description" | "handle";
  before: string;
  after: string;
  issueType: string;
}

export default function ProductDetail() {
  const [, params] = useRoute("/products/:id");
  const productId = params?.id;
  const { toast } = useToast();
  
  const [isFixing, setIsFixing] = useState(false);
  const [pendingChanges, setPendingChanges] = useState<PendingChange[]>([]);

  const { data: shop } = useQuery<Shop | null>({
    queryKey: ["/api/shop"],
  });

  const { data: product, isLoading: productLoading } = useQuery<Product | null>({
    queryKey: ["/api/products", productId],
    enabled: !!productId && !!shop,
  });

  const { data: issues = [], isLoading: issuesLoading } = useQuery<SeoIssue[]>({
    queryKey: ["/api/products", productId, "seo-issues"],
    enabled: !!productId && !!shop,
  });

  const applyChangesMutation = useMutation({
    mutationFn: async (changes: PendingChange[]) => {
      const updates: Record<string, string> = {};
      for (const change of changes) {
        updates[change.field] = change.after;
      }
      return apiRequest("PATCH", `/api/products/${productId}/seo`, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/products", productId] });
      queryClient.invalidateQueries({ queryKey: ["/api/products", productId, "seo-issues"] });
      queryClient.invalidateQueries({ queryKey: ["/api/seo/issues"] });
      setPendingChanges([]);
      toast({
        title: "Changes Applied",
        description: "All SEO changes have been saved successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Failed to Apply Changes",
        description: "Could not save the SEO changes. Please try again.",
        variant: "destructive",
      });
    },
  });

  const runAIFix = useCallback(async () => {
    if (!product || !productId) return;
    
    setIsFixing(true);
    setPendingChanges([]);

    try {
      const response = await fetch(`/api/products/${productId}/ai-fix`, { method: "POST" });
      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let buffer = "";
      const newChanges: PendingChange[] = [];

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
            if (event.type === "fix" && event.fix) {
              const fix: SeoFix = event.fix;
              let beforeValue = "";
              if (fix.field === "title") beforeValue = product.title || "";
              else if (fix.field === "description") beforeValue = product.description || "";
              else if (fix.field === "handle") beforeValue = product.handle || "";

              newChanges.push({
                field: fix.field,
                before: beforeValue,
                after: fix.suggestion,
                issueType: fix.issueType,
              });
            } else if (event.type === "complete") {
              setPendingChanges(newChanges);
              if (newChanges.length > 0) {
                toast({
                  title: "AI Suggestions Ready",
                  description: `Generated ${newChanges.length} fix(es). Review and click Apply to save.`,
                });
              } else {
                toast({
                  title: "No Fixes Needed",
                  description: "AI couldn't generate any fixes for this product.",
                });
              }
            } else if (event.type === "error") {
              toast({
                title: "AI Fix Error",
                description: event.error || "An error occurred.",
                variant: "destructive",
              });
            }
          } catch (e) {
            if (!(e instanceof SyntaxError)) {
              console.error("Parse error:", e);
            }
          }
        }
      }
    } catch (error) {
      toast({
        title: "AI Fix Failed",
        description: "Failed to connect to AI service. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsFixing(false);
    }
  }, [product, productId, toast]);

  const unresolvedIssues = issues.filter((i) => !i.isResolved);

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
        return <Badge className="bg-yellow-500">Warning</Badge>;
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

  const stripHtml = (html: string) => {
    return html.replace(/<[^>]*>/g, "").trim();
  };

  if (productLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" asChild>
          <a href="/products" data-testid="link-back-products">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Products
          </a>
        </Button>
        <Card>
          <CardContent className="p-6 text-center">
            <h3 className="text-lg font-medium mb-2">Product Not Found</h3>
            <p className="text-muted-foreground">
              This product could not be found or has been removed.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" asChild>
            <a href="/products" data-testid="link-back-products">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </a>
          </Button>
          <div>
            <h1 className="text-2xl font-bold truncate max-w-md" data-testid="text-product-title">
              {product.title}
            </h1>
            <p className="text-muted-foreground text-sm">
              SKU: {product.sku || "N/A"} | Vendor: {product.vendor || "N/A"}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={runAIFix}
            disabled={isFixing || unresolvedIssues.length === 0}
            data-testid="button-ai-fix"
          >
            {isFixing ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Wand2 className="w-4 h-4 mr-2" />
            )}
            {isFixing ? "Fixing..." : "Fix All Issues"}
          </Button>
          {pendingChanges.length > 0 && (
            <Button
              onClick={() => applyChangesMutation.mutate(pendingChanges)}
              disabled={applyChangesMutation.isPending}
              data-testid="button-apply-changes"
            >
              {applyChangesMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Apply Changes ({pendingChanges.length})
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Product Info</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {product.imageUrl && (
              <img
                src={product.imageUrl}
                alt={product.title}
                className="w-full rounded-lg object-cover aspect-square"
                data-testid="img-product"
              />
            )}
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status</span>
                <Badge variant={product.status === "active" ? "default" : "secondary"}>
                  {product.status}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Price</span>
                <span>${product.price || "0.00"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Inventory</span>
                <span>{product.inventoryQuantity || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Handle</span>
                <span className="truncate max-w-[120px]">{product.handle || "N/A"}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                SEO Issues
                {unresolvedIssues.length > 0 ? (
                  <Badge variant="destructive">{unresolvedIssues.length}</Badge>
                ) : (
                  <Badge variant="default">
                    <CheckCircle className="w-3 h-3 mr-1" />
                    All Clear
                  </Badge>
                )}
              </CardTitle>
              <CardDescription>
                {unresolvedIssues.length > 0
                  ? "Issues found that need attention"
                  : "No SEO issues detected for this product"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {issuesLoading ? (
                <div className="space-y-3">
                  {[1, 2].map((i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : unresolvedIssues.length > 0 ? (
                <div className="space-y-3">
                  {unresolvedIssues.map((issue) => (
                    <div
                      key={issue.id}
                      className="p-3 border rounded-lg"
                      data-testid={`issue-${issue.id}`}
                    >
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        {getSeverityIcon(issue.severity)}
                        {getSeverityBadge(issue.severity)}
                        <Badge variant="outline">{formatIssueType(issue.issueType)}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{issue.message}</p>
                      {issue.currentValue && (
                        <div className="text-xs bg-muted p-2 rounded mt-2 overflow-hidden">
                          <span className="font-medium">Current: </span>
                          <span className="break-all">
                            {issue.currentValue.length > 100
                              ? issue.currentValue.substring(0, 100) + "..."
                              : issue.currentValue}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6">
                  <CheckCircle className="w-10 h-10 mx-auto text-primary mb-2" />
                  <p className="text-muted-foreground">This product has no SEO issues.</p>
                </div>
              )}
            </CardContent>
          </Card>

          {pendingChanges.length > 0 && (
            <Card data-testid="card-pending-changes">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Wand2 className="w-5 h-5" />
                  Before & After Changes
                </CardTitle>
                <CardDescription>
                  Review the AI-generated fixes below. Click "Apply Changes" to save all modifications.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {pendingChanges.map((change, index) => (
                  <div
                    key={index}
                    className="border rounded-lg p-4 space-y-3"
                    data-testid={`change-${change.field}`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>{change.field.charAt(0).toUpperCase() + change.field.slice(1)}</Badge>
                      <Badge variant="outline">{formatIssueType(change.issueType)}</Badge>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="space-y-1">
                        <div className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-destructive" />
                          Before
                        </div>
                        <div className="text-sm bg-destructive/10 p-3 rounded border border-destructive/20 break-all">
                          {change.field === "description"
                            ? stripHtml(change.before).substring(0, 200) || "(empty)"
                            : change.before || "(empty)"}
                          {change.field === "description" && stripHtml(change.before).length > 200 && "..."}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-primary" />
                          After
                        </div>
                        <div className="text-sm bg-primary/10 p-3 rounded border border-primary/20 break-all">
                          {change.after}
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-center">
                      <ArrowRight className="w-4 h-4 text-muted-foreground hidden md:block" />
                    </div>
                  </div>
                ))}

                <div className="flex justify-end pt-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPendingChanges([])}
                    className="mr-2"
                    data-testid="button-discard-changes"
                  >
                    Discard
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => applyChangesMutation.mutate(pendingChanges)}
                    disabled={applyChangesMutation.isPending}
                    data-testid="button-apply-changes-bottom"
                  >
                    {applyChangesMutation.isPending ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4 mr-2" />
                    )}
                    Apply All Changes
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
