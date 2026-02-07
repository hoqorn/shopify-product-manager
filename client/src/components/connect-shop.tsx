import { useState } from "react";
import { Store, ArrowRight, CheckCircle2 } from "lucide-react";
import { Tile, TextInput, Button } from '@carbon/react';
import type { Shop } from "@shared/schema";

interface ConnectShopProps {
  shop?: Shop | null;
  onConnect: (shopDomain: string) => void;
  isConnecting?: boolean;
}

export function ConnectShop({ shop, onConnect, isConnecting }: ConnectShopProps) {
  const [shopDomain, setShopDomain] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (shopDomain.trim()) {
      const domain = shopDomain.includes(".myshopify.com")
        ? shopDomain
        : `${shopDomain}.myshopify.com`;
      onConnect(domain);
    }
  };

  if (shop?.isActive) {
    return (
      <Tile>
        <h4 className="section-title flex-gap">
          <CheckCircle2 size={20} style={{ color: 'var(--cds-support-success)' }} />
          Connected Store
        </h4>
        <p className="section-description">Your Shopify store is connected and ready</p>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          padding: '1rem',
          background: 'var(--cds-layer-01)',
          borderRadius: '4px',
        }}>
          <div className="stat-icon">
            <Store size={24} style={{ color: 'var(--cds-interactive)' }} />
          </div>
          <div style={{ flex: 1 }}>
            <p className="font-medium">{shop.shopDomain}</p>
            <p className="text-sm text-secondary">
              Connected {shop.installedAt ? new Date(shop.installedAt).toLocaleDateString() : ""}
            </p>
          </div>
        </div>
      </Tile>
    );
  }

  return (
    <Tile>
      <h4 className="section-title">Connect Your Store</h4>
      <p className="section-description">
        Enter your Shopify store domain to get started
      </p>
      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end', marginBottom: '1rem' }}>
          <div style={{ flex: 1 }}>
            <TextInput
              id="shop-domain"
              labelText="Store Domain"
              placeholder="your-store"
              value={shopDomain}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setShopDomain(e.target.value)}
              data-testid="input-shop-domain"
            />
          </div>
          <span style={{
            display: 'flex',
            alignItems: 'center',
            padding: '0 0.75rem',
            height: '2.5rem',
            background: 'var(--cds-layer-01)',
            borderRadius: '4px',
            fontSize: '0.875rem',
            color: 'var(--cds-text-secondary)',
          }}>
            .myshopify.com
          </span>
        </div>
        <Button
          type="submit"
          kind="primary"
          disabled={!shopDomain.trim() || isConnecting}
          style={{ width: '100%' }}
          data-testid="button-connect-shop"
          renderIcon={() => !isConnecting ? <ArrowRight size={16} /> : null}
        >
          {isConnecting ? "Connecting..." : "Connect Store"}
        </Button>
      </form>
    </Tile>
  );
}
