import { useQuery, useMutation } from "@tanstack/react-query";
import { Database, Trash2, RotateCcw, Plus, Clock, Package, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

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
    },
    onError: () => {
      toast({ title: "Delete Failed", description: "Could not delete backup.", variant: "destructive" });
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
    },
    onError: () => {
      toast({ title: "Restore Failed", description: "Could not restore backup.", variant: "destructive" });
    },
  });

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  };

  const getSyncTypeBadge = (syncType: string | null) => {
    const variants: Record<string, { label: string; variant: "default" | "secondary" | "outline" }> = {
      import: { label: "Import", variant: "default" },
      export: { label: "Export", variant: "secondary" },
      full: { label: "Full Sync", variant: "default" },
      manual: { label: "Manual", variant: "outline" },
      restore: { label: "Restore", variant: "secondary" },
    };
    const config = variants[syncType || "manual"] || variants.manual;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Database className="w-6 h-6" />
            Product Backups
          </h1>
          <p className="text-muted-foreground">
            Manage your product data backups. Backups are created automatically after each sync.
          </p>
        </div>
        <Button
          onClick={() => createBackupMutation.mutate()}
          disabled={createBackupMutation.isPending}
          data-testid="button-create-backup"
        >
          {createBackupMutation.isPending ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Plus className="w-4 h-4 mr-2" />
          )}
          Create Backup
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      ) : backups.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Database className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No Backups Yet</h3>
            <p className="text-muted-foreground mb-4">
              Backups are created automatically after each sync, or you can create one manually.
            </p>
            <Button
              onClick={() => createBackupMutation.mutate()}
              disabled={createBackupMutation.isPending}
              data-testid="button-create-first-backup"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Your First Backup
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {backups.map((backup) => (
            <Card key={backup.id} data-testid={`card-backup-${backup.id}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="space-y-1">
                    <CardTitle className="text-lg flex items-center gap-2">
                      {backup.name}
                      {getSyncTypeBadge(backup.syncType)}
                    </CardTitle>
                    <CardDescription className="flex items-center gap-4 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDate(backup.createdAt)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Package className="w-3 h-3" />
                        {backup.productCount} products, {backup.variantCount} variants
                      </span>
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={restoreBackupMutation.isPending}
                          data-testid={`button-restore-${backup.id}`}
                        >
                          {restoreBackupMutation.isPending ? (
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          ) : (
                            <RotateCcw className="w-4 h-4 mr-2" />
                          )}
                          Restore
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Restore Backup?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This will replace all current products with the data from this backup.
                            This action cannot be undone. Consider creating a new backup first.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => restoreBackupMutation.mutate(backup.id)}
                            data-testid={`button-confirm-restore-${backup.id}`}
                          >
                            Restore
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>

                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={deleteBackupMutation.isPending}
                          data-testid={`button-delete-${backup.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Backup?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This will permanently delete this backup. This action cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => deleteBackupMutation.mutate(backup.id)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            data-testid={`button-confirm-delete-${backup.id}`}
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </CardHeader>
              {backup.description && (
                <CardContent className="pt-0">
                  <p className="text-sm text-muted-foreground">{backup.description}</p>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
