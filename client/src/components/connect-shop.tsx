import { useState } from "react";
import { Store, ArrowRight, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-green-500" />
            Connected Store
          </CardTitle>
          <CardDescription>Your Shopify store is connected and ready</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 p-4 bg-muted rounded-md">
            <div className="flex items-center justify-center w-12 h-12 rounded-md bg-primary/10">
              <Store className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1">
              <p className="font-medium">{shop.shopDomain}</p>
              <p className="text-sm text-muted-foreground">
                Connected {shop.installedAt ? new Date(shop.installedAt).toLocaleDateString() : ""}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Connect Your Store</CardTitle>
        <CardDescription>
          Enter your Shopify store domain to get started
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="shop-domain">Store Domain</Label>
            <div className="flex gap-2">
              <Input
                id="shop-domain"
                placeholder="your-store"
                value={shopDomain}
                onChange={(e) => setShopDomain(e.target.value)}
                className="flex-1"
                data-testid="input-shop-domain"
              />
              <span className="flex items-center px-3 bg-muted rounded-md text-sm text-muted-foreground">
                .myshopify.com
              </span>
            </div>
          </div>
          <Button type="submit" disabled={!shopDomain.trim() || isConnecting} className="w-full" data-testid="button-connect-shop">
            {isConnecting ? (
              "Connecting..."
            ) : (
              <>
                Connect Store
                <ArrowRight className="w-4 h-4 ml-2" />
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
