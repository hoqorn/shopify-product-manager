import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plug, Check, X, ExternalLink, Sparkles, RefreshCw } from "lucide-react";
import { Button, Tile, Tag, Dropdown, SkeletonText, InlineLoading } from "@carbon/react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Shop } from "@shared/schema";

type AiProvider = "default" | "openai" | "gemini" | "grok" | "anthropic";

interface IntegrationStatus {
  openai: boolean;
  gemini: boolean;
  openrouter: boolean;
  anthropic: boolean;
}

interface Settings {
  aiProvider?: {
    provider: AiProvider;
    model?: string;
  };
}

const AI_PROVIDERS = [
  { 
    value: "default", 
    label: "Default (OpenAI)", 
    description: "Uses OpenAI GPT-4o-mini",
    model: "gpt-4o-mini",
    requires: "openai"
  },
  { 
    value: "openai", 
    label: "ChatGPT (OpenAI)", 
    description: "Uses OpenAI GPT-4o-mini",
    model: "gpt-4o-mini",
    requires: "openai"
  },
  { 
    value: "gemini", 
    label: "Google Gemini", 
    description: "Uses Gemini 2.5 Flash",
    model: "gemini-2.5-flash",
    requires: "gemini"
  },
  { 
    value: "grok", 
    label: "Grok (xAI)", 
    description: "Uses Grok 3 Mini via OpenRouter",
    model: "x-ai/grok-3-mini-beta",
    requires: "openrouter"
  },
  { 
    value: "anthropic", 
    label: "Claude (Anthropic)", 
    description: "Uses Claude Haiku 4.5 via Replit AI",
    model: "claude-haiku-4-5",
    requires: "anthropic"
  },
];

const INTEGRATIONS = [
  {
    id: "openai",
    name: "OpenAI",
    description: "Powers ChatGPT and Default AI provider options",
    icon: "🤖",
    docsUrl: "https://platform.openai.com/docs",
  },
  {
    id: "gemini",
    name: "Google Gemini",
    description: "Google's advanced AI model for SEO optimization",
    icon: "✨",
    docsUrl: "https://ai.google.dev/docs",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    description: "Provides access to Grok (xAI) and other AI models",
    icon: "🔀",
    docsUrl: "https://openrouter.ai/docs",
  },
  {
    id: "anthropic",
    name: "Anthropic (Claude)",
    description: "Anthropic's Claude AI models via Replit AI Integrations",
    icon: "🧠",
    docsUrl: "https://docs.anthropic.com",
  },
];

