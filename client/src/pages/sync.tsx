import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { RefreshCw, ArrowDownToLine, ArrowUpFromLine, CheckCircle2 } from "lucide-react";
import { Tile, Button, ProgressBar, InlineLoading } from "@carbon/react";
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
      <div className="empty-state">
        <h2>No Store Connected</h2>
        <p className="text-secondary mb-4">
          Connect your Shopify store to sync products.
        </p>
        <Button kind="primary" as="a" href="/">
          Go to Dashboard
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1>Sync Products</h1>
          <p>Sync your products and inventory with Shopify</p>
        </div>
      </div>

      {isSyncing && (
        <Tile>
          <div className="flex-gap-lg">
            <RefreshCw className="w-6 h-6 animate-spin" style={{ color: 'var(--cds-interactive)' }} />
            <div style={{ flex: 1 }}>
              <p className="font-medium">Syncing products...</p>
              <ProgressBar
                value={syncProgress}
                max={100}
                label="Sync progress"
                hideLabel
                className="mt-2"
              />
            </div>
            {syncProgress === 100 && (
              <CheckCircle2 className="w-6 h-6" style={{ color: 'var(--cds-support-success)' }} />
            )}
          </div>
        </Tile>
      )}

      <div className="two-column-grid">
        <Tile>
          <h4 className="flex-gap mb-1">
            <ArrowDownToLine className="w-5 h-5" style={{ color: 'var(--cds-interactive)' }} />
            Import from Shopify
          </h4>
          <p className="text-secondary text-sm mb-4">
            Pull all products and inventory from your Shopify store
          </p>
          <Button
            kind="primary"
            onClick={() => handleSync("import")}
            disabled={isSyncing}
            className="w-full"
            data-testid="button-import-sync"
          >
            <ArrowDownToLine className="w-4 h-4 mr-2" />
            Import Products
          </Button>
        </Tile>

        <Tile>
          <h4 className="flex-gap mb-1">
            <ArrowUpFromLine className="w-5 h-5" style={{ color: 'var(--cds-interactive)' }} />
            Push to Shopify
          </h4>
          <p className="text-secondary text-sm mb-4">
            Push inventory updates back to your Shopify store
          </p>
          <Button
            kind="secondary"
            onClick={() => handleSync("export")}
            disabled={isSyncing}
            className="w-full"
            data-testid="button-export-sync"
          >
            <ArrowUpFromLine className="w-4 h-4 mr-2" />
            Push Inventory
          </Button>
        </Tile>
      </div>

      <Tile>
        <h4 className="flex-gap mb-1">
          <RefreshCw className="w-5 h-5" style={{ color: 'var(--cds-interactive)' }} />
          Full Sync
        </h4>
        <p className="text-secondary text-sm mb-4">
          Perform a complete two-way sync between your app and Shopify
        </p>
        <Button
          kind="primary"
          onClick={() => handleSync("full")}
          disabled={isSyncing}
          size="lg"
          className="w-full"
          data-testid="button-full-sync"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Start Full Sync
        </Button>
      </Tile>

      <SyncHistory logs={syncLogs} isLoading={isLoadingSyncLogs} />
    </div>
  );
}
