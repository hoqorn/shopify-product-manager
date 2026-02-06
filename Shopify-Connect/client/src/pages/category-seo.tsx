import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Sparkles, Check, FileText, ArrowRight, AlertTriangle, RefreshCw, CheckCircle2, ExternalLink, Link2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Checkbox } from "@/components/ui/checkbox";

interface Shop {
  id: string;
  shopDomain: string;
  accessToken: string;
}

interface CollectionDetail {
  id: string;
  title: string;
  handle: string;
  bodyHtml: string;
  productsCount: number;
  collectionType: 'custom' | 'smart';
}

interface CollectionDescription {
  id: string;
  title: string;
  handle: string;
  currentDescription: string;
  generatedDescription: string;
  collectionType: 'custom' | 'smart';
}

interface GenerateResponse {
  descriptions: CollectionDescription[];
  aiProvider: string;
  count: number;
}

const SYSTEM_COLLECTION_PATTERNS = [
  /chatgpt/i,
  /ai product description/i,
  /all products/i,
  /frontpage/i,
  /home page/i,
];

export default function CategorySeo() {
  const { toast } = useToast();
  const [selectedCollections, setSelectedCollections] = useState<Set<string>>(new Set());
  const [generatedDescriptions, setGeneratedDescriptions] = useState<CollectionDescription[]>([]);
  const [appliedDescriptions, setAppliedDescriptions] = useState<Set<string>>(new Set());
  const [aiProvider, setAiProvider] = useState<string>("");

  const { data: shop } = useQuery<Shop>({
    queryKey: ["/api/shop"],
  });

  const { data: collections, isLoading: collectionsLoading, isError: collectionsError, refetch: refetchCollections } = useQuery<CollectionDetail[]>({
    queryKey: ["/api/collections/details"],
  });

  const filteredCollections = useMemo(() => {
    if (!collections) return [];
    return collections.filter((col) => {
      const title = col.title.toLowerCase();
      return !SYSTEM_COLLECTION_PATTERNS.some((pattern) => pattern.test(title));
    });
  }, [collections]);

  const getShopifyCollectionUrl = (collectionId: string) => {
    if (!shop?.shopDomain) return null;
    const domain = shop.shopDomain.replace('.myshopify.com', '');
    return `https://admin.shopify.com/store/${domain}/collections/${collectionId}`;
  };

  const getStorefrontCollectionUrl = (handle: string) => {
    if (!shop?.shopDomain) return null;
    return `https://${shop.shopDomain}/collections/${handle}`;
  };

  const generateMutation = useMutation({
    mutationFn: async (collectionIds?: string[]) => {
      const response = await apiRequest("POST", "/api/collections/generate-descriptions", { collectionIds });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to generate descriptions");
      }
      return response.json() as Promise<GenerateResponse>;
    },
    onSuccess: (data) => {
      setGeneratedDescriptions(data.descriptions);
      setAiProvider(data.aiProvider);
      setAppliedDescriptions(new Set());
      toast({
        title: "Descriptions Generated",
        description: `AI created ${data.count} unique, humanized descriptions.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to generate descriptions.",
        variant: "destructive",
      });
    },
  });

  const applyMutation = useMutation({
    mutationFn: async (description: CollectionDescription) => {
      const response = await apiRequest("POST", "/api/collections/update-description", {
        collectionId: description.id,
        bodyHtml: description.generatedDescription,
        collectionType: description.collectionType,
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to apply description");
      }
      return response.json();
    },
    onSuccess: (_, variables) => {
      setAppliedDescriptions((prev) => new Set(prev).add(variables.id));
      queryClient.invalidateQueries({ queryKey: ["/api/collections/details"] });
      toast({
        title: "Description Applied",
        description: `"${variables.title}" updated in Shopify.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to apply description.",
        variant: "destructive",
      });
    },
  });

  const bulkApplyMutation = useMutation({
    mutationFn: async (descriptions: CollectionDescription[]) => {
      const response = await apiRequest("POST", "/api/collections/bulk-update-descriptions", { descriptions });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to bulk apply descriptions");
      }
      return response.json();
    },
    onSuccess: (data) => {
      const allIds = generatedDescriptions.map(d => d.id);
      setAppliedDescriptions(new Set(allIds));
      queryClient.invalidateQueries({ queryKey: ["/api/collections/details"] });
      toast({
        title: "Bulk Update Complete",
        description: `Updated ${data.updated} collections. ${data.failed > 0 ? `${data.failed} failed.` : ''}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to bulk apply descriptions.",
        variant: "destructive",
      });
    },
  });

  const toggleSelection = (id: string) => {
    setSelectedCollections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAll = () => {
    if (filteredCollections) {
      setSelectedCollections(new Set(filteredCollections.map(c => c.id)));
    }
  };

  const selectNone = () => {
    setSelectedCollections(new Set());
  };

  const handleGenerate = () => {
    const ids = selectedCollections.size > 0 ? Array.from(selectedCollections) : undefined;
    generateMutation.mutate(ids);
  };

  const handleApplyAll = () => {
    const unapplied = generatedDescriptions.filter(d => !appliedDescriptions.has(d.id));
    if (unapplied.length > 0) {
      bulkApplyMutation.mutate(unapplied);
    }
  };

  const allApplied = generatedDescriptions.length > 0 && appliedDescriptions.size === generatedDescriptions.length;
  const isApplying = applyMutation.isPending || bulkApplyMutation.isPending;

  return (
    <div className="p-6 space-y-6" data-testid="page-category-seo">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-page-title">Category SEO Descriptions</h1>
          <p className="text-muted-foreground" data-testid="text-page-description">
            Generate humanized, unique SEO descriptions for your Shopify collections
          </p>
        </div>
      </div>

      <Card data-testid="card-collections">
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Shopify Collections
              </CardTitle>
              <CardDescription>
                Select collections to generate SEO-friendly descriptions
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Button variant="outline" size="sm" onClick={selectAll} data-testid="button-select-all">
                Select All
              </Button>
              <Button variant="outline" size="sm" onClick={selectNone} data-testid="button-select-none">
                Clear
              </Button>
              <Button
                onClick={handleGenerate}
                disabled={generateMutation.isPending}
                data-testid="button-generate-descriptions"
              >
                {generateMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Generate Descriptions {selectedCollections.size > 0 ? `(${selectedCollections.size})` : "(All)"}
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {collectionsLoading ? (
            <div className="flex items-center justify-center py-8" data-testid="loading-collections">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : collectionsError ? (
            <div className="flex flex-col items-center justify-center py-8 text-center" data-testid="error-collections">
              <AlertTriangle className="h-8 w-8 text-destructive mb-2" />
              <p className="text-muted-foreground mb-3">Failed to load collections</p>
              <Button variant="outline" size="sm" onClick={() => refetchCollections()} data-testid="button-retry">
                Try Again
              </Button>
            </div>
          ) : filteredCollections && filteredCollections.length > 0 ? (
            <div className="grid gap-3 max-h-96 overflow-y-auto">
              {filteredCollections.map((collection, idx) => {
                const adminUrl = getShopifyCollectionUrl(collection.id);
                const storefrontUrl = getStorefrontCollectionUrl(collection.handle);
                return (
                  <div
                    key={collection.id}
                    className={`flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover-elevate ${selectedCollections.has(collection.id) ? "border-primary bg-primary/5" : ""}`}
                    onClick={() => toggleSelection(collection.id)}
                    data-testid={`collection-item-${idx}`}
                  >
                    <Checkbox
                      checked={selectedCollections.has(collection.id)}
                      onCheckedChange={() => toggleSelection(collection.id)}
                      data-testid={`checkbox-collection-${idx}`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium" data-testid={`text-collection-title-${idx}`}>{collection.title}</span>
                        <Badge variant="secondary" className="text-xs">
                          {collection.collectionType}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          {collection.productsCount} products
                        </Badge>
                        {storefrontUrl && (
                          <a
                            href={storefrontUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="text-muted-foreground hover:text-primary transition-colors"
                            title="View on storefront"
                            data-testid={`link-storefront-${idx}`}
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {adminUrl && (
                          <a
                            href={adminUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="text-muted-foreground hover:text-primary transition-colors"
                            title="Edit in Shopify Admin"
                            data-testid={`link-admin-${idx}`}
                          >
                            <Link2 className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground truncate" data-testid={`text-collection-handle-${idx}`}>
                        /{collection.handle}
                      </p>
                      {collection.bodyHtml ? (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                          Current: {collection.bodyHtml.replace(/<[^>]*>/g, '').slice(0, 100)}...
                        </p>
                      ) : (
                        <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">
                        No description set
                      </p>
                    )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-muted-foreground text-center py-8" data-testid="text-no-collections">
              No collections found. Create some categories first.
            </p>
          )}
        </CardContent>
      </Card>

      {generatedDescriptions.length > 0 && (
        <Card data-testid="card-generated-descriptions">
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5" />
                  Generated Descriptions
                </CardTitle>
                <CardDescription data-testid="text-ai-provider">
                  Humanized, unique descriptions by {aiProvider}
                </CardDescription>
              </div>
              <Button
                onClick={handleApplyAll}
                disabled={isApplying || allApplied}
                data-testid="button-apply-all"
              >
                {allApplied ? (
                  <>
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    All Applied
                  </>
                ) : isApplying ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Applying...
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Apply All to Shopify
                  </>
                )}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {generatedDescriptions.map((desc, idx) => {
              const isApplied = appliedDescriptions.has(desc.id);
              
              return (
                <div
                  key={desc.id}
                  className={`border rounded-lg p-4 ${isApplied ? "bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800" : ""}`}
                  data-testid={`description-item-${idx}`}
                >
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-2">
                        <span className="font-medium" data-testid={`text-desc-title-${idx}`}>{desc.title}</span>
                        {isApplied && (
                          <Badge variant="default" className="bg-green-600">
                            <Check className="mr-1 h-3 w-3" />
                            Applied
                          </Badge>
                        )}
                      </div>
                      
                      <div className="grid md:grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs font-medium text-muted-foreground mb-1">Current Description</p>
                          <div
                            className="text-sm bg-muted/50 p-3 rounded-md max-h-32 overflow-y-auto"
                            data-testid={`text-current-desc-${idx}`}
                          >
                            {desc.currentDescription ? (
                              <div dangerouslySetInnerHTML={{ __html: desc.currentDescription }} />
                            ) : (
                              <span className="text-muted-foreground italic">No description</span>
                            )}
                          </div>
                        </div>
                        
                        <div>
                          <div className="flex items-center gap-1 mb-1">
                            <ArrowRight className="h-3 w-3 text-primary" />
                            <p className="text-xs font-medium text-primary">New SEO Description</p>
                          </div>
                          <div
                            className="text-sm bg-primary/5 border border-primary/20 p-3 rounded-md max-h-32 overflow-y-auto"
                            data-testid={`text-new-desc-${idx}`}
                            dangerouslySetInnerHTML={{ __html: desc.generatedDescription }}
                          />
                        </div>
                      </div>
                    </div>
                    
                    <Button
                      variant={isApplied ? "outline" : "default"}
                      size="sm"
                      onClick={() => applyMutation.mutate(desc)}
                      disabled={applyMutation.isPending || isApplied}
                      data-testid={`button-apply-${idx}`}
                    >
                      {isApplied ? (
                        <>
                          <Check className="mr-2 h-4 w-4" />
                          Applied
                        </>
                      ) : applyMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Applying...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="mr-2 h-4 w-4" />
                          Apply
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {generatedDescriptions.length === 0 && !generateMutation.isPending && (
        <Card data-testid="card-empty-state">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2" data-testid="text-empty-title">No Descriptions Generated Yet</h3>
            <p className="text-muted-foreground text-center max-w-md" data-testid="text-empty-description">
              Select collections above and click "Generate Descriptions" to create humanized, unique SEO content that will be written directly to your Shopify collections.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
