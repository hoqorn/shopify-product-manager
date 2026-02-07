import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Tile, Button, Tag, SkeletonText, SkeletonPlaceholder } from "@carbon/react";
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
  Tag as TagIcon,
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
      const imageFilenameChange = changes.find(c => c.field === "imageFilename");
      let otherChanges = changes.filter(c => c.field !== "imageFilename");

      if (imageFilenameChange && product?.imageUrl) {
        const imageAltChange = changes.find(c => c.field === "imageAlt");
        await apiRequest("POST", `/api/products/${productId}/replace-image`, {
          filename: imageFilenameChange.after,
          alt: imageAltChange?.after || undefined,
        });
        if (imageAltChange) {
          otherChanges = otherChanges.filter(c => c.field !== "imageAlt");
        }
      } else if (imageFilenameChange && !product?.imageUrl) {
        console.warn("Cannot apply imageFilename change - product has no image");
      }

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
        return <AlertTriangle className="w-4 h-4" style={{ color: "var(--cds-support-error)" }} />;
      case "warning":
        return <AlertCircle className="w-4 h-4" style={{ color: "var(--cds-support-warning)" }} />;
      case "info":
        return <Info className="w-4 h-4" style={{ color: "var(--cds-support-info)" }} />;
      default:
        return null;
    }
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case "critical":
        return <Tag type="red" size="sm">Critical</Tag>;
      case "warning":
        return <Tag type="warm-gray" size="sm">Warning</Tag>;
      case "info":
        return <Tag type="blue" size="sm">Info</Tag>;
      default:
        return <Tag type="gray" size="sm">{severity}</Tag>;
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
        <SkeletonText heading width="30%" />
        <SkeletonPlaceholder style={{ width: "100%", height: "256px" }} />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="space-y-6">
        <Button kind="ghost" as="a" href="/products" data-testid="link-back-products" renderIcon={() => <ArrowLeft className="w-4 h-4" />}>
          Back to Products
        </Button>
        <Tile>
          <div className="text-center" style={{ padding: "1.5rem" }}>
            <h3 className="font-medium mb-2" style={{ fontSize: "1.125rem" }}>Product Not Found</h3>
            <p className="text-secondary">
              This product could not be found or has been removed.
            </p>
          </div>
        </Tile>
      </div>
    );
  }

  const specifications = product.description ? extractSpecifications(product.description) : [];
  const previewUrl = getPreviewUrl(product, shop);

  return (
    <div className="space-y-6">
      <div className="flex-between">
        <div className="flex-gap-lg">
          <Button kind="ghost" as="a" href="/products" data-testid="link-back-products" renderIcon={() => <ArrowLeft className="w-4 h-4" />}>
            Back
          </Button>
          <div>
            <h1 className="truncate" style={{ fontSize: "1.5rem", fontWeight: 700, maxWidth: "28rem" }} data-testid="text-product-title">
              {product.title}
            </h1>
            <p className="text-secondary text-sm">
              SKU: {product.sku || "N/A"} | Vendor: {product.vendor || "N/A"}
            </p>
          </div>
        </div>
        <div className="flex-gap">
          <Button
            kind="secondary"
            onClick={runAIFix}
            disabled={isFixing || unresolvedIssues.length === 0}
            data-testid="button-ai-fix"
            renderIcon={() => isFixing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
          >
            {isFixing ? "Fixing..." : "Fix All Issues"}
          </Button>
          {pendingChanges.length > 0 && (
            <Button
              kind="primary"
              onClick={() => applyChangesMutation.mutate(pendingChanges)}
              disabled={applyChangesMutation.isPending}
              data-testid="button-apply-changes"
              renderIcon={() => applyChangesMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            >
              Apply Changes ({pendingChanges.length})
            </Button>
          )}
        </div>
      </div>

      {previewUrl && (
        <Tile style={{ background: "var(--cds-layer-02)" }}>
          <div className="flex-between">
            <div className="flex-gap">
              <Globe className="w-5 h-5" style={{ color: "var(--cds-interactive)" }} />
              <div>
                <p className="font-medium text-sm">Preview URL</p>
                <p className="text-xs text-secondary truncate" style={{ maxWidth: "20rem" }}>{previewUrl}</p>
              </div>
            </div>
            <Button kind="tertiary" size="sm" as="a" href={previewUrl} target="_blank" rel="noopener noreferrer" data-testid="link-preview-url" renderIcon={() => <ExternalLink className="w-4 h-4" />}>
              View on Store
            </Button>
          </div>
        </Tile>
      )}

      <div style={{ display: "grid", gap: "1.5rem", gridTemplateColumns: "1fr 2fr" }}>
        <Tile>
          <h4 className="font-semibold mb-4" style={{ fontSize: "1.125rem" }}>Product Info</h4>
          <div className="space-y-4">
            {productImages.length > 0 ? (
              <div className="space-y-2">
                <img
                  src={productImages[selectedImageIndex]?.src || product.imageUrl || undefined}
                  alt={productImages[selectedImageIndex]?.alt || product.title}
                  className="product-image"
                  data-testid="img-product"
                />
                {productImages.length > 1 && (
                  <div className="flex-gap" style={{ overflowX: "auto", paddingBottom: "0.5rem" }}>
                    {productImages.map((img, idx) => (
                      <button
                        key={img.id}
                        onClick={() => setSelectedImageIndex(idx)}
                        style={{ flexShrink: 0, background: "none", padding: 0 }}
                        data-testid={`btn-image-${idx}`}
                      >
                        <img
                          src={img.src}
                          alt={img.alt || `Image ${idx + 1}`}
                          className={`product-gallery-thumb ${idx === selectedImageIndex ? "active" : ""}`}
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
                className="product-image"
                data-testid="img-product"
              />
            ) : null}
            <div className="space-y-2 text-sm">
              <div className="flex-between">
                <span className="text-secondary">Status</span>
                <Tag type={product.status === "active" ? "green" : "gray"} size="sm">
                  {product.status}
                </Tag>
              </div>
              <div className="flex-between">
                <span className="text-secondary">Price</span>
                <span>${product.price || "0.00"}</span>
              </div>
              {product.compareAtPrice && parseFloat(product.compareAtPrice) > 0 && (
                <div className="flex-between">
                  <span className="text-secondary">Compare At</span>
                  <span className="text-secondary" style={{ textDecoration: "line-through" }}>${product.compareAtPrice}</span>
                </div>
              )}
              <div className="flex-between">
                <span className="text-secondary">Inventory</span>
                <span>{product.inventoryQuantity || 0}</span>
              </div>
              <div className="flex-between">
                <span className="text-secondary">Vendor</span>
                <span className="truncate" style={{ maxWidth: "120px" }}>{product.vendor || "N/A"}</span>
              </div>
              <div className="flex-between">
                <span className="text-secondary">Product Type</span>
                <span className="truncate" style={{ maxWidth: "120px" }}>{product.productType || "N/A"}</span>
              </div>
              {product.barcode && (
                <div className="flex-between">
                  <span className="text-secondary">Barcode</span>
                  <span className="truncate" style={{ maxWidth: "120px" }}>{product.barcode}</span>
                </div>
              )}
            </div>

            <div style={{ borderTop: "1px solid var(--cds-border-subtle)", paddingTop: "1rem", marginTop: "1rem" }}>
              <h4 className="font-medium text-sm mb-3">Customer FAQs</h4>
              {faqsLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <SkeletonText key={i} paragraph lineCount={2} />
                  ))}
                </div>
              ) : faqs.length > 0 ? (
                <div className="space-y-4">
                  {faqs.map((faq, idx) => (
                    <div key={idx} className="text-sm" data-testid={`faq-${idx}`}>
                      <p className="font-medium">{faq.question}</p>
                      <p className="text-secondary mt-1">{faq.answer}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-secondary">No FAQs available</p>
              )}
            </div>
          </div>
        </Tile>

        <div className="space-y-6">
          <Tile>
            <div className="flex-between mb-2">
              <div className="flex-gap">
                <h4 className="font-semibold" style={{ fontSize: "1.125rem" }}>SEO Issues</h4>
                {unresolvedIssues.length > 0 ? (
                  <Tag type="red" size="sm">{unresolvedIssues.length}</Tag>
                ) : (
                  <Tag type="green" size="sm">
                    <CheckCircle className="w-3 h-3 mr-1" style={{ display: "inline" }} />
                    All Clear
                  </Tag>
                )}
              </div>
            </div>
            <p className="text-sm text-secondary mb-4">
              {unresolvedIssues.length > 0
                ? "Issues found that need attention"
                : "No SEO issues detected for this product"}
            </p>
            {issuesLoading ? (
              <div className="space-y-4">
                {[1, 2].map((i) => (
                  <SkeletonText key={i} paragraph lineCount={3} />
                ))}
              </div>
            ) : unresolvedIssues.length > 0 ? (
              <div className="space-y-4">
                {unresolvedIssues.map((issue) => (
                  <div
                    key={issue.id}
                    style={{ padding: "0.75rem", border: "1px solid var(--cds-border-subtle)", borderRadius: "4px" }}
                    data-testid={`issue-${issue.id}`}
                  >
                    <div className="flex-gap mb-1" style={{ flexWrap: "wrap" }}>
                      {getSeverityIcon(issue.severity)}
                      {getSeverityBadge(issue.severity)}
                      <Tag type="outline" size="sm">{formatIssueType(issue.issueType)}</Tag>
                    </div>
                    <p className="text-sm text-secondary">{issue.message}</p>
                    {issue.currentValue && (
                      <div className="text-xs mt-2" style={{ background: "var(--cds-layer-02)", padding: "0.5rem", borderRadius: "4px", overflow: "hidden" }}>
                        <span className="font-medium">Current: </span>
                        <span style={{ wordBreak: "break-all" }}>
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
              <div className="text-center" style={{ padding: "1.5rem" }}>
                <CheckCircle className="w-10 h-10 mx-auto mb-2" style={{ color: "var(--cds-interactive)", display: "block", margin: "0 auto 0.5rem" }} />
                <p className="text-secondary">This product has no SEO issues.</p>
              </div>
            )}
          </Tile>

          <Tile data-testid="card-seo-details">
            <div className="flex-gap mb-2">
              <TagIcon className="w-5 h-5" />
              <h4 className="font-semibold" style={{ fontSize: "1.125rem" }}>SEO Details</h4>
            </div>
            <p className="text-sm text-secondary mb-4">
              Search engine optimization fields for this product
            </p>
            <div className="space-y-4">
              <div className="space-y-4">
                <div>
                  <div className="flex-between">
                    <label className="text-xs font-medium text-secondary">SEO Title</label>
                    <Button
                      kind="ghost"
                      size="sm"
                      onClick={() => fixFieldMutation.mutate({ field: "title" })}
                      disabled={fixFieldMutation.isPending}
                      data-testid="button-fix-title"
                      renderIcon={() => fixingField === "title" ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />}
                    >
                      Fix
                    </Button>
                  </div>
                  <div className="text-sm" style={{ background: "var(--cds-layer-02)", padding: "0.75rem", borderRadius: "4px" }} data-testid="text-seo-title">
                    {product.title}
                    <span className="text-xs text-secondary" style={{ marginLeft: "0.5rem" }}>
                      ({product.title.length} characters)
                    </span>
                  </div>
                </div>

                <div>
                  <div className="flex-between">
                    <label className="text-xs font-medium text-secondary">URL Handle</label>
                    <Button
                      kind="ghost"
                      size="sm"
                      onClick={() => fixFieldMutation.mutate({ field: "handle" })}
                      disabled={fixFieldMutation.isPending}
                      data-testid="button-fix-handle"
                      renderIcon={() => fixingField === "handle" ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />}
                    >
                      Fix
                    </Button>
                  </div>
                  <div className="text-sm" style={{ background: "var(--cds-layer-02)", padding: "0.75rem", borderRadius: "4px", fontFamily: "'IBM Plex Mono', monospace" }} data-testid="text-seo-handle">
                    /products/{product.handle || "N/A"}
                  </div>
                </div>

                <div>
                  <div className="flex-between">
                    <label className="text-xs font-medium text-secondary">Description</label>
                    <Button
                      kind="ghost"
                      size="sm"
                      onClick={() => fixFieldMutation.mutate({ field: "description", optimizeKeywords: true })}
                      disabled={fixFieldMutation.isPending}
                      data-testid="button-fix-description"
                      renderIcon={() => fixingField === "description" ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />}
                    >
                      Fix
                    </Button>
                  </div>
                  <div className="text-sm" style={{ background: "var(--cds-layer-02)", padding: "0.75rem", borderRadius: "4px", maxHeight: "5rem", overflowY: "auto" }} data-testid="text-seo-description">
                    {product.description ? (
                      <>
                        {getDescriptionText(product.description).substring(0, 200)}
                        {getDescriptionText(product.description).length > 200 && "..."}
                        <span className="text-xs text-secondary" style={{ marginLeft: "0.5rem" }}>
                          ({product.description.length} chars)
                        </span>
                      </>
                    ) : "No description"}
                  </div>
                </div>

                <div>
                  <div className="flex-between">
                    <label className="text-xs font-medium text-secondary">Image Alt Text</label>
                    {product.imageUrl && (
                      <Button
                        kind="ghost"
                        size="sm"
                        onClick={() => fixFieldMutation.mutate({ field: "imageAlt" })}
                        disabled={fixFieldMutation.isPending}
                        data-testid="button-fix-imagealt"
                        renderIcon={() => fixingField === "imageAlt" ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />}
                      >
                        Fix
                      </Button>
                    )}
                  </div>
                  <div className="text-sm" style={{ background: "var(--cds-layer-02)", padding: "0.75rem", borderRadius: "4px" }} data-testid="text-seo-imagealt">
                    {product.imageAlt || <span className="text-secondary" style={{ fontStyle: "italic" }}>No alt text set</span>}
                    {product.imageAlt && (
                      <span className="text-xs text-secondary" style={{ marginLeft: "0.5rem" }}>
                        ({product.imageAlt.length} chars)
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex-between">
                    <label className="text-xs font-medium text-secondary">Image Filename</label>
                    {product.imageUrl && (
                      <Button
                        kind="ghost"
                        size="sm"
                        onClick={() => fixFieldMutation.mutate({ field: "imageFilename" })}
                        disabled={fixFieldMutation.isPending}
                        data-testid="button-fix-imagefilename"
                        renderIcon={() => fixingField === "imageFilename" ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />}
                      >
                        Fix
                      </Button>
                    )}
                  </div>
                  <div className="text-xs" style={{ background: "var(--cds-layer-02)", padding: "0.75rem", borderRadius: "4px", fontFamily: "'IBM Plex Mono', monospace", wordBreak: "break-all" }} data-testid="text-seo-imagefilename">
                    {product.imageUrl ? (
                      (() => {
                        const match = product.imageUrl.match(/\/([^\/\?]+)(\?|$)/);
                        return match ? match[1] : "unknown";
                      })()
                    ) : <span className="text-secondary" style={{ fontStyle: "italic" }}>No image</span>}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-secondary">SKU</label>
                  <div className="text-sm" style={{ background: "var(--cds-layer-02)", padding: "0.75rem", borderRadius: "4px" }} data-testid="text-seo-sku">
                    {product.sku || "Not set"}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-secondary">Shopify Product ID</label>
                  <div className="text-xs" style={{ background: "var(--cds-layer-02)", padding: "0.75rem", borderRadius: "4px", fontFamily: "'IBM Plex Mono', monospace" }} data-testid="text-shopify-id">
                    {product.shopifyProductId}
                  </div>
                </div>

                {product.shopifyVariantId && (
                  <div>
                    <label className="text-xs font-medium text-secondary">Variant ID</label>
                    <div className="text-xs" style={{ background: "var(--cds-layer-02)", padding: "0.75rem", borderRadius: "4px", fontFamily: "'IBM Plex Mono', monospace" }}>
                      {product.shopifyVariantId}
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-xs font-medium text-secondary">Last Synced</label>
                  <div className="text-sm" style={{ background: "var(--cds-layer-02)", padding: "0.75rem", borderRadius: "4px" }}>
                    {product.lastSyncedAt 
                      ? new Date(product.lastSyncedAt).toLocaleString() 
                      : "Never"}
                  </div>
                </div>
              </div>
            </div>
          </Tile>

          <Tile data-testid="card-description">
            <div className="flex-gap mb-2">
              <FileText className="w-5 h-5" />
              <h4 className="font-semibold" style={{ fontSize: "1.125rem" }}>Description</h4>
            </div>
            <p className="text-sm text-secondary mb-4">
              Product description with keyword density optimization
            </p>
            {product.description ? (
              <div className="space-y-4">
                <div className="text-sm text-secondary" style={{ background: "var(--cds-layer-02)", padding: "1rem", borderRadius: "4px", maxHeight: "12rem", overflowY: "auto" }} data-testid="text-description">
                  {getDescriptionText(product.description) || "No description text found"}
                  {getDescriptionText(product.description).length >= 500 && "..."}
                </div>
                <div className="text-xs text-secondary">
                  Raw HTML length: {product.description.length} characters
                </div>
              </div>
            ) : (
              <p className="text-sm text-secondary">No description available</p>
            )}
          </Tile>

          {specifications.length > 0 && (
            <Tile data-testid="card-specifications">
              <div className="flex-gap mb-2">
                <Link2 className="w-5 h-5" />
                <h4 className="font-semibold" style={{ fontSize: "1.125rem" }}>Specifications</h4>
              </div>
              <p className="text-sm text-secondary mb-4">
                Product specifications extracted from description ({specifications.length} items)
              </p>
              <div style={{ display: "grid", gap: "0.5rem", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))" }}>
                {specifications.slice(0, 20).map((spec, index) => (
                  <div key={index} className="flex-between text-sm" style={{ background: "var(--cds-layer-02)", padding: "0.5rem", borderRadius: "4px" }}>
                    <span className="text-secondary">{spec.label}</span>
                    <span className="font-medium truncate" style={{ maxWidth: "150px" }}>{spec.value}</span>
                  </div>
                ))}
              </div>
              {specifications.length > 20 && (
                <p className="text-xs text-secondary mt-2">
                  +{specifications.length - 20} more specifications
                </p>
              )}
            </Tile>
          )}

          {pendingChanges.length > 0 && (
            <Tile data-testid="card-pending-changes">
              <div className="flex-between mb-2">
                <div className="flex-gap">
                  <Wand2 className="w-5 h-5" />
                  <h4 className="font-semibold" style={{ fontSize: "1.125rem" }}>Before & After Changes</h4>
                </div>
                {previewUrl && (
                  <Button kind="tertiary" size="sm" as="a" href={previewUrl} target="_blank" rel="noopener noreferrer" data-testid="link-preview-changes" renderIcon={() => <ExternalLink className="w-3 h-3" />}>
                    View Live
                  </Button>
                )}
              </div>
              <p className="text-sm text-secondary mb-4">
                Review the AI-generated fixes below. Click "Apply Changes" to save all modifications.
              </p>
              <div className="space-y-4">
                {pendingChanges.map((change, index) => (
                  <div
                    key={index}
                    style={{ border: "1px solid var(--cds-border-subtle)", borderRadius: "4px", padding: "1rem" }}
                    data-testid={`change-${change.field}`}
                  >
                    <div className="flex-gap mb-2" style={{ flexWrap: "wrap" }}>
                      <Tag type="blue" size="sm">{change.field === "imageAlt" ? "Image Alt" : change.field === "imageFilename" ? "Image Filename" : change.field.charAt(0).toUpperCase() + change.field.slice(1)}</Tag>
                      <Tag type="outline" size="sm">{formatIssueType(change.issueType)}</Tag>
                    </div>

                    <div className="description-compare">
                      <div>
                        <div className="text-xs font-medium text-secondary flex-gap mb-1">
                          <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--cds-support-error)", display: "inline-block" }} />
                          Before
                        </div>
                        <div className="text-sm" style={{ background: "var(--cds-support-error-inverse, #fff1f1)", padding: "0.75rem", borderRadius: "4px", border: "1px solid var(--cds-support-error)", wordBreak: "break-all" }}>
                          {change.field === "description"
                            ? stripHtml(change.before).substring(0, 200) || "(empty)"
                            : change.before || "(empty)"}
                          {change.field === "description" && stripHtml(change.before).length > 200 && "..."}
                        </div>
                      </div>

                      <div>
                        <div className="text-xs font-medium text-secondary flex-gap mb-1">
                          <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--cds-interactive)", display: "inline-block" }} />
                          After
                        </div>
                        <div className="text-sm" style={{ background: "var(--cds-support-success-inverse, #defbe6)", padding: "0.75rem", borderRadius: "4px", border: "1px solid var(--cds-support-success)", wordBreak: "break-all" }}>
                          {change.after}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", justifyContent: "center", marginTop: "0.5rem" }}>
                      <ArrowRight className="w-4 h-4 text-secondary" style={{ display: "none" }} />
                    </div>
                  </div>
                ))}

                <div style={{ display: "flex", justifyContent: "flex-end", paddingTop: "0.5rem", gap: "0.5rem" }}>
                  <Button
                    kind="secondary"
                    size="sm"
                    onClick={() => setPendingChanges([])}
                    data-testid="button-discard-changes"
                  >
                    Discard
                  </Button>
                  <Button
                    kind="primary"
                    size="sm"
                    onClick={() => applyChangesMutation.mutate(pendingChanges)}
                    disabled={applyChangesMutation.isPending}
                    data-testid="button-apply-changes-bottom"
                    renderIcon={() => applyChangesMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  >
                    Apply All Changes
                  </Button>
                </div>
              </div>
            </Tile>
          )}
        </div>
      </div>
    </div>
  );
}
