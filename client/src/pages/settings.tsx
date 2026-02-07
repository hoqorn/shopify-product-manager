import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Store, Trash2, Shield, RefreshCw, Sparkles } from "lucide-react";
import { Tile, Button, Tag, Dropdown, Modal } from '@carbon/react';
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Shop } from "@shared/schema";

type AiProvider = "default" | "openai" | "gemini" | "grok";

interface Settings {
  aiProvider?: {
    provider: AiProvider;
    model?: string;
  };
}

const AI_PROVIDERS = [
  { value: "default", label: "Default (OpenAI)", description: "Uses OpenAI GPT-4o-mini" },
  { value: "openai", label: "ChatGPT (OpenAI)", description: "Uses OpenAI GPT-4o-mini" },
  { value: "gemini", label: "Google Gemini", description: "Uses Gemini 2.5 Flash" },
  { value: "grok", label: "Grok (xAI)", description: "Uses Grok 3 Mini via OpenRouter" },
];

export default function SettingsPage() {
  const { toast } = useToast();
  const [selectedProvider, setSelectedProvider] = useState<AiProvider>("default");
  const [showDisconnect, setShowDisconnect] = useState(false);

  const { data: shop, isLoading } = useQuery<Shop>({
    queryKey: ["/api/shop"],
  });

  const { data: settings } = useQuery<Settings>({
    queryKey: ["/api/seo/settings"],
    enabled: !!shop?.isActive,
  });

  useEffect(() => {
    if (settings?.aiProvider?.provider) {
      setSelectedProvider(settings.aiProvider.provider);
    }
  }, [settings]);

  const saveAiProviderMutation = useMutation({
    mutationFn: async (provider: AiProvider) => {
      return apiRequest("POST", "/api/seo/settings", {
        aiProvider: { provider, model: "" }
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/seo/settings"] });
      toast({
        title: "AI Provider Updated",
        description: "Your AI provider preference has been saved.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save AI provider setting.",
        variant: "destructive",
      });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("DELETE", "/api/shop");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shop"] });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      setShowDisconnect(false);
      toast({
        title: "Store disconnected",
        description: "Your Shopify store has been disconnected.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to disconnect store. Please try again.",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="page-header">
          <div>
            <h1>Settings</h1>
            <p className="text-secondary">Manage your app settings</p>
          </div>
        </div>
        <Tile>
          <div className="space-y-4" style={{ padding: '1.5rem' }}>
            <div className="skeleton-row" style={{ height: '1rem', width: '8rem', background: 'var(--cds-layer-02)', borderRadius: '4px' }} />
            <div className="skeleton-row" style={{ height: '2rem', width: '100%', background: 'var(--cds-layer-02)', borderRadius: '4px' }} />
          </div>
        </Tile>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1>Settings</h1>
          <p className="text-secondary">Manage your app settings</p>
        </div>
      </div>

      <Tile>
        <div className="space-y-4" style={{ padding: '0.5rem' }}>
          <div className="flex-gap">
            <Store className="w-5 h-5" />
            <span className="font-semibold">Connected Store</span>
          </div>
          <p className="text-secondary text-sm">Manage your Shopify store connection</p>

          {shop?.isActive ? (
            <div className="space-y-4">
              <div className="flex-between" style={{ padding: '1rem', background: 'var(--cds-layer-02)', borderRadius: '4px' }}>
                <div className="flex-gap">
                  <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: 'var(--cds-layer-01)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Store className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-medium">{shop.shopDomain}</p>
                    <p className="text-sm text-secondary">
                      Connected {shop.installedAt ? new Date(shop.installedAt).toLocaleDateString() : ""}
                    </p>
                  </div>
                </div>
                <Tag type="green">Active</Tag>
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid var(--cds-border-subtle)' }} />

              <div className="space-y-2">
                <h4 className="font-medium flex-gap">
                  <Shield className="w-4 h-4" />
                  Permissions
                </h4>
                <p className="text-sm text-secondary">
                  Scopes: {shop.scopes || "read_products, write_inventory"}
                </p>
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid var(--cds-border-subtle)' }} />

              <div style={{ paddingTop: '0.5rem' }}>
                <Button kind="danger" onClick={() => setShowDisconnect(true)} data-testid="button-disconnect-store">
                  <Trash2 className="w-4 h-4 mr-2" />
                  Disconnect Store
                </Button>
              </div>

              <Modal
                open={showDisconnect}
                onRequestClose={() => setShowDisconnect(false)}
                onRequestSubmit={() => disconnectMutation.mutate()}
                modalHeading="Disconnect Store?"
                primaryButtonText="Disconnect"
                secondaryButtonText="Cancel"
                danger
              >
                <p>
                  This will disconnect your Shopify store and remove all synced product data.
                  You can reconnect at any time.
                </p>
              </Modal>
            </div>
          ) : (
            <div className="text-center" style={{ padding: '2rem 0' }}>
              <p className="text-secondary mb-4">No store connected</p>
              <Button kind="primary" href="/">Connect Store</Button>
            </div>
          )}
        </div>
      </Tile>

      <Tile>
        <div className="space-y-4" style={{ padding: '0.5rem' }}>
          <div className="flex-gap">
            <Sparkles className="w-5 h-5" />
            <span className="font-semibold">AI Provider</span>
          </div>
          <p className="text-secondary text-sm">Choose which AI service to use for SEO optimization</p>

          {shop?.isActive ? (
            <div className="space-y-4">
              <Dropdown
                id="ai-provider-select"
                titleText="AI Provider"
                items={AI_PROVIDERS}
                itemToString={(item: typeof AI_PROVIDERS[number]) => item ? item.label : ''}
                selectedItem={AI_PROVIDERS.find(p => p.value === selectedProvider) || AI_PROVIDERS[0]}
                onChange={({ selectedItem }: { selectedItem: typeof AI_PROVIDERS[number] }) => {
                  if (selectedItem) {
                    setSelectedProvider(selectedItem.value as AiProvider);
                    saveAiProviderMutation.mutate(selectedItem.value as AiProvider);
                  }
                }}
                disabled={saveAiProviderMutation.isPending}
                data-testid="select-ai-provider"
              />
              <p className="text-xs text-secondary">
                {AI_PROVIDERS.find(p => p.value === selectedProvider)?.description}
              </p>

              <hr style={{ border: 'none', borderTop: '1px solid var(--cds-border-subtle)' }} />

              <div className="text-sm text-secondary space-y-1">
                <p>The selected AI provider will be used for:</p>
                <ul style={{ listStyleType: 'disc', paddingLeft: '1.25rem', fontSize: '0.75rem' }}>
                  <li>AI Bulk Fix for SEO optimization</li>
                  <li>Individual product SEO suggestions</li>
                  <li>Product FAQ generation</li>
                </ul>
              </div>
            </div>
          ) : (
            <p className="text-sm text-secondary">
              Connect a Shopify store to configure AI settings.
            </p>
          )}
        </div>
      </Tile>

      <Tile>
        <div className="space-y-4" style={{ padding: '0.5rem' }}>
          <div className="flex-gap">
            <RefreshCw className="w-5 h-5" />
            <span className="font-semibold">Sync Settings</span>
          </div>
          <p className="text-secondary text-sm">Configure automatic sync behavior</p>
          <p className="text-sm text-secondary">
            Automatic sync settings will be available in a future update.
          </p>
        </div>
      </Tile>
    </div>
  );
}
