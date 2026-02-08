import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Search as SearchIcon, RefreshCw, Trash2 } from "lucide-react";
import { ProductTable } from "@/components/product-table";
import { Button, Dropdown, Search, Modal } from "@carbon/react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Product, Shop } from "@shared/schema";

const statusItems = [
  { id: "all", text: "All Status" },
  { id: "active", text: "Active" },
  { id: "draft", text: "Draft" },
  { id: "archived", text: "Archived" },
];

const stockItems = [
  { id: "all", text: "All Stock" },
  { id: "in_stock", text: "In Stock" },
  { id: "low_stock", text: "Low Stock" },
  { id: "out_of_stock", text: "Out of Stock" },
];

export default function Products() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [stockFilter, setStockFilter] = useState<string>("all");
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [showClearModal, setShowClearModal] = useState(false);
  const { toast } = useToast();

  const { data: shop } = useQuery<Shop>({
    queryKey: ["/api/shop"],
  });

  const { data: products = [], isLoading } = useQuery<Product[]>({
    queryKey: ["/api/products"],
    enabled: !!shop?.isActive,
  });

  const updateInventoryMutation = useMutation({
    mutationFn: async ({ productId, quantity }: { productId: string; quantity: number }) => {
      return apiRequest("PATCH", `/api/products/${productId}/inventory`, { quantity });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      toast({
        title: "Inventory updated",
        description: "Product inventory has been updated successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Update failed",
        description: "Failed to update inventory. Please try again.",
        variant: "destructive",
      });
    },
  });

  const clearAllMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("DELETE", "/api/products/all");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sync-logs"] });
      setShowClearModal(false);
      setSelectedProducts([]);
      toast({
        title: "Products cleared",
        description: "All product data has been removed successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Clear failed",
        description: "Failed to clear product data. Please try again.",
        variant: "destructive",
      });
    },
  });

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.sku?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.vendor?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === "all" || product.status === statusFilter;

    const qty = product.inventoryQuantity || 0;
    let matchesStock = true;
    if (stockFilter === "in_stock") matchesStock = qty > 10;
    else if (stockFilter === "low_stock") matchesStock = qty > 0 && qty <= 10;
    else if (stockFilter === "out_of_stock") matchesStock = qty === 0;

    return matchesSearch && matchesStatus && matchesStock;
  });

  const handleUpdateInventory = (productId: string, quantity: number) => {
    updateInventoryMutation.mutate({ productId, quantity });
  };

  if (!shop?.isActive) {
    return (
      <div className="empty-state">
        <h3>No Store Connected</h3>
        <p>
          Connect your Shopify store to view and manage products.
        </p>
        <Button kind="primary" as="a" href="/" style={{ marginTop: "1rem" }}>
          Go to Dashboard
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1>Products</h1>
          <p>
            Manage your product inventory
          </p>
        </div>
        <div className="flex-gap">
          {products.length > 0 && (
            <Button kind="danger--ghost" size="md" onClick={() => setShowClearModal(true)} renderIcon={() => <Trash2 className="w-4 h-4" />}>
              Clear All
            </Button>
          )}
          <Button kind="primary" as="a" href="/sync" data-testid="button-sync-products" renderIcon={() => <RefreshCw className="w-4 h-4" />}>
            Sync Products
          </Button>
        </div>
      </div>

      <Modal
        open={showClearModal}
        onRequestClose={() => setShowClearModal(false)}
        onRequestSubmit={() => clearAllMutation.mutate()}
        modalHeading="Clear All Product Data"
        primaryButtonText={clearAllMutation.isPending ? "Clearing..." : "Yes, Clear Everything"}
        secondaryButtonText="Cancel"
        danger
        primaryButtonDisabled={clearAllMutation.isPending}
      >
        <p style={{ marginBottom: '1rem' }}>
          This will permanently remove all product data from this app, including:
        </p>
        <ul style={{ marginLeft: '1.5rem', marginBottom: '1rem', listStyleType: 'disc' }}>
          <li><strong>{products.length} products</strong> and their images</li>
          <li>All SEO audit results and issues</li>
          <li>All sync history logs</li>
        </ul>
        <p style={{ marginBottom: '1rem' }}>
          This does <strong>not</strong> delete anything from your Shopify store. You can re-sync your products anytime.
        </p>
        <p style={{ color: 'var(--cds-text-error, #da1e28)' }}>
          This action cannot be undone.
        </p>
      </Modal>

      <div className="flex-between" style={{ flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: "200px" }}>
          <Search
            size="md"
            labelText="Search products"
            placeholder="Search products, SKU, vendor..."
            value={searchQuery}
            onChange={(e: any) => setSearchQuery(e.target.value)}
            data-testid="input-search-products"
          />
        </div>
        <div className="flex-gap">
          <Dropdown
            id="status-filter"
            titleText=""
            label="Status"
            items={statusItems}
            selectedItem={statusItems.find(i => i.id === statusFilter) || statusItems[0]}
            onChange={({ selectedItem }: any) => setStatusFilter(selectedItem?.id || "all")}
            data-testid="select-status-filter"
            style={{ minWidth: "140px" }}
          />
          <Dropdown
            id="stock-filter"
            titleText=""
            label="Stock"
            items={stockItems}
            selectedItem={stockItems.find(i => i.id === stockFilter) || stockItems[0]}
            onChange={({ selectedItem }: any) => setStockFilter(selectedItem?.id || "all")}
            data-testid="select-stock-filter"
            style={{ minWidth: "140px" }}
          />
        </div>
      </div>

      <div className="flex-between">
        <span className="text-sm text-secondary">
          Showing {filteredProducts.length} of {products.length} products
        </span>
        {selectedProducts.length > 0 && (
          <div className="flex-gap">
            <span className="text-sm font-medium" data-testid="text-selected-count">
              {selectedProducts.length} selected
            </span>
            <Button
              kind="secondary"
              size="sm"
              onClick={() => setSelectedProducts([])}
              data-testid="button-clear-selection"
            >
              Clear
            </Button>
          </div>
        )}
      </div>

      <ProductTable
        products={filteredProducts}
        isLoading={isLoading}
        onUpdateInventory={handleUpdateInventory}
        isUpdating={updateInventoryMutation.isPending}
        selectedProducts={selectedProducts}
        onSelectionChange={setSelectedProducts}
      />
    </div>
  );
}
