import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Database, Trash2, RotateCcw, Plus, Clock, Package } from "lucide-react";
import { Tile, Button, Tag, Modal, InlineLoading } from "@carbon/react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface Backup {
  id: string;
  name: string;
  description: string | null;
  productCount: number | null;
  variantCount: number | null;
  syncType: string | null;
  createdAt: string;
}

export default function Backups() {
  const { toast } = useToast();
  const [activeDeleteId, setActiveDeleteId] = useState<string | null>(null);
  const [activeRestoreId, setActiveRestoreId] = useState<string | null>(null);

  const { data: backups = [], isLoading } = useQuery<Backup[]>({
    queryKey: ["/api/backups"],
  });

  const createBackupMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/backups", { syncType: "manual" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/backups"] });
      toast({ title: "Backup Created", description: "Your products have been backed up successfully." });
    },
    onError: () => {
      toast({ title: "Backup Failed", description: "Could not create backup.", variant: "destructive" });
    },
  });

  const deleteBackupMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/backups/${id}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/backups"] });
      toast({ title: "Backup Deleted", description: "The backup has been removed." });
      setActiveDeleteId(null);
    },
    onError: () => {
      toast({ title: "Delete Failed", description: "Could not delete backup.", variant: "destructive" });
      setActiveDeleteId(null);
    },
  });

  const restoreBackupMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("POST", `/api/backups/${id}/restore`, {});
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/backups"] });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sync-logs"] });
      toast({ 
        title: "Backup Restored", 
        description: `Successfully restored ${data.restoredCount} products.` 
      });
      setActiveRestoreId(null);
    },
    onError: () => {
      toast({ title: "Restore Failed", description: "Could not restore backup.", variant: "destructive" });
      setActiveRestoreId(null);
    },
  });

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  };

  const getSyncTypeTag = (syncType: string | null) => {
    const variants: Record<string, { label: string; type: "blue" | "warm-gray" | "cyan" | "outline" }> = {
      import: { label: "Import", type: "blue" },
      export: { label: "Export", type: "warm-gray" },
      full: { label: "Full Sync", type: "cyan" },
      manual: { label: "Manual", type: "outline" },
      restore: { label: "Restore", type: "warm-gray" },
    };
    const config = variants[syncType || "manual"] || variants.manual;
    return <Tag type={config.type}>{config.label}</Tag>;
  };

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="flex-gap">
            <Database className="w-6 h-6" />
            Product Backups
          </h1>
          <p>
            Manage your product data backups. Backups are created automatically after each sync.
          </p>
        </div>
        <Button
          kind="primary"
          onClick={() => createBackupMutation.mutate()}
          disabled={createBackupMutation.isPending}
          data-testid="button-create-backup"
        >
          {createBackupMutation.isPending ? (
            <InlineLoading description="Creating..." />
          ) : (
            <>
              <Plus className="w-4 h-4 mr-2" />
              Create Backup
            </>
          )}
        </Button>
      </div>

      {isLoading ? (
        <div className="loading-spinner">
          <InlineLoading description="Loading backups..." />
        </div>
      ) : backups.length === 0 ? (
        <Tile>
          <div className="empty-state">
            <Database />
            <h3>No Backups Yet</h3>
            <p className="mb-4">
              Backups are created automatically after each sync, or you can create one manually.
            </p>
            <Button
              kind="primary"
              onClick={() => createBackupMutation.mutate()}
              disabled={createBackupMutation.isPending}
              data-testid="button-create-first-backup"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Your First Backup
            </Button>
          </div>
        </Tile>
      ) : (
        <div className="space-y-4">
          {backups.map((backup) => (
            <Tile key={backup.id} data-testid={`card-backup-${backup.id}`}>
              <div className="flex-between">
                <div>
                  <h4 className="flex-gap mb-1">
                    {backup.name}
                    {getSyncTypeTag(backup.syncType)}
                  </h4>
                  <div className="flex-gap text-secondary text-sm">
                    <span className="flex-gap">
                      <Clock className="w-3 h-3" />
                      {formatDate(backup.createdAt)}
                    </span>
                    <span className="flex-gap">
                      <Package className="w-3 h-3" />
                      {backup.productCount} products, {backup.variantCount} variants
                    </span>
                  </div>
                  {backup.description && (
                    <p className="text-secondary text-sm mt-2">{backup.description}</p>
                  )}
                </div>
                <div className="flex-gap">
                  <Button
                    kind="tertiary"
                    size="sm"
                    disabled={restoreBackupMutation.isPending}
                    onClick={() => setActiveRestoreId(backup.id)}
                    data-testid={`button-restore-${backup.id}`}
                  >
                    {restoreBackupMutation.isPending && activeRestoreId === backup.id ? (
                      <InlineLoading description="Restoring..." />
                    ) : (
                      <>
                        <RotateCcw className="w-4 h-4 mr-2" />
                        Restore
                      </>
                    )}
                  </Button>
                  <Button
                    kind="ghost"
                    size="sm"
                    hasIconOnly
                    renderIcon={() => <Trash2 className="w-4 h-4" />}
                    iconDescription="Delete backup"
                    disabled={deleteBackupMutation.isPending}
                    onClick={() => setActiveDeleteId(backup.id)}
                    data-testid={`button-delete-${backup.id}`}
                  />
                </div>
              </div>
            </Tile>
          ))}
        </div>
      )}

      <Modal
        open={!!activeRestoreId}
        onRequestClose={() => setActiveRestoreId(null)}
        onRequestSubmit={() => {
          if (activeRestoreId) restoreBackupMutation.mutate(activeRestoreId);
        }}
        modalHeading="Restore Backup?"
        primaryButtonText="Restore"
        secondaryButtonText="Cancel"
        data-testid={activeRestoreId ? `button-confirm-restore-${activeRestoreId}` : undefined}
      >
        <p>
          This will replace all current products with the data from this backup.
          This action cannot be undone. Consider creating a new backup first.
        </p>
      </Modal>

      <Modal
        open={!!activeDeleteId}
        onRequestClose={() => setActiveDeleteId(null)}
        onRequestSubmit={() => {
          if (activeDeleteId) deleteBackupMutation.mutate(activeDeleteId);
        }}
        modalHeading="Delete Backup?"
        primaryButtonText="Delete"
        secondaryButtonText="Cancel"
        danger
        data-testid={activeDeleteId ? `button-confirm-delete-${activeDeleteId}` : undefined}
      >
        <p>This will permanently delete this backup. This action cannot be undone.</p>
      </Modal>
    </div>
  );
}