export default function ApiIntegrations() {
  const { toast } = useToast();
  const [selectedProvider, setSelectedProvider] = useState<AiProvider>("default");

  const { data: shop, isLoading: isLoadingShop } = useQuery<Shop>({
    queryKey: ["/api/shop"],
  });

  const { data: integrationStatus, isLoading: isLoadingStatus, refetch: refetchStatus } = useQuery<IntegrationStatus>({
    queryKey: ["/api/integrations/status"],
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

  const getIntegrationStatus = (id: string): boolean => {
    if (!integrationStatus) return false;
    return integrationStatus[id as keyof IntegrationStatus] || false;
  };

  const isProviderAvailable = (provider: typeof AI_PROVIDERS[0]): boolean => {
    return getIntegrationStatus(provider.requires);
  };

  const configuredCount = integrationStatus 
    ? Object.values(integrationStatus).filter(Boolean).length 
    : 0;

  if (isLoadingShop || isLoadingStatus) {
    return (
      <div className="space-y-6">
        <div className="page-header">
          <div>
            <h1>API Integrations</h1>
            <p>Manage your AI provider connections</p>
          </div>
        </div>
        <Tile>
          <SkeletonText heading width="30%" />
          <SkeletonText paragraph lineCount={2} />
        </Tile>
      </div>
    );
  }

  const dropdownItems = AI_PROVIDERS.map((provider) => {
    const available = isProviderAvailable(provider);
    return {
      id: provider.value,
      text: available ? provider.label : `${provider.label} (Not Configured)`,
      disabled: !available,
    };
  });

  const selectedItem = dropdownItems.find(item => item.id === selectedProvider) || dropdownItems[0];

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1>API Integrations</h1>
          <p>Manage your AI provider connections</p>
        </div>
        <Button
          kind="tertiary"
          size="sm"
          onClick={() => refetchStatus()}
          data-testid="button-refresh-status"
          renderIcon={() => <RefreshCw style={{ width: 16, height: 16 }} />}
        >
          Refresh Status
        </Button>
      </div>

      <Tile>
        <h3 className="section-title flex-gap">
          <Sparkles style={{ width: 20, height: 20 }} />
          Active AI Provider
        </h3>
        <p className="section-description">
          Select which AI service to use for SEO optimization
        </p>
        <div className="space-y-4">
          <div>
            <Dropdown
              id="ai-provider-dropdown"
              titleText="AI Provider"
              label="Select AI provider"
              items={dropdownItems}
              selectedItem={selectedItem}
              itemToString={(item: { id: string; text: string } | null) => item?.text || ''}
              onChange={({ selectedItem: item }: { selectedItem: { id: string; text: string; disabled?: boolean } | null }) => {
                if (!item) return;
                const provider = AI_PROVIDERS.find(p => p.value === item.id);
                if (provider && !isProviderAvailable(provider)) {
                  toast({
                    title: "Integration Not Configured",
                    description: `Please configure ${provider.requires === "openrouter" ? "OpenRouter" : provider.requires === "gemini" ? "Google Gemini" : "OpenAI"} integration first.`,
                    variant: "destructive",
                  });
                  return;
                }
                setSelectedProvider(item.id as AiProvider);
                saveAiProviderMutation.mutate(item.id as AiProvider);
              }}
              disabled={saveAiProviderMutation.isPending}
              data-testid="select-ai-provider"
            />
            <p className="text-xs text-secondary mt-1">
              {AI_PROVIDERS.find(p => p.value === selectedProvider)?.description}
            </p>
          </div>
          <div className="text-sm text-secondary space-y-4">
            <p>The selected AI provider will be used for:</p>
            <ul style={{ listStyleType: 'disc', paddingLeft: '1.5rem', fontSize: '0.75rem' }} className="space-y-4">
              <li>AI Bulk Fix for SEO optimization</li>
              <li>Individual product SEO suggestions</li>
              <li>Product FAQ generation</li>
              <li>Keyword density optimization</li>
            </ul>
          </div>
        </div>
      </Tile>

      <Tile>
        <h3 className="section-title flex-gap">
          <Plug style={{ width: 20, height: 20 }} />
          Available Integrations
        </h3>
        <p className="section-description">
          {configuredCount} of {INTEGRATIONS.length} integrations configured
        </p>
        <div className="space-y-4">
          {INTEGRATIONS.map((integration, index) => {
            const isConfigured = getIntegrationStatus(integration.id);
            return (
              <div key={integration.id}>
                {index > 0 && <hr style={{ border: 'none', borderTop: '1px solid var(--cds-border-subtle)', margin: '1rem 0' }} />}
                <div className="flex-between" style={{ alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: 6, background: 'var(--cds-layer-02)', fontSize: '1.125rem' }}>
                      {integration.icon}
                    </div>
                    <div className="space-y-4">
                      <div className="flex-gap">
                        <h4 className="font-medium">{integration.name}</h4>
                        {isConfigured ? (
                          <Tag type="green">
                            <Check style={{ width: 12, height: 12, marginRight: 4 }} />
                            Connected
                          </Tag>
                        ) : (
                          <Tag type="gray">
                            <X style={{ width: 12, height: 12, marginRight: 4 }} />
                            Not Configured
                          </Tag>
                        )}
                      </div>
                      <p className="text-sm text-secondary">
                        {integration.description}
                      </p>
                    </div>
                  </div>
                  <Button
                    kind="ghost"
                    size="sm"
                    hasIconOnly
                    renderIcon={() => <ExternalLink style={{ width: 16, height: 16 }} />}
                    iconDescription="View docs"
                    href={integration.docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    as="a"
                    data-testid={`link-docs-${integration.id}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Tile>

      <Tile>
        <h3 className="section-title">How to Configure Integrations</h3>
        <div className="space-y-4 text-sm text-secondary">
          <p>
            API integrations are managed through Replit's built-in integration system. 
            This provides secure API key management and automatic configuration.
          </p>
          <div className="space-y-4">
            <p className="font-medium" style={{ color: '#161616' }}>To add a new integration:</p>
            <ol style={{ listStyleType: 'decimal', paddingLeft: '1.5rem' }} className="space-y-4">
              <li>Open the Replit Tools panel</li>
              <li>Navigate to "Integrations"</li>
              <li>Search for the AI provider you want to add (OpenAI, Gemini, or OpenRouter)</li>
              <li>Follow the setup instructions to connect your account</li>
              <li>Return here and refresh the status to see your new integration</li>
            </ol>
          </div>
        </div>
      </Tile>
    </div>
  );
}
