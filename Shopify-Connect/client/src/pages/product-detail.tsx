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
  ExternalLink,
  Link2,
  FileText,
  Tag,
  Globe
} from "lucide-react";
import { useState, useCallback } from "react";
import type { Product, SeoIssue, Shop, ProductImage } from "@shared/schema";

interface FAQ {
  question: string;
  answer: string;
}

interface SeoFix {
  issueId: string;
  issueType: string;
  productId: string;
  productTitle: string;
  suggestion: string;
  field: "title" | "description" | "handle" | "imageAlt" | "imageFilename";
}

interface PendingChange {
  field: "title" | "description" | "handle" | "imageAlt" | "imageFilename";
  before: string;
  after: string;
  issueType: string;
}

export default function ProductDetail() {
  const [, params] = useRoute("/products/:id");
  const productId = params?.id;
  const { toast } = useToast();
  
  const [isFixing, setIsFixing] = useState(false);
  const [fixingField, setFixingField] = useState<string | null>(null);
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

  const { data: productImages = [] } = useQuery<ProductImage[]>({
    queryKey: ["/api/products", productId, "images"],
    enabled: !!productId && !!shop,
  });

  const { data: faqs = [], isLoading: faqsLoading } = useQuery<FAQ[]>({
    queryKey: ["/api/products", productId, "faqs"],
    enabled: !!productId && !!shop,
  });

  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  const fixFieldMutation = useMutation({
    mutationFn: async ({ field, optimizeKeywords }: { field: string; optimizeKeywords?: boolean }) => {
      setFixingField(field);
      const response = await apiRequest("POST", `/api/products/${productId}/ai-fix-field`, {
        field,
        optimizeKeywords,
      });
      return response.json();
    },
    onSuccess: (data) => {
      const existingIndex = pendingChanges.findIndex((c) => c.field === data.field);
      const newChange: PendingChange = {
        field: data.field,
        before: data.before,
        after: data.after,
        issueType: data.optimizeKeywords ? "keyword_optimization" : "ai_fix",
      };
      if (existingIndex >= 0) {
        const updated = [...pendingChanges];
        updated[existingIndex] = newChange;
        setPendingChanges(updated);
      } else {
        setPendingChanges([...pendingChanges, newChange]);
      }
      toast({
        title: "AI Suggestion Ready",
        description: `Generated optimized ${data.field}. Review and apply when ready.`,
      });
      setFixingField(null);
    },
    onError: () => {
      toast({
        title: "AI Fix Failed",
        description: "Could not generate AI suggestion. Please try again.",
        variant: "destructive",
      });
      setFixingField(null);
    },
  });

  const applyChangesMutation = useMutation({
    mutationFn: async (changes: PendingChange[]) => {
      // Separate image filename changes (need different API)
      const imageFilenameChange = changes.find(c => c.field === "imageFilename");
      let otherChanges = changes.filter(c => c.field !== "imageFilename");

      // Apply image filename change first (if any) - backend will fetch imageId from Shopify if missing
      if (imageFilenameChange && product?.imageUrl) {
        const imageAltChange = changes.find(c => c.field === "imageAlt");
        await apiRequest("POST", `/api/products/${productId}/replace-image`, {
          filename: imageFilenameChange.after,
          alt: imageAltChange?.after || undefined,
        });
        // If alt was applied with image, remove from other changes
        if (imageAltChange) {
          otherChanges = otherChanges.filter(c => c.field !== "imageAlt");
        }
      } else if (imageFilenameChange && !product?.imageUrl) {
        // Skip image filename change if no image at all
        console.warn("Cannot apply imageFilename change - product has no image");
      }

      // Apply other SEO changes
      if (otherChanges.length > 0) {
        const updates: Record<string, string> = {};
        for (const change of otherChanges) {
          updates[change.field] = change.after;
        }
        await apiRequest("PATCH", `/api/products/${productId}/seo`, updates);
      }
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
              else if (fix.field === "imageAlt") beforeValue = product.imageAlt || "";
              else if (fix.field === "imageFilename") {
                const url = product.imageUrl || "";
                const match = url.match(/\/([^\/\?]+)(\?|$)/);
                beforeValue = match ? match[1] : "unknown";
              }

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

  const extractSpecifications = (html: string): { label: string; value: string }[] => {
    const specs: { label: string; value: string }[] = [];
    const specPattern = /<span>([^<]+)<\/span>:\s*<span[^>]*>([^<]+)<\/span>/g;
    let match;
    while ((match = specPattern.exec(html)) !== null) {
      specs.push({ label: match[1].trim(), value: match[2].trim() });
    }
    return specs;
  };

  const getPreviewUrl = (prod: typeof product, shopData: typeof shop) => {
    if (!shopData || !prod?.handle) return null;
    return `https://${shopData.shopDomain}/products/${prod.handle}`;
  };

  const getDescriptionText = (html: string) => {
    const cleaned = html
      .replace(/<h1>SPECIFICATIONS<\/h1>[^]*?(?=<div|<p[^>]*>(?!.*<span))/g, "")
      .replace(/<p>\s*<span>[^<]+<\/span>:\s*<span[^>]*>[^<]+<\/span>\s*<\/p>/g, "");
    return stripHtml(cleaned).substring(0, 500);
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

  const specifications = product.description ? extractSpecifications(product.description) : [];
  const previewUrl = getPreviewUrl(product, shop);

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

      {previewUrl && (
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Globe className="w-5 h-5 text-primary" />
                <div>
                  <p className="font-medium text-sm">Preview URL</p>
                  <p className="text-xs text-muted-foreground truncate max-w-xs">{previewUrl}</p>
                </div>
              </div>
              <Button variant="outline" size="sm" asChild data-testid="link-preview-url">
                <a href={previewUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="w-4 h-4 mr-2" />
                  View on Store
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Product Info</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Image Gallery */}
            {productImages.length > 0 ? (
              <div className="space-y-2">
                <img
                  src={productImages[selectedImageIndex]?.src || product.imageUrl || undefined}
                  alt={productImages[selectedImageIndex]?.alt || product.title}
                  className="w-full rounded-lg object-cover aspect-square"
                  data-testid="img-product"
                />
                {productImages.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {productImages.map((img, idx) => (
                      <button
                        key={img.id}
                        onClick={() => setSelectedImageIndex(idx)}
                        className={`flex-shrink-0 w-16 h-16 rounded border-2 overflow-hidden ${
                          idx === selectedImageIndex ? "border-primary" : "border-transparent"
                        }`}
                        data-testid={`btn-image-${idx}`}
                      >
                        <img
                          src={img.src}
                          alt={img.alt || `Image ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : product.imageUrl ? (
              <img
                src={product.imageUrl}
                alt={product.title}
                className="w-full rounded-lg object-cover aspect-square"
                data-testid="img-product"
              />
            ) : null}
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
              {product.compareAtPrice && parseFloat(product.compareAtPrice) > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Compare At</span>
                  <span className="line-through text-muted-foreground">${product.compareAtPrice}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Inventory</span>
                <span>{product.inventoryQuantity || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Vendor</span>
                <span className="truncate max-w-[120px]">{product.vendor || "N/A"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Product Type</span>
                <span className="truncate max-w-[120px]">{product.productType || "N/A"}</span>
              </div>
              {product.barcode && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Barcode</span>
                  <span className="truncate max-w-[120px]">{product.barcode}</span>
                </div>
              )}
            </div>

            {/* FAQ Section */}
            <div className="border-t pt-4 mt-4">
              <h4 className="font-medium text-sm mb-3">Customer FAQs</h4>
              {faqsLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : faqs.length > 0 ? (
                <div className="space-y-3">
                  {faqs.map((faq, idx) => (
                    <div key={idx} className="text-sm" data-testid={`faq-${idx}`}>
                      <p className="font-medium text-foreground">{faq.question}</p>
                      <p className="text-muted-foreground mt-1">{faq.answer}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No FAQs available</p>
              )}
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

          <Card data-testid="card-seo-details">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Tag className="w-5 h-5" />
                SEO Details
              </CardTitle>
              <CardDescription>
                Search engine optimization fields for this product
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-muted-foreground">SEO Title</label>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => fixFieldMutation.mutate({ field: "title" })}
                      disabled={fixFieldMutation.isPending}
                      data-testid="button-fix-title"
                    >
                      {fixingField === "title" ? (
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      ) : (
                        <Wand2 className="w-3 h-3 mr-1" />
                      )}
                      Fix
                    </Button>
                  </div>
                  <div className="text-sm bg-muted p-3 rounded" data-testid="text-seo-title">
                    {product.title}
                    <span className="text-xs text-muted-foreground ml-2">
                      ({product.title.length} characters)
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-muted-foreground">URL Handle</label>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => fixFieldMutation.mutate({ field: "handle" })}
                      disabled={fixFieldMutation.isPending}
                      data-testid="button-fix-handle"
                    >
                      {fixingField === "handle" ? (
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      ) : (
                        <Wand2 className="w-3 h-3 mr-1" />
                      )}
                      Fix
                    </Button>
                  </div>
                  <div className="text-sm bg-muted p-3 rounded font-mono" data-testid="text-seo-handle">
                    /products/{product.handle || "N/A"}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-muted-foreground">Description</label>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => fixFieldMutation.mutate({ field: "description", optimizeKeywords: true })}
                      disabled={fixFieldMutation.isPending}
                      data-testid="button-fix-description"
                    >
                      {fixingField === "description" ? (
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      ) : (
                        <Wand2 className="w-3 h-3 mr-1" />
                      )}
                      Fix
                    </Button>
                  </div>
                  <div className="text-sm bg-muted p-3 rounded max-h-20 overflow-y-auto" data-testid="text-seo-description">
                    {product.description ? (
                      <>
                        {getDescriptionText(product.description).substring(0, 200)}
                        {getDescriptionText(product.description).length > 200 && "..."}
                        <span className="text-xs text-muted-foreground ml-2">
                          ({product.description.length} chars)
                        </span>
                      </>
                    ) : "No description"}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-muted-foreground">Image Alt Text</label>
                    {product.imageUrl && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => fixFieldMutation.mutate({ field: "imageAlt" })}
                        disabled={fixFieldMutation.isPending}
                        data-testid="button-fix-imagealt"
                      >
                        {fixingField === "imageAlt" ? (
                          <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                        ) : (
                          <Wand2 className="w-3 h-3 mr-1" />
                        )}
                        Fix
                      </Button>
                    )}
                  </div>
                  <div className="text-sm bg-muted p-3 rounded" data-testid="text-seo-imagealt">
                    {product.imageAlt || <span className="text-muted-foreground italic">No alt text set</span>}
                    {product.imageAlt && (
                      <span className="text-xs text-muted-foreground ml-2">
                        ({product.imageAlt.length} chars)
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-muted-foreground">Image Filename</label>
                    {product.imageUrl && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => fixFieldMutation.mutate({ field: "imageFilename" })}
                        disabled={fixFieldMutation.isPending}
                        data-testid="button-fix-imagefilename"
                      >
                        {fixingField === "imageFilename" ? (
                          <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                        ) : (
                          <Wand2 className="w-3 h-3 mr-1" />
                        )}
                        Fix
                      </Button>
                    )}
                  </div>
                  <div className="text-sm bg-muted p-3 rounded font-mono text-xs break-all" data-testid="text-seo-imagefilename">
                    {product.imageUrl ? (
                      (() => {
                        const match = product.imageUrl.match(/\/([^\/\?]+)(\?|$)/);
                        return match ? match[1] : "unknown";
                      })()
                    ) : <span className="text-muted-foreground italic">No image</span>}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">SKU</label>
                  <div className="text-sm bg-muted p-3 rounded" data-testid="text-seo-sku">
                    {product.sku || "Not set"}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Shopify Product ID</label>
                  <div className="text-sm bg-muted p-3 rounded font-mono text-xs" data-testid="text-shopify-id">
                    {product.shopifyProductId}
                  </div>
                </div>

                {product.shopifyVariantId && (
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Variant ID</label>
                    <div className="text-sm bg-muted p-3 rounded font-mono text-xs">
                      {product.shopifyVariantId}
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Last Synced</label>
                  <div className="text-sm bg-muted p-3 rounded">
                    {product.lastSyncedAt 
                      ? new Date(product.lastSyncedAt).toLocaleString() 
                      : "Never"}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card data-testid="card-description">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Description
              </CardTitle>
              <CardDescription>
                Product description with keyword density optimization
              </CardDescription>
            </CardHeader>
            <CardContent>
              {product.description ? (
                <div className="space-y-4">
                  <div className="text-sm text-muted-foreground bg-muted p-4 rounded max-h-48 overflow-y-auto" data-testid="text-description">
                    {getDescriptionText(product.description) || "No description text found"}
                    {getDescriptionText(product.description).length >= 500 && "..."}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Raw HTML length: {product.description.length} characters
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No description available</p>
              )}
            </CardContent>
          </Card>

          {specifications.length > 0 && (
            <Card data-testid="card-specifications">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Link2 className="w-5 h-5" />
                  Specifications
                </CardTitle>
                <CardDescription>
                  Product specifications extracted from description ({specifications.length} items)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-2 sm:grid-cols-2">
                  {specifications.slice(0, 20).map((spec, index) => (
                    <div key={index} className="flex justify-between text-sm p-2 bg-muted rounded">
                      <span className="text-muted-foreground">{spec.label}</span>
                      <span className="font-medium truncate max-w-[150px]">{spec.value}</span>
                    </div>
                  ))}
                </div>
                {specifications.length > 20 && (
                  <p className="text-xs text-muted-foreground mt-2">
                    +{specifications.length - 20} more specifications
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {pendingChanges.length > 0 && (
            <Card data-testid="card-pending-changes">
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Wand2 className="w-5 h-5" />
                    Before & After Changes
                  </div>
                  {previewUrl && (
                    <Button variant="outline" size="sm" asChild data-testid="link-preview-changes">
                      <a href={previewUrl} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="w-3 h-3 mr-1" />
                        View Live
                      </a>
                    </Button>
                  )}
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
                      <Badge>{change.field === "imageAlt" ? "Image Alt" : change.field === "imageFilename" ? "Image Filename" : change.field.charAt(0).toUpperCase() + change.field.slice(1)}</Badge>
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
