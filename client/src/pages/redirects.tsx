import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ArrowRight, Trash2, Plus, ExternalLink, RefreshCw } from "lucide-react";
import { Tile, Button, Tag, Modal, TextInput, InlineLoading } from "@carbon/react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface UrlRedirect {
  id: string;
  shopId: string;
  productId: string | null;
  oldPath: string;
  newPath: string;
  shopifyRedirectId: string | null;
  status: string;
  createdAt: string;
}

export default function Redirects() {
  const { toast } = useToast();
  const [showAddModal, setShowAddModal] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [newOldPath, setNewOldPath] = useState("");
  const [newNewPath, setNewNewPath] = useState("");

  const { data: redirects = [], isLoading } = useQuery<UrlRedirect[]>({
    queryKey: ["/api/redirects"],
  });

  const createMutation = useMutation({
    mutationFn: async ({ oldPath, newPath }: { oldPath: string; newPath: string }) => {
      return apiRequest("POST", "/api/redirects", { oldPath, newPath });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/redirects"] });
      toast({ title: "Redirect Created", description: "URL redirect has been created successfully." });
      setShowAddModal(false);
      setNewOldPath("");
      setNewNewPath("");
    },
    onError: () => {
      toast({ title: "Failed", description: "Could not create redirect.", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/redirects/${id}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/redirects"] });
      toast({ title: "Redirect Deleted", description: "URL redirect has been removed." });
      setDeleteId(null);
    },
    onError: () => {
      toast({ title: "Failed", description: "Could not delete redirect.", variant: "destructive" });
      setDeleteId(null);
    },
  });

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  };

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-semibold mb-1">URL Redirects</h1>
          <p className="text-sm text-gray-500">
            Manage URL redirects for your store. Redirects are automatically created when product URLs change.
          </p>
        </div>
        <Button
          kind="primary"
          size="md"
          renderIcon={(props: any) => <Plus size={16} {...props} />}
          onClick={() => setShowAddModal(true)}
        >
          Add Redirect
        </Button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem", marginBottom: "1.5rem" }}>
        <Tile className="p-4">
          <p className="text-sm text-gray-500 mb-1">Total Redirects</p>
          <p className="text-2xl font-semibold">{redirects.length}</p>
        </Tile>
        <Tile className="p-4">
          <p className="text-sm text-gray-500 mb-1">Active on Shopify</p>
          <p className="text-2xl font-semibold text-green-600">
            {redirects.filter(r => r.status === "active").length}
          </p>
        </Tile>
        <Tile className="p-4">
          <p className="text-sm text-gray-500 mb-1">Auto-Created</p>
          <p className="text-2xl font-semibold text-blue-600">
            {redirects.filter(r => r.productId).length}
          </p>
        </Tile>
      </div>

      {isLoading ? (
        <div className="flex justify-center p-8">
          <InlineLoading description="Loading redirects..." />
        </div>
      ) : redirects.length === 0 ? (
        <Tile className="p-8 text-center">
          <RefreshCw size={48} className="mx-auto mb-4 text-gray-300" />
          <h3 className="text-lg font-medium mb-2">No Redirects Yet</h3>
          <p className="text-sm text-gray-500 mb-4">
            URL redirects will be automatically created when product URLs change during SEO fixes.
            You can also add redirects manually.
          </p>
          <Button kind="primary" size="sm" onClick={() => setShowAddModal(true)}>
            Add Your First Redirect
          </Button>
        </Tile>
      ) : (
        <div className="space-y-3">
          {redirects.map((redirect) => (
            <Tile key={redirect.id} className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <code className="text-sm bg-gray-100 px-2 py-1 rounded">{redirect.oldPath}</code>
                    <ArrowRight size={16} className="text-gray-400 flex-shrink-0" />
                    <code className="text-sm bg-green-50 text-green-700 px-2 py-1 rounded">{redirect.newPath}</code>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-gray-500">
                    <span>{formatDate(redirect.createdAt)}</span>
                    <Tag type={redirect.status === "active" ? "green" : redirect.status === "local_only" ? "blue" : "red"} size="sm">
                      {redirect.status === "active" ? "Active" : redirect.status === "local_only" ? "Local Only" : redirect.status}
                    </Tag>
                    {redirect.productId && (
                      <Tag type="cyan" size="sm">Auto</Tag>
                    )}
                    {redirect.shopifyRedirectId && (
                      <Tag type="teal" size="sm">Shopify #{redirect.shopifyRedirectId}</Tag>
                    )}
                  </div>
                </div>
                <Button
                  kind="ghost"
                  size="sm"
                  hasIconOnly
                  renderIcon={(props: any) => <Trash2 size={16} {...props} style={{ color: '#da1e28' }} />}
                  iconDescription="Delete redirect"
                  onClick={() => setDeleteId(redirect.id)}
                />
              </div>
            </Tile>
          ))}
        </div>
      )}

      <Modal
        open={showAddModal}
        onRequestClose={() => setShowAddModal(false)}
        onRequestSubmit={() => {
          if (newOldPath && newNewPath) {
            createMutation.mutate({ oldPath: newOldPath, newPath: newNewPath });
          }
        }}
        modalHeading="Add URL Redirect"
        primaryButtonText={createMutation.isPending ? "Creating..." : "Create Redirect"}
        secondaryButtonText="Cancel"
        primaryButtonDisabled={!newOldPath || !newNewPath || createMutation.isPending}
      >
        <div className="space-y-4 p-1">
          <p className="text-sm text-gray-600 mb-4">
            Create a redirect from an old URL path to a new one. This will be synced to your Shopify store.
          </p>
          <TextInput
            id="old-path"
            labelText="Old URL Path"
            placeholder="/products/old-product-name"
            value={newOldPath}
            onChange={(e: any) => setNewOldPath(e.target.value)}
          />
          <TextInput
            id="new-path"
            labelText="New URL Path"
            placeholder="/products/new-product-name"
            value={newNewPath}
            onChange={(e: any) => setNewNewPath(e.target.value)}
          />
        </div>
      </Modal>

      <Modal
        open={!!deleteId}
        onRequestClose={() => setDeleteId(null)}
        onRequestSubmit={() => {
          if (deleteId) deleteMutation.mutate(deleteId);
        }}
        modalHeading="Delete Redirect"
        primaryButtonText={deleteMutation.isPending ? "Deleting..." : "Delete"}
        secondaryButtonText="Cancel"
        danger
        primaryButtonDisabled={deleteMutation.isPending}
      >
        <p>Are you sure you want to delete this redirect? If it exists on Shopify, it will be removed from there as well.</p>
      </Modal>
    </div>
  );
}
