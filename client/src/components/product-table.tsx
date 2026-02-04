import { useState } from "react";
import { Package, Edit2, MoreHorizontal, ExternalLink, Search } from "lucide-react";
import { Link } from "wouter";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import type { Product } from "@shared/schema";

interface ProductTableProps {
  products: Product[];
  isLoading?: boolean;
  onUpdateInventory: (productId: string, quantity: number) => void;
  isUpdating?: boolean;
  selectedProducts?: string[];
  onSelectionChange?: (selectedIds: string[]) => void;
}

export function ProductTable({ 
  products, 
  isLoading, 
  onUpdateInventory, 
  isUpdating,
  selectedProducts = [],
  onSelectionChange
}: ProductTableProps) {
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [newQuantity, setNewQuantity] = useState<string>("");

  const isAllSelected = products.length > 0 && selectedProducts.length === products.length;
  const isSomeSelected = selectedProducts.length > 0 && selectedProducts.length < products.length;

  const handleSelectAll = (checked: boolean) => {
    if (onSelectionChange) {
      onSelectionChange(checked ? products.map(p => p.id) : []);
    }
  };

  const handleSelectProduct = (productId: string, checked: boolean) => {
    if (onSelectionChange) {
      if (checked) {
        onSelectionChange([...selectedProducts, productId]);
      } else {
        onSelectionChange(selectedProducts.filter(id => id !== productId));
      }
    }
  };

  const handleOpenEdit = (product: Product) => {
    setEditingProduct(product);
    setNewQuantity(String(product.inventoryQuantity || 0));
  };

  const handleSaveInventory = () => {
    if (editingProduct) {
      onUpdateInventory(editingProduct.id, parseInt(newQuantity, 10) || 0);
      setEditingProduct(null);
    }
  };

  const getStatusBadge = (status: string | null) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20">Active</Badge>;
      case "draft":
        return <Badge variant="secondary">Draft</Badge>;
      case "archived":
        return <Badge variant="outline" className="text-muted-foreground">Archived</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getStockBadge = (quantity: number | null) => {
    const qty = quantity || 0;
    if (qty === 0) {
      return <Badge variant="destructive">Out of stock</Badge>;
    }
    if (qty < 10) {
      return <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">Low stock</Badge>;
    }
    return <Badge className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20">In stock</Badge>;
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="flex items-center gap-4 p-4 border rounded-md">
            <Skeleton className="w-12 h-12 rounded-md" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-32" />
            </div>
            <Skeleton className="h-6 w-16" />
            <Skeleton className="h-6 w-20" />
          </div>
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="flex items-center justify-center w-16 h-16 rounded-full bg-muted mb-4">
          <Package className="w-8 h-8 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-semibold">No products found</h3>
        <p className="text-muted-foreground mt-1">
          Connect your Shopify store and sync products to get started.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="border rounded-md overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50px]">
                <Checkbox
                  checked={isSomeSelected ? "indeterminate" : isAllSelected}
                  onCheckedChange={(checked) => handleSelectAll(checked === true)}
                  aria-label="Select all products"
                  data-testid="checkbox-select-all"
                />
              </TableHead>
              <TableHead className="w-[300px]">Product</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead className="text-right">Inventory</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((product) => (
              <TableRow 
                key={product.id} 
                data-testid={`product-row-${product.id}`}
                className={selectedProducts.includes(product.id) ? "bg-muted/50" : ""}
              >
                <TableCell>
                  <Checkbox
                    checked={selectedProducts.includes(product.id)}
                    onCheckedChange={(checked) => handleSelectProduct(product.id, !!checked)}
                    aria-label={`Select ${product.title}`}
                    data-testid={`checkbox-product-${product.id}`}
                  />
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar className="w-10 h-10 rounded-md">
                      <AvatarImage src={product.imageUrl || undefined} alt={product.title} />
                      <AvatarFallback className="rounded-md bg-muted">
                        <Package className="w-4 h-4 text-muted-foreground" />
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col">
                      <Link href={`/products/${product.id}`}>
                        <span 
                          className="font-medium hover:underline cursor-pointer"
                          data-testid={`link-product-${product.id}`}
                        >
                          {product.title}
                        </span>
                      </Link>
                      <span className="text-xs text-muted-foreground">
                        {product.vendor || "No vendor"} · SKU: {product.sku || "N/A"}
                      </span>
                    </div>
                  </div>
                </TableCell>
                <TableCell>{getStatusBadge(product.status)}</TableCell>
                <TableCell>{getStockBadge(product.inventoryQuantity)}</TableCell>
                <TableCell className="text-right font-medium">
                  {product.inventoryQuantity ?? 0}
                </TableCell>
                <TableCell className="text-right">
                  ${Number(product.price || 0).toFixed(2)}
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" data-testid={`product-actions-${product.id}`}>
                        <MoreHorizontal className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link href={`/products/${product.id}`} data-testid="view-seo">
                          <Search className="w-4 h-4 mr-2" />
                          View SEO Details
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleOpenEdit(product)} data-testid="edit-inventory">
                        <Edit2 className="w-4 h-4 mr-2" />
                        Edit Inventory
                      </DropdownMenuItem>
                      <DropdownMenuItem data-testid="view-shopify">
                        <ExternalLink className="w-4 h-4 mr-2" />
                        View in Shopify
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!editingProduct} onOpenChange={() => setEditingProduct(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Inventory</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <div className="flex items-center gap-3 mb-4 p-3 bg-muted rounded-md">
              <Avatar className="w-12 h-12 rounded-md">
                <AvatarImage src={editingProduct?.imageUrl || undefined} alt={editingProduct?.title} />
                <AvatarFallback className="rounded-md">
                  <Package className="w-5 h-5" />
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="font-medium">{editingProduct?.title}</p>
                <p className="text-sm text-muted-foreground">
                  Current stock: {editingProduct?.inventoryQuantity ?? 0}
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="quantity">New Quantity</Label>
              <Input
                id="quantity"
                type="number"
                min="0"
                value={newQuantity}
                onChange={(e) => setNewQuantity(e.target.value)}
                placeholder="Enter new quantity"
                data-testid="input-quantity"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingProduct(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveInventory} disabled={isUpdating} data-testid="button-save-inventory">
              {isUpdating ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
