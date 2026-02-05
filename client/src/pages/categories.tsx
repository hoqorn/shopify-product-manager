import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Sparkles, Check, FolderPlus, Package, ChevronDown, ChevronUp, AlertCircle, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface CategorySuggestion {
  name: string;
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

export default function Categories() {
  const { toast } = useToast();
  const [suggestedCategories, setSuggestedCategories] = useState<CategorySuggestion[]>([]);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [createdCategories, setCreatedCategories] = useState<Set<string>>(new Set());
  const [creatingCategories, setCreatingCategories] = useState<Set<string>>(new Set());
  const [aiProvider, setAiProvider] = useState<string>("");

  const { data: collections, isLoading: collectionsLoading, isError: collectionsError, refetch: refetchCollections } = useQuery<Collection[]>({
    queryKey: ["/api/collections"],
  });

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
        toast({
          title: "Categories Generated",
          description: `AI suggested ${data.categories.length} categories for ${data.productCount} products.`,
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
    for (const category of suggestedCategories) {
      if (!createdCategories.has(category.name) && !creatingCategories.has(category.name)) {
        createMutation.mutate({ name: category.name, productIds: category.productIds });
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
  };

  const isCreatingAny = creatingCategories.size > 0;
  const allCreated = createdCategories.size === suggestedCategories.length && suggestedCategories.length > 0;

  return (
    <div className="p-6 space-y-6" data-testid="page-categories">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-page-title">Product Categories</h1>
          <p className="text-muted-foreground" data-testid="text-page-description">
            AI-powered product categorization with Shopify collection sync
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
              Suggest Categories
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
                  Suggested Categories
                </CardTitle>
                <CardDescription data-testid="text-ai-provider">
                  Generated by {aiProvider}. Review and approve to create in Shopify.
                </CardDescription>
              </div>
              <Button
                variant="default"
                onClick={handleCreateAll}
                disabled={isCreatingAny || allCreated}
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
                    Create All in Shopify
                  </>
                )}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {suggestedCategories.map((category, idx) => {
              const isExpanded = expandedCategories.has(category.name);
              const isCreated = createdCategories.has(category.name);
              const isCreating = creatingCategories.has(category.name);

              return (
                <Collapsible key={category.name} open={isExpanded}>
                  <div 
                    className={`border rounded-lg p-4 ${isCreated ? "bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800" : ""}`}
                    data-testid={`category-item-${idx}`}
                  >
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-3">
                        <CollapsibleTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => toggleExpanded(category.name)}
                            data-testid={`button-expand-category-${idx}`}
                          >
                            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </Button>
                        </CollapsibleTrigger>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium" data-testid={`text-category-name-${idx}`}>{category.name}</span>
                            <Badge variant="outline" data-testid={`badge-category-status-${idx}`}>
                              {isCreated ? "Created" : "New category"}
                            </Badge>
                            <Badge variant="secondary" data-testid={`badge-product-count-${idx}`}>
                              {category.productIds.length} products
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground" data-testid={`text-confidence-${idx}`}>
                            Confidence: {Math.round(category.confidence * 100)}%
                          </p>
                        </div>
                      </div>
                      <Button
                        variant={isCreated ? "outline" : "default"}
                        size="sm"
                        onClick={() => handleCreateCategory(category)}
                        disabled={isCreating || isCreated}
                        data-testid={`button-create-category-${idx}`}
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
                            Create in Shopify
                          </>
                        )}
                      </Button>
                    </div>
                    <CollapsibleContent>
                      <div className="mt-4 pl-12 space-y-2">
                        <p className="text-sm font-medium text-muted-foreground">Products in this category:</p>
                        <div className="grid gap-2">
                          {category.productTitles.map((title, titleIdx) => (
                            <div key={titleIdx} className="flex items-center gap-2 text-sm" data-testid={`product-item-${idx}-${titleIdx}`}>
                              <Package className="h-4 w-4 text-muted-foreground" />
                              <span>{title}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </CollapsibleContent>
                  </div>
                </Collapsible>
              );
            })}
          </CardContent>
        </Card>
      )}

      {suggestedCategories.length === 0 && !suggestMutation.isPending && (
        <Card data-testid="card-empty-state">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Sparkles className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2" data-testid="text-empty-title">No Categories Suggested Yet</h3>
            <p className="text-muted-foreground text-center max-w-md mb-4" data-testid="text-empty-description">
              Click "Suggest Categories" to use AI to analyze your products and group them into logical categories.
            </p>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <AlertCircle className="h-4 w-4" />
              Categories are previewed first - only created in Shopify when you approve.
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
          ) : collections && collections.length > 0 ? (
            <div className="grid gap-3">
              {collections.map((collection, idx) => (
                <div key={collection.id} className="flex items-center justify-between p-3 border rounded-lg" data-testid={`collection-item-${idx}`}>
                  <div>
                    <span className="font-medium" data-testid={`text-collection-title-${idx}`}>{collection.title}</span>
                    <p className="text-sm text-muted-foreground" data-testid={`text-collection-handle-${idx}`}>/{collection.handle}</p>
                  </div>
                  <Badge variant="secondary" data-testid={`badge-collection-count-${idx}`}>{collection.productsCount} products</Badge>
                </div>
              ))}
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
