import { useState } from "react";
import { Package, Edit2, MoreHorizontal, ExternalLink, Search } from "lucide-react";
import { Link } from "wouter";
import {
  Button,
  Tag,
  Checkbox,
  Modal,
  TextInput,
  OverflowMenu,
  OverflowMenuItem,
  SkeletonText,
  SkeletonPlaceholder,
} from '@carbon/react';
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

  const getStatusTag = (status: string | null) => {
    switch (status) {
      case "active":
        return <Tag type="green" size="sm">Active</Tag>;
      case "draft":
        return <Tag type="warm-gray" size="sm">Draft</Tag>;
      case "archived":
        return <Tag type="cool-gray" size="sm">Archived</Tag>;
      default:
        return <Tag type="cool-gray" size="sm">{status}</Tag>;
    }
  };

  const getStockTag = (quantity: number | null) => {
    const qty = quantity || 0;
    if (qty === 0) {
      return <Tag type="red" size="sm">Out of stock</Tag>;
    }
    if (qty < 10) {
      return <Tag type="warm-gray" size="sm">Low stock</Tag>;
    }
    return <Tag type="green" size="sm">In stock</Tag>;
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="skeleton-row" style={{ border: '1px solid var(--cds-border-subtle)', borderRadius: '4px', padding: '1rem' }}>
            <SkeletonPlaceholder style={{ width: 48, height: 48, borderRadius: '4px' }} />
            <div style={{ flex: 1 }}>
              <SkeletonText heading={false} lineCount={2} width="50%" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="empty-state">
        <Package />
        <h3>No products found</h3>
        <p>Connect your Shopify store and sync products to get started.</p>
      </div>
    );
  }

  return (
    <>
      <div style={{ border: '1px solid var(--cds-border-subtle)', borderRadius: '4px', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: 'var(--cds-layer-accent-01)', borderBottom: '1px solid var(--cds-border-subtle)' }}>
              <th style={{ padding: '0.75rem', width: 50, textAlign: 'left' }}>
                <Checkbox
                  id="select-all"
                  labelText=""
                  hideLabel
                  checked={isAllSelected}
                  indeterminate={isSomeSelected}
                  onChange={(_: any, { checked }: { checked: boolean }) => handleSelectAll(checked)}
                  data-testid="checkbox-select-all"
                />
              </th>
              <th style={{ padding: '0.75rem', textAlign: 'left', fontSize: '0.875rem', fontWeight: 600 }}>Product</th>
              <th style={{ padding: '0.75rem', textAlign: 'left', fontSize: '0.875rem', fontWeight: 600 }}>Status</th>
              <th style={{ padding: '0.75rem', textAlign: 'left', fontSize: '0.875rem', fontWeight: 600 }}>Stock</th>
              <th style={{ padding: '0.75rem', textAlign: 'right', fontSize: '0.875rem', fontWeight: 600 }}>Inventory</th>
              <th style={{ padding: '0.75rem', textAlign: 'right', fontSize: '0.875rem', fontWeight: 600 }}>Price</th>
              <th style={{ padding: '0.75rem', width: 50 }}></th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr
                key={product.id}
                data-testid={`product-row-${product.id}`}
                style={{
                  borderBottom: '1px solid var(--cds-border-subtle)',
                  background: selectedProducts.includes(product.id) ? 'var(--cds-layer-selected)' : 'transparent',
                }}
              >
                <td style={{ padding: '0.75rem' }}>
                  <Checkbox
                    id={`select-${product.id}`}
                    labelText=""
                    hideLabel
                    checked={selectedProducts.includes(product.id)}
                    onChange={(_: any, { checked }: { checked: boolean }) => handleSelectProduct(product.id, checked)}
                    data-testid={`checkbox-product-${product.id}`}
                  />
                </td>
                <td style={{ padding: '0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.title}
                        className="product-thumbnail"
                      />
                    ) : (
                      <div style={{
                        width: 40,
                        height: 40,
                        borderRadius: '4px',
                        background: 'var(--cds-layer-01)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                        <Package size={16} className="text-secondary" />
                      </div>
                    )}
                    <div>
                      <Link href={`/products/${product.id}`}>
                        <span
                          className="font-medium"
                          style={{ cursor: 'pointer' }}
                          data-testid={`link-product-${product.id}`}
                        >
                          {product.title}
                        </span>
                      </Link>
                      <div className="text-xs text-secondary">
                        {product.vendor || "No vendor"} · SKU: {product.sku || "N/A"}
                      </div>
                    </div>
                  </div>
                </td>
                <td style={{ padding: '0.75rem' }}>{getStatusTag(product.status)}</td>
                <td style={{ padding: '0.75rem' }}>{getStockTag(product.inventoryQuantity)}</td>
                <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 500 }}>
                  {product.inventoryQuantity ?? 0}
                </td>
                <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                  ${Number(product.price || 0).toFixed(2)}
                </td>
                <td style={{ padding: '0.75rem' }}>
                  <OverflowMenu
                    data-testid={`product-actions-${product.id}`}
                    flipped
                    size="sm"
                  >
                    <OverflowMenuItem
                      itemText={
                        <Link href={`/products/${product.id}`} data-testid="view-seo" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'inherit', textDecoration: 'none' }}>
                          <Search size={16} />
                          View SEO Details
                        </Link>
                      }
                    />
                    <OverflowMenuItem
                      itemText="Edit Inventory"
                      data-testid="edit-inventory"
                      onClick={() => handleOpenEdit(product)}
                    />
                    <OverflowMenuItem
                      itemText="View in Shopify"
                      data-testid="view-shopify"
                    />
                  </OverflowMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={!!editingProduct}
        onRequestClose={() => setEditingProduct(null)}
        onRequestSubmit={handleSaveInventory}
        modalHeading="Update Inventory"
        primaryButtonText={isUpdating ? "Saving..." : "Save Changes"}
        secondaryButtonText="Cancel"
        primaryButtonDisabled={isUpdating}
        data-testid="modal-edit-inventory"
      >
        <div style={{ marginBottom: '1rem' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            padding: '0.75rem',
            background: 'var(--cds-layer-01)',
            borderRadius: '4px',
            marginBottom: '1rem',
          }}>
            {editingProduct?.imageUrl ? (
              <img
                src={editingProduct.imageUrl}
                alt={editingProduct?.title}
                style={{ width: 48, height: 48, borderRadius: '4px', objectFit: 'cover' }}
              />
            ) : (
              <div style={{
                width: 48,
                height: 48,
                borderRadius: '4px',
                background: 'var(--cds-layer-02)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                <Package size={20} />
              </div>
            )}
            <div>
              <p className="font-medium">{editingProduct?.title}</p>
              <p className="text-sm text-secondary">
                Current stock: {editingProduct?.inventoryQuantity ?? 0}
              </p>
            </div>
          </div>
          <TextInput
            id="quantity"
            labelText="New Quantity"
            type="number"
            min={0}
            value={newQuantity}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewQuantity(e.target.value)}
            placeholder="Enter new quantity"
            data-testid="input-quantity"
          />
        </div>
      </Modal>
    </>
  );
}
