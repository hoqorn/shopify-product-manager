import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plug, Check, X, ExternalLink, Sparkles, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Shop } from "@shared/schema";

type AiProvider = "default" | "openai" | "gemini" | "grok";

interface IntegrationStatus {
  openai: boolean;
  gemini: boolean;
  openrouter: boolean;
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
        <div>
          <h1 className="text-2xl font-bold tracking-tight">API Integrations</h1>
          <p className="text-muted-foreground">Manage your AI provider connections</p>
        </div>
        <Card>
          <CardContent className="p-6">
            <div className="animate-pulse space-y-4">
              <div className="h-4 w-32 bg-muted rounded" />
              <div className="h-8 w-full bg-muted rounded" />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">API Integrations</h1>
          <p className="text-muted-foreground">Manage your AI provider connections</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetchStatus()}
          data-testid="button-refresh-status"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh Status
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5" />
            Active AI Provider
          </CardTitle>
          <CardDescription>
            Select which AI service to use for SEO optimization
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">AI Provider</label>
            <Select
              value={selectedProvider}
              onValueChange={(value: AiProvider) => {
                const provider = AI_PROVIDERS.find(p => p.value === value);
                if (provider && !isProviderAvailable(provider)) {
                  toast({
                    title: "Integration Not Configured",
                    description: `Please configure ${provider.requires === "openrouter" ? "OpenRouter" : provider.requires === "gemini" ? "Google Gemini" : "OpenAI"} integration first.`,
                    variant: "destructive",
                  });
                  return;
                }
                setSelectedProvider(value);
                saveAiProviderMutation.mutate(value);
              }}
              disabled={saveAiProviderMutation.isPending}
            >
              <SelectTrigger className="w-full" data-testid="select-ai-provider">
                <SelectValue placeholder="Select AI provider" />
              </SelectTrigger>
              <SelectContent>
                {AI_PROVIDERS.map((provider) => {
                  const available = isProviderAvailable(provider);
                  return (
                    <SelectItem 
                      key={provider.value} 
                      value={provider.value}
                      disabled={!available}
                    >
                      <div className="flex items-center gap-2">
                        <span>{provider.label}</span>
                        {!available && (
                          <Badge variant="outline" className="text-xs">Not Configured</Badge>
                        )}
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {AI_PROVIDERS.find(p => p.value === selectedProvider)?.description}
            </p>
          </div>
          <div className="text-sm text-muted-foreground space-y-1">
            <p>The selected AI provider will be used for:</p>
            <ul className="list-disc list-inside text-xs space-y-0.5">
              <li>AI Bulk Fix for SEO optimization</li>
              <li>Individual product SEO suggestions</li>
              <li>Product FAQ generation</li>
              <li>Keyword density optimization</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plug className="w-5 h-5" />
            Available Integrations
          </CardTitle>
          <CardDescription>
            {configuredCount} of {INTEGRATIONS.length} integrations configured
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {INTEGRATIONS.map((integration, index) => {
            const isConfigured = getIntegrationStatus(integration.id);
            return (
              <div key={integration.id}>
                {index > 0 && <Separator className="my-4" />}
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex items-center justify-center w-10 h-10 rounded-md bg-muted text-lg">
                      {integration.icon}
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-medium">{integration.name}</h4>
                        {isConfigured ? (
                          <Badge className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20">
                            <Check className="w-3 h-3 mr-1" />
                            Connected
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground">
                            <X className="w-3 h-3 mr-1" />
                            Not Configured
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {integration.description}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    asChild
                    data-testid={`link-docs-${integration.id}`}
                  >
                    <a href={integration.docsUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>How to Configure Integrations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-sm text-muted-foreground space-y-3">
            <p>
              API integrations are managed through Replit's built-in integration system. 
              This provides secure API key management and automatic configuration.
            </p>
            <div className="space-y-2">
              <p className="font-medium text-foreground">To add a new integration:</p>
              <ol className="list-decimal list-inside space-y-1">
                <li>Open the Replit Tools panel</li>
                <li>Navigate to "Integrations"</li>
                <li>Search for the AI provider you want to add (OpenAI, Gemini, or OpenRouter)</li>
                <li>Follow the setup instructions to connect your account</li>
                <li>Return here and refresh the status to see your new integration</li>
              </ol>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
