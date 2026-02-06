import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { RefreshCw, ArrowDownToLine, ArrowUpFromLine, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { SyncHistory } from "@/components/sync-history";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Shop, SyncLog } from "@shared/schema";

export default function Sync() {
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);
  const { toast } = useToast();

  const { data: shop } = useQuery<Shop>({
    queryKey: ["/api/shop"],
  });

  const { data: syncLogs = [], isLoading: isLoadingSyncLogs } = useQuery<SyncLog[]>({
    queryKey: ["/api/sync-logs"],
    enabled: !!shop?.isActive,
  });

  const syncMutation = useMutation({
    mutationFn: async (type: string) => {
      return apiRequest("POST", "/api/sync", { type });
    },
    onMutate: () => {
      setIsSyncing(true);
      setSyncProgress(0);
      const interval = setInterval(() => {
        setSyncProgress((prev) => {
          if (prev >= 90) {
            clearInterval(interval);
            return prev;
          }
          return prev + 10;
        });
      }, 200);
    },
    onSuccess: () => {
      setSyncProgress(100);
      setTimeout(() => {
        setIsSyncing(false);
        setSyncProgress(0);
      }, 1000);
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sync-logs"] });
      toast({
        title: "Sync complete",
        description: "Products have been synced successfully.",
      });
    },
    onError: () => {
      setIsSyncing(false);
      setSyncProgress(0);
      toast({
        title: "Sync failed",
        description: "Failed to sync products. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSync = (type: string) => {
    syncMutation.mutate(type);
  };

  if (!shop?.isActive) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <h2 className="text-xl font-semibold mb-2">No Store Connected</h2>
        <p className="text-muted-foreground mb-4">
          Connect your Shopify store to sync products.
        </p>
        <Button asChild>
          <a href="/">Go to Dashboard</a>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Sync Products</h1>
        <p className="text-muted-foreground">
          Sync your products and inventory with Shopify
        </p>
      </div>

      {isSyncing && (
        <Card className="border-primary/50 bg-primary/5">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <RefreshCw className="w-6 h-6 text-primary animate-spin" />
              <div className="flex-1">
                <p className="font-medium">Syncing products...</p>
                <Progress value={syncProgress} className="mt-2" />
              </div>
              {syncProgress === 100 && (
                <CheckCircle2 className="w-6 h-6 text-green-500" />
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="hover-elevate">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ArrowDownToLine className="w-5 h-5 text-primary" />
              Import from Shopify
            </CardTitle>
            <CardDescription>
              Pull all products and inventory from your Shopify store
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => handleSync("import")}
              disabled={isSyncing}
              className="w-full"
              data-testid="button-import-sync"
            >
              <ArrowDownToLine className="w-4 h-4 mr-2" />
              Import Products
            </Button>
          </CardContent>
        </Card>

        <Card className="hover-elevate">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ArrowUpFromLine className="w-5 h-5 text-primary" />
              Push to Shopify
            </CardTitle>
            <CardDescription>
              Push inventory updates back to your Shopify store
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => handleSync("export")}
              disabled={isSyncing}
              variant="outline"
              className="w-full"
              data-testid="button-export-sync"
            >
              <ArrowUpFromLine className="w-4 h-4 mr-2" />
              Push Inventory
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card className="hover-elevate">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="w-5 h-5 text-primary" />
            Full Sync
          </CardTitle>
          <CardDescription>
            Perform a complete two-way sync between your app and Shopify
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            onClick={() => handleSync("full")}
            disabled={isSyncing}
            size="lg"
            className="w-full"
            data-testid="button-full-sync"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Start Full Sync
          </Button>
        </CardContent>
      </Card>

      <SyncHistory logs={syncLogs} isLoading={isLoadingSyncLogs} />
    </div>
  );
}
