import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button, Tile, Tag, InlineLoading } from "@carbon/react";
import { Loader2, Sparkles, Check, FolderPlus, Package, ChevronDown, ChevronUp, AlertCircle, AlertTriangle, Link2, FileText, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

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

const tierTagType: Record<number, "blue" | "purple" | "warm-gray"> = {
  1: "blue",
  2: "purple",
  3: "warm-gray",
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
    <div className="space-y-6" data-testid="page-categories">
      <div className="page-header">
        <div>
          <h1 data-testid="text-page-title">SEO Product Categories</h1>
          <p data-testid="text-page-description">
            AI-powered hierarchical categories with SEO-optimized names and descriptions
          </p>
        </div>
        <Button
          onClick={() => suggestMutation.mutate()}
          disabled={suggestMutation.isPending}
          data-testid="button-suggest-categories"
          renderIcon={() => suggestMutation.isPending ? <Loader2 className="animate-spin" style={{ width: 16, height: 16 }} /> : <Sparkles style={{ width: 16, height: 16 }} />}
        >
          {suggestMutation.isPending ? "Analyzing..." : "Suggest SEO Categories"}
        </Button>
      </div>

      {suggestedCategories.length > 0 && (
        <Tile data-testid="card-suggested-categories">
          <div className="flex-between mb-4">
            <div>
              <h3 className="section-title flex-gap">
                <FolderPlus style={{ width: 20, height: 20 }} />
                SEO Category Hierarchy
              </h3>
              <p className="section-description" data-testid="text-ai-provider">
                Generated by {aiProvider}. All tiers with SEO-friendly handles and descriptions.
              </p>
            </div>
            <Button
              onClick={handleCreateAll}
              disabled={isCreatingAny || allCreated || categoriesWithProducts.length === 0}
              data-testid="button-create-all"
              renderIcon={() => allCreated ? <Check style={{ width: 16, height: 16 }} /> : isCreatingAny ? <Loader2 className="animate-spin" style={{ width: 16, height: 16 }} /> : <FolderPlus style={{ width: 16, height: 16 }} />}
            >
              {allCreated ? "All Created" : isCreatingAny ? "Creating..." : `Create All (${categoriesWithProducts.length})`}
            </Button>
          </div>
          <div className="space-y-6">
            {[1, 2, 3].map((tier) => {
              const tierCategories = groupedByTier[tier];
              if (!tierCategories || tierCategories.length === 0) return null;
              
              return (
                <div key={tier} className="space-y-4">
                  <div className="flex-gap">
                    <Tag type={tierTagType[tier]} data-testid={`badge-tier-${tier}`}>
                      Tier {tier}: {tierLabels[tier]}
                    </Tag>
                    <span className="text-secondary text-sm">
                      ({tierCategories.length} categories)
                    </span>
                  </div>
                  
                  {tierCategories.map((category) => {
                    const isExpanded = expandedCategories.has(category.name);
                    const isCreated = createdCategories.has(category.name);
                    const isCreating = creatingCategories.has(category.name);
                    const hasProducts = category.productIds.length > 0;
                    const globalIdx = suggestedCategories.indexOf(category);

                    return (
                      <Tile
                        key={category.name}
                        style={{
                          marginLeft: (tier - 1) * 16,
                          border: isCreated ? '1px solid var(--cds-support-success)' : undefined,
                          background: isCreated ? 'var(--cds-notification-background-success, rgba(36, 161, 72, 0.1))' : undefined,
                        }}
                        data-testid={`category-item-${globalIdx}`}
                      >
                        <div className="flex-between">
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', flex: 1 }}>
                            <Button
                              kind="ghost"
                              size="sm"
                              hasIconOnly
                              renderIcon={() => isExpanded ? <ChevronUp style={{ width: 16, height: 16 }} /> : <ChevronDown style={{ width: 16, height: 16 }} />}
                              iconDescription="Toggle details"
                              onClick={() => toggleExpanded(category.name)}
                              data-testid={`button-expand-category-${globalIdx}`}
                            />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
                                <span className="font-medium" data-testid={`text-category-name-${globalIdx}`}>{category.name}</span>
                                {!hasProducts && (
                                  <Tag type="outline">Parent only</Tag>
                                )}
                                {hasProducts && (
                                  <Tag type={isCreated ? "green" : "outline"} data-testid={`badge-category-status-${globalIdx}`}>
                                    {isCreated ? "Created" : "New"}
                                  </Tag>
                                )}
                                <Tag type="gray" data-testid={`badge-product-count-${globalIdx}`}>
                                  {category.productIds.length} products
                                </Tag>
                              </div>
                              
                              <div className="mt-2 space-y-4">
                                <div className="flex-gap text-sm text-secondary">
                                  <Link2 style={{ width: 12, height: 12 }} />
                                  <code style={{ background: 'var(--cds-layer-02)', padding: '0 4px', borderRadius: 4, fontSize: '0.75rem' }} data-testid={`text-handle-${globalIdx}`}>/{category.handle}</code>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }} className="text-sm text-secondary">
                                  <FileText style={{ width: 12, height: 12, marginTop: 2, flexShrink: 0 }} />
                                  <span data-testid={`text-description-${globalIdx}`}>{category.description}</span>
                                </div>
                                {category.parentCategory && (
                                  <p className="text-xs text-secondary">
                                    Parent: {category.parentCategory}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                          {hasProducts && (
                            <Button
                              kind={isCreated ? "tertiary" : "primary"}
                              size="sm"
                              onClick={() => handleCreateCategory(category)}
                              disabled={isCreating || isCreated}
                              data-testid={`button-create-category-${globalIdx}`}
                              renderIcon={() => isCreated ? <Check style={{ width: 16, height: 16 }} /> : isCreating ? <Loader2 className="animate-spin" style={{ width: 16, height: 16 }} /> : <FolderPlus style={{ width: 16, height: 16 }} />}
                            >
                              {isCreated ? "Created" : isCreating ? "Creating..." : "Create"}
                            </Button>
                          )}
                        </div>
                        {isExpanded && (
                          <div className="mt-4" style={{ paddingLeft: '3rem' }}>
                            {category.productIds.length > 0 ? (
                              <div className="space-y-4">
                                <p className="text-sm font-medium text-secondary">Products in this category:</p>
                                <div className="space-y-4">
                                  {category.productTitles.map((title, titleIdx) => (
                                    <div key={titleIdx} className="flex-gap text-sm" data-testid={`product-item-${globalIdx}-${titleIdx}`}>
                                      <Package style={{ width: 16, height: 16 }} className="text-secondary" />
                                      <span>{title}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ) : (
                              <p className="text-sm text-secondary" style={{ fontStyle: 'italic' }}>
                                This is a parent category. Products are organized in subcategories below.
                              </p>
                            )}
                          </div>
                        )}
                      </Tile>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </Tile>
      )}

      {suggestedCategories.length === 0 && !suggestMutation.isPending && (
        <Tile data-testid="card-empty-state">
          <div className="empty-state">
            <Sparkles />
            <h3 data-testid="text-empty-title">No SEO Categories Yet</h3>
            <p data-testid="text-empty-description">
              Click "Suggest SEO Categories" to generate a hierarchical category structure with SEO-optimized names, handles, and descriptions.
            </p>
            <div className="flex-gap text-sm text-secondary mt-4">
              <AlertCircle style={{ width: 16, height: 16 }} />
              Creates all tier levels: Parent, Subcategory, and Specific categories.
            </div>
          </div>
        </Tile>
      )}

      <Tile data-testid="card-existing-collections">
        <h3 className="section-title" data-testid="text-collections-title">Existing Shopify Collections</h3>
        <p className="section-description" data-testid="text-collections-description">
          Collections already created in your Shopify store
        </p>
        <div>
          {collectionsLoading ? (
            <div className="loading-spinner" data-testid="loading-collections">
              <InlineLoading description="Loading collections..." />
            </div>
          ) : collectionsError ? (
            <div className="empty-state" data-testid="error-collections">
              <AlertTriangle />
              <p className="text-secondary mb-3">Failed to load Shopify collections</p>
              <Button kind="tertiary" size="sm" onClick={() => refetchCollections()} data-testid="button-retry-collections">
                Try Again
              </Button>
            </div>
          ) : filteredCollections && filteredCollections.length > 0 ? (
            <div className="space-y-4">
              {filteredCollections.map((collection, idx) => {
                const adminUrl = getShopifyCollectionUrl(collection.id);
                const storefrontUrl = getStorefrontCollectionUrl(collection.handle);
                return (
                  <Tile key={collection.id} style={{ padding: '0.75rem 1rem' }} data-testid={`collection-item-${idx}`}>
                    <div className="flex-between">
                      <div style={{ flex: 1 }}>
                        <span className="font-medium" data-testid={`text-collection-title-${idx}`}>{collection.title}</span>
                        <p className="text-sm text-secondary" data-testid={`text-collection-handle-${idx}`}>/{collection.handle}</p>
                      </div>
                      <div className="flex-gap">
                        {storefrontUrl && (
                          <a
                            href={storefrontUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="View on storefront"
                            data-testid={`link-storefront-${idx}`}
                          >
                            <ExternalLink style={{ width: 16, height: 16 }} />
                          </a>
                        )}
                        {adminUrl && (
                          <a
                            href={adminUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Edit in Shopify Admin"
                            data-testid={`link-admin-${idx}`}
                          >
                            <Link2 style={{ width: 16, height: 16 }} />
                          </a>
                        )}
                        <Tag type="gray" data-testid={`badge-collection-count-${idx}`}>{collection.productsCount} products</Tag>
                      </div>
                    </div>
                  </Tile>
                );
              })}
            </div>
          ) : (
            <p className="text-secondary text-center" style={{ padding: '2rem 0' }} data-testid="text-no-collections">
              No collections found in your Shopify store.
            </p>
          )}
        </div>
      </Tile>
    </div>
  );
}
