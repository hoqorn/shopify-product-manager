import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Sparkles, Check, FolderPlus, Package, ChevronDown, ChevronUp, AlertCircle, AlertTriangle, Link2, FileText, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface Shop {
  id: string;
  shopDomain: string;
  accessToken: string;
}

interface CategorySuggestion {
  name: string;
  handle: string;
  description: string;
  tier: number;
  parentCategory: string | null;
  productIds: string[];
  productTitles: string[];
  confidence: number;
}

interface SuggestResponse {
  categories: CategorySuggestion[];
  aiProvider: string;
  productCount: number;
}

interface Collection {
  id: string;
  title: string;
  handle: string;
  productsCount: number;
}

const SYSTEM_COLLECTION_PATTERNS = [
  /chatgpt/i,
  /ai product description/i,
  /all products/i,
  /frontpage/i,
  /home page/i,
];

const tierColors: Record<number, string> = {
  1: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  2: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  3: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
};

const tierLabels: Record<number, string> = {
  1: "Parent",
  2: "Subcategory",
  3: "Specific",
};

export default function Categories() {
  const { toast } = useToast();
  const [suggestedCategories, setSuggestedCategories] = useState<CategorySuggestion[]>([]);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [createdCategories, setCreatedCategories] = useState<Set<string>>(new Set());
  const [creatingCategories, setCreatingCategories] = useState<Set<string>>(new Set());
  const [aiProvider, setAiProvider] = useState<string>("");

  const { data: shop } = useQuery<Shop>({
    queryKey: ["/api/shop"],
  });

  const { data: collections, isLoading: collectionsLoading, isError: collectionsError, refetch: refetchCollections } = useQuery<Collection[]>({
    queryKey: ["/api/collections"],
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

  const suggestMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/categories/suggest");
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to generate suggestions");
      }
      return response.json() as Promise<SuggestResponse>;
    },
    onSuccess: (data) => {
      setSuggestedCategories(data.categories);
      setAiProvider(data.aiProvider);
      setCreatedCategories(new Set());
      setCreatingCategories(new Set());
      if (data.categories.length === 0) {
        toast({
          title: "No Categories Suggested",
          description: "Could not generate category suggestions. Try again or add more products.",
        });
      } else {
        const tierCounts = data.categories.reduce((acc, cat) => {
          acc[cat.tier] = (acc[cat.tier] || 0) + 1;
          return acc;
        }, {} as Record<number, number>);
        toast({
          title: "SEO Categories Generated",
          description: `Created ${data.categories.length} categories: ${tierCounts[1] || 0} parent, ${tierCounts[2] || 0} sub, ${tierCounts[3] || 0} specific`,
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to generate category suggestions.",
        variant: "destructive",
      });
    },
  });

  const createMutation = useMutation({
    mutationFn: async ({ name, productIds }: { name: string; productIds: string[] }) => {
      setCreatingCategories((prev) => new Set(prev).add(name));
      const response = await apiRequest("POST", "/api/categories/create", { name, productIds });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to create category");
      }
      return response.json();
    },
    onSuccess: (data, variables) => {
      setCreatingCategories((prev) => {
        const next = new Set(prev);
        next.delete(variables.name);
        return next;
      });
      setCreatedCategories((prev) => new Set(prev).add(variables.name));
      queryClient.invalidateQueries({ queryKey: ["/api/collections"] });
      
      let description = `"${variables.name}" created in Shopify with ${data.productsAdded} products.`;
      if (data.productsFailed > 0) {
        description += ` (${data.productsFailed} products failed to add)`;
      }
      
      toast({
        title: "Category Created",
        description,
      });
    },
    onError: (error: Error, variables) => {
      setCreatingCategories((prev) => {
        const next = new Set(prev);
        next.delete(variables.name);
        return next;
      });
      toast({
        title: "Error",
        description: error.message || "Failed to create category in Shopify.",
        variant: "destructive",
      });
    },
  });

  const toggleExpanded = (name: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(name)) {
        next.delete(name);
      } else {
        next.add(name);
      }
      return next;
    });
  };

  const handleCreateCategory = (category: CategorySuggestion) => {
    if (creatingCategories.has(category.name) || createdCategories.has(category.name)) {
      return;
    }
    createMutation.mutate({ name: category.name, productIds: category.productIds });
  };

  const handleCreateAll = async () => {
    const sortedCategories = [...suggestedCategories].sort((a, b) => a.tier - b.tier);
    for (const category of sortedCategories) {
      if (!createdCategories.has(category.name) && !creatingCategories.has(category.name)) {
        createMutation.mutate({ name: category.name, productIds: category.productIds });
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
  };

  const isCreatingAny = creatingCategories.size > 0;
  const categoriesWithProducts = suggestedCategories.filter(c => c.productIds.length > 0);
  const allCreated = createdCategories.size === categoriesWithProducts.length && categoriesWithProducts.length > 0;

  const groupedByTier = suggestedCategories.reduce((acc, cat) => {
    if (!acc[cat.tier]) acc[cat.tier] = [];
    acc[cat.tier].push(cat);
    return acc;
  }, {} as Record<number, CategorySuggestion[]>);

  return (
    <div className="p-6 space-y-6" data-testid="page-categories">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-page-title">SEO Product Categories</h1>
          <p className="text-muted-foreground" data-testid="text-page-description">
            AI-powered hierarchical categories with SEO-optimized names and descriptions
          </p>
        </div>
        <Button
          onClick={() => suggestMutation.mutate()}
          disabled={suggestMutation.isPending}
          data-testid="button-suggest-categories"
        >
          {suggestMutation.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <Sparkles className="mr-2 h-4 w-4" />
              Suggest SEO Categories
            </>
          )}
        </Button>
      </div>

      {suggestedCategories.length > 0 && (
        <Card data-testid="card-suggested-categories">
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FolderPlus className="h-5 w-5" />
                  SEO Category Hierarchy
                </CardTitle>
                <CardDescription data-testid="text-ai-provider">
                  Generated by {aiProvider}. All tiers with SEO-friendly handles and descriptions.
                </CardDescription>
              </div>
              <Button
                variant="default"
                onClick={handleCreateAll}
                disabled={isCreatingAny || allCreated || categoriesWithProducts.length === 0}
                data-testid="button-create-all"
              >
                {allCreated ? (
                  <>
                    <Check className="mr-2 h-4 w-4" />
                    All Created
                  </>
                ) : isCreatingAny ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <FolderPlus className="mr-2 h-4 w-4" />
                    Create All ({categoriesWithProducts.length})
                  </>
                )}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {[1, 2, 3].map((tier) => {
              const tierCategories = groupedByTier[tier];
              if (!tierCategories || tierCategories.length === 0) return null;
              
              return (
                <div key={tier} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Badge className={tierColors[tier]} data-testid={`badge-tier-${tier}`}>
                      Tier {tier}: {tierLabels[tier]}
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      ({tierCategories.length} categories)
                    </span>
                  </div>
                  
                  {tierCategories.map((category, idx) => {
                    const isExpanded = expandedCategories.has(category.name);
                    const isCreated = createdCategories.has(category.name);
                    const isCreating = creatingCategories.has(category.name);
                    const hasProducts = category.productIds.length > 0;
                    const globalIdx = suggestedCategories.indexOf(category);

                    return (
                      <Collapsible key={category.name} open={isExpanded}>
                        <div 
                          className={`border rounded-lg p-4 ${tier > 1 ? `ml-${(tier - 1) * 4}` : ""} ${isCreated ? "bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800" : ""}`}
                          style={{ marginLeft: (tier - 1) * 16 }}
                          data-testid={`category-item-${globalIdx}`}
                        >
                          <div className="flex items-start justify-between flex-wrap gap-2">
                            <div className="flex items-start gap-3 flex-1">
                              <CollapsibleTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => toggleExpanded(category.name)}
                                  data-testid={`button-expand-category-${globalIdx}`}
                                >
                                  {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                </Button>
                              </CollapsibleTrigger>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-medium" data-testid={`text-category-name-${globalIdx}`}>{category.name}</span>
                                  {!hasProducts && (
                                    <Badge variant="outline" className="text-xs">Parent only</Badge>
                                  )}
                                  {hasProducts && (
                                    <Badge variant={isCreated ? "default" : "outline"} data-testid={`badge-category-status-${globalIdx}`}>
                                      {isCreated ? "Created" : "New"}
                                    </Badge>
                                  )}
                                  <Badge variant="secondary" data-testid={`badge-product-count-${globalIdx}`}>
                                    {category.productIds.length} products
                                  </Badge>
                                </div>
                                
                                <div className="mt-2 space-y-1">
                                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Link2 className="h-3 w-3" />
                                    <code className="bg-muted px-1 rounded text-xs" data-testid={`text-handle-${globalIdx}`}>/{category.handle}</code>
                                  </div>
                                  <div className="flex items-start gap-2 text-sm text-muted-foreground">
                                    <FileText className="h-3 w-3 mt-0.5 flex-shrink-0" />
                                    <span data-testid={`text-description-${globalIdx}`}>{category.description}</span>
                                  </div>
                                  {category.parentCategory && (
                                    <p className="text-xs text-muted-foreground">
                                      Parent: {category.parentCategory}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                            {hasProducts && (
                              <Button
                                variant={isCreated ? "outline" : "default"}
                                size="sm"
                                onClick={() => handleCreateCategory(category)}
                                disabled={isCreating || isCreated}
                                data-testid={`button-create-category-${globalIdx}`}
                              >
                                {isCreated ? (
                                  <>
                                    <Check className="mr-2 h-4 w-4" />
                                    Created
                                  </>
                                ) : isCreating ? (
                                  <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Creating...
                                  </>
                                ) : (
                                  <>
                                    <FolderPlus className="mr-2 h-4 w-4" />
                                    Create
                                  </>
                                )}
                              </Button>
                            )}
                          </div>
                          <CollapsibleContent>
                            <div className="mt-4 pl-12 space-y-2">
                              {category.productIds.length > 0 ? (
                                <>
                                  <p className="text-sm font-medium text-muted-foreground">Products in this category:</p>
                                  <div className="grid gap-2">
                                    {category.productTitles.map((title, titleIdx) => (
                                      <div key={titleIdx} className="flex items-center gap-2 text-sm" data-testid={`product-item-${globalIdx}-${titleIdx}`}>
                                        <Package className="h-4 w-4 text-muted-foreground" />
                                        <span>{title}</span>
                                      </div>
                                    ))}
                                  </div>
                                </>
                              ) : (
                                <p className="text-sm text-muted-foreground italic">
                                  This is a parent category. Products are organized in subcategories below.
                                </p>
                              )}
                            </div>
                          </CollapsibleContent>
                        </div>
                      </Collapsible>
                    );
                  })}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {suggestedCategories.length === 0 && !suggestMutation.isPending && (
        <Card data-testid="card-empty-state">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Sparkles className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2" data-testid="text-empty-title">No SEO Categories Yet</h3>
            <p className="text-muted-foreground text-center max-w-md mb-4" data-testid="text-empty-description">
              Click "Suggest SEO Categories" to generate a hierarchical category structure with SEO-optimized names, handles, and descriptions.
            </p>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <AlertCircle className="h-4 w-4" />
              Creates all tier levels: Parent, Subcategory, and Specific categories.
            </div>
          </CardContent>
        </Card>
      )}

      <Card data-testid="card-existing-collections">
        <CardHeader>
          <CardTitle data-testid="text-collections-title">Existing Shopify Collections</CardTitle>
          <CardDescription data-testid="text-collections-description">
            Collections already created in your Shopify store
          </CardDescription>
        </CardHeader>
        <CardContent>
          {collectionsLoading ? (
            <div className="flex items-center justify-center py-8" data-testid="loading-collections">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : collectionsError ? (
            <div className="flex flex-col items-center justify-center py-8 text-center" data-testid="error-collections">
              <AlertTriangle className="h-8 w-8 text-destructive mb-2" />
              <p className="text-muted-foreground mb-3">Failed to load Shopify collections</p>
              <Button variant="outline" size="sm" onClick={() => refetchCollections()} data-testid="button-retry-collections">
                Try Again
              </Button>
            </div>
          ) : filteredCollections && filteredCollections.length > 0 ? (
            <div className="grid gap-3">
              {filteredCollections.map((collection, idx) => {
                const adminUrl = getShopifyCollectionUrl(collection.id);
                const storefrontUrl = getStorefrontCollectionUrl(collection.handle);
                return (
                  <div key={collection.id} className="flex items-center justify-between p-3 border rounded-lg" data-testid={`collection-item-${idx}`}>
                    <div className="flex-1">
                      <span className="font-medium" data-testid={`text-collection-title-${idx}`}>{collection.title}</span>
                      <p className="text-sm text-muted-foreground" data-testid={`text-collection-handle-${idx}`}>/{collection.handle}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {storefrontUrl && (
                        <a
                          href={storefrontUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted-foreground hover:text-primary transition-colors"
                          title="View on storefront"
                          data-testid={`link-storefront-${idx}`}
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                      {adminUrl && (
                        <a
                          href={adminUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted-foreground hover:text-primary transition-colors"
                          title="Edit in Shopify Admin"
                          data-testid={`link-admin-${idx}`}
                        >
                          <Link2 className="h-4 w-4" />
                        </a>
                      )}
                      <Badge variant="secondary" data-testid={`badge-collection-count-${idx}`}>{collection.productsCount} products</Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-muted-foreground text-center py-8" data-testid="text-no-collections">
              No collections found in your Shopify store.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
