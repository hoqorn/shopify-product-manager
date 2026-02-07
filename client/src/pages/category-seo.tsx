import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button, Tile, Tag, InlineLoading, Checkbox } from "@carbon/react";
import { Loader2, Sparkles, Check, FileText, ArrowRight, AlertTriangle, RefreshCw, CheckCircle2, ExternalLink, Link2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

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
    <div className="space-y-6" data-testid="page-category-seo">
      <div className="page-header">
        <div>
          <h1 data-testid="text-page-title">Category SEO Descriptions</h1>
          <p data-testid="text-page-description">
            Generate humanized, unique SEO descriptions for your Shopify collections
          </p>
        </div>
      </div>

      <Tile data-testid="card-collections">
        <div className="flex-between mb-4">
          <div>
            <h3 className="section-title flex-gap">
              <FileText style={{ width: 20, height: 20 }} />
              Shopify Collections
            </h3>
            <p className="section-description">
              Select collections to generate SEO-friendly descriptions
            </p>
          </div>
          <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
            <Button kind="tertiary" size="sm" onClick={selectAll} data-testid="button-select-all">
              Select All
            </Button>
            <Button kind="tertiary" size="sm" onClick={selectNone} data-testid="button-select-none">
              Clear
            </Button>
            <Button
              onClick={handleGenerate}
              disabled={generateMutation.isPending}
              data-testid="button-generate-descriptions"
              renderIcon={() => generateMutation.isPending ? <Loader2 className="animate-spin" style={{ width: 16, height: 16 }} /> : <Sparkles style={{ width: 16, height: 16 }} />}
            >
              {generateMutation.isPending ? "Generating..." : `Generate Descriptions ${selectedCollections.size > 0 ? `(${selectedCollections.size})` : "(All)"}`}
            </Button>
          </div>
        </div>
        <div>
          {collectionsLoading ? (
            <div className="loading-spinner" data-testid="loading-collections">
              <InlineLoading description="Loading collections..." />
            </div>
          ) : collectionsError ? (
            <div className="empty-state" data-testid="error-collections">
              <AlertTriangle />
              <p className="text-secondary mb-3">Failed to load collections</p>
              <Button kind="tertiary" size="sm" onClick={() => refetchCollections()} data-testid="button-retry">
                Try Again
              </Button>
            </div>
          ) : filteredCollections && filteredCollections.length > 0 ? (
            <div className="space-y-4" style={{ maxHeight: '24rem', overflowY: 'auto' }}>
              {filteredCollections.map((collection, idx) => {
                const adminUrl = getShopifyCollectionUrl(collection.id);
                const storefrontUrl = getStorefrontCollectionUrl(collection.handle);
                const isSelected = selectedCollections.has(collection.id);
                return (
                  <Tile
                    key={collection.id}
                    style={{
                      cursor: 'pointer',
                      border: isSelected ? '2px solid var(--cds-interactive)' : undefined,
                      background: isSelected ? 'var(--cds-highlight)' : undefined,
                      padding: '0.75rem 1rem',
                    }}
                    onClick={() => toggleSelection(collection.id)}
                    data-testid={`collection-item-${idx}`}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                      <Checkbox
                        id={`checkbox-collection-${idx}`}
                        checked={isSelected}
                        onChange={() => toggleSelection(collection.id)}
                        labelText=""
                        data-testid={`checkbox-collection-${idx}`}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
                          <span className="font-medium" data-testid={`text-collection-title-${idx}`}>{collection.title}</span>
                          <Tag type="gray" size="sm">
                            {collection.collectionType}
                          </Tag>
                          <Tag type="outline" size="sm">
                            {collection.productsCount} products
                          </Tag>
                          {storefrontUrl && (
                            <a
                              href={storefrontUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              title="View on storefront"
                              data-testid={`link-storefront-${idx}`}
                            >
                              <ExternalLink style={{ width: 14, height: 14 }} />
                            </a>
                          )}
                          {adminUrl && (
                            <a
                              href={adminUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              title="Edit in Shopify Admin"
                              data-testid={`link-admin-${idx}`}
                            >
                              <Link2 style={{ width: 14, height: 14 }} />
                            </a>
                          )}
                        </div>
                        <p className="text-sm text-secondary truncate" data-testid={`text-collection-handle-${idx}`}>
                          /{collection.handle}
                        </p>
                        {collection.bodyHtml ? (
                          <p className="text-xs text-secondary mt-1" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            Current: {collection.bodyHtml.replace(/<[^>]*>/g, '').slice(0, 100)}...
                          </p>
                        ) : (
                          <p className="text-xs mt-1" style={{ color: 'var(--cds-support-warning)' }}>
                            No description set
                          </p>
                        )}
                      </div>
                    </div>
                  </Tile>
                );
              })}
            </div>
          ) : (
            <p className="text-secondary text-center" style={{ padding: '2rem 0' }} data-testid="text-no-collections">
              No collections found. Create some categories first.
            </p>
          )}
        </div>
      </Tile>

      {generatedDescriptions.length > 0 && (
        <Tile data-testid="card-generated-descriptions">
          <div className="flex-between mb-4">
            <div>
              <h3 className="section-title flex-gap">
                <Sparkles style={{ width: 20, height: 20 }} />
                Generated Descriptions
              </h3>
              <p className="section-description" data-testid="text-ai-provider">
                Humanized, unique descriptions by {aiProvider}
              </p>
            </div>
            <Button
              onClick={handleApplyAll}
              disabled={isApplying || allApplied}
              data-testid="button-apply-all"
              renderIcon={() => allApplied ? <CheckCircle2 style={{ width: 16, height: 16 }} /> : isApplying ? <Loader2 className="animate-spin" style={{ width: 16, height: 16 }} /> : <RefreshCw style={{ width: 16, height: 16 }} />}
            >
              {allApplied ? "All Applied" : isApplying ? "Applying..." : "Apply All to Shopify"}
            </Button>
          </div>
          <div className="space-y-4">
            {generatedDescriptions.map((desc, idx) => {
              const isApplied = appliedDescriptions.has(desc.id);
              
              return (
                <Tile
                  key={desc.id}
                  style={{
                    border: isApplied ? '1px solid var(--cds-support-success)' : undefined,
                    background: isApplied ? 'var(--cds-notification-background-success, rgba(36, 161, 72, 0.1))' : undefined,
                  }}
                  data-testid={`description-item-${idx}`}
                >
                  <div className="flex-between" style={{ alignItems: 'flex-start' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="flex-gap mb-2" style={{ flexWrap: 'wrap' }}>
                        <span className="font-medium" data-testid={`text-desc-title-${idx}`}>{desc.title}</span>
                        {isApplied && (
                          <Tag type="green">
                            <Check style={{ width: 12, height: 12, marginRight: 4 }} />
                            Applied
                          </Tag>
                        )}
                      </div>
                      
                      <div className="description-compare">
                        <div>
                          <p className="text-xs font-medium text-secondary mb-1">Current Description</p>
                          <div
                            style={{ background: 'var(--cds-layer-02)', padding: '0.75rem', borderRadius: 4, maxHeight: '8rem', overflowY: 'auto', fontSize: '0.875rem' }}
                            data-testid={`text-current-desc-${idx}`}
                          >
                            {desc.currentDescription ? (
                              <div dangerouslySetInnerHTML={{ __html: desc.currentDescription }} />
                            ) : (
                              <span className="text-secondary" style={{ fontStyle: 'italic' }}>No description</span>
                            )}
                          </div>
                        </div>
                        
                        <div>
                          <div className="flex-gap mb-1">
                            <ArrowRight style={{ width: 12, height: 12, color: 'var(--cds-interactive)' }} />
                            <p className="text-xs font-medium" style={{ color: 'var(--cds-interactive)' }}>New SEO Description</p>
                          </div>
                          <div
                            style={{ background: 'var(--cds-highlight)', border: '1px solid var(--cds-interactive)', padding: '0.75rem', borderRadius: 4, maxHeight: '8rem', overflowY: 'auto', fontSize: '0.875rem' }}
                            data-testid={`text-new-desc-${idx}`}
                            dangerouslySetInnerHTML={{ __html: desc.generatedDescription }}
                          />
                        </div>
                      </div>
                    </div>
                    
                    <Button
                      kind={isApplied ? "tertiary" : "primary"}
                      size="sm"
                      onClick={() => applyMutation.mutate(desc)}
                      disabled={applyMutation.isPending || isApplied}
                      data-testid={`button-apply-${idx}`}
                      renderIcon={() => isApplied ? <Check style={{ width: 16, height: 16 }} /> : applyMutation.isPending ? <Loader2 className="animate-spin" style={{ width: 16, height: 16 }} /> : <RefreshCw style={{ width: 16, height: 16 }} />}
                    >
                      {isApplied ? "Applied" : applyMutation.isPending ? "Applying..." : "Apply"}
                    </Button>
                  </div>
                </Tile>
              );
            })}
          </div>
        </Tile>
      )}

      {generatedDescriptions.length === 0 && !generateMutation.isPending && (
        <Tile data-testid="card-empty-state">
          <div className="empty-state">
            <FileText />
            <h3 data-testid="text-empty-title">No Descriptions Generated Yet</h3>
            <p data-testid="text-empty-description">
              Select collections above and click "Generate Descriptions" to create humanized, unique SEO content that will be written directly to your Shopify collections.
            </p>
          </div>
        </Tile>
      )}
    </div>
  );
}
