import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Store, Trash2, Shield, RefreshCw, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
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

export default function Settings() {
  const { toast } = useToast();
  const [selectedProvider, setSelectedProvider] = useState<AiProvider>("default");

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
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground">Manage your app settings</p>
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
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Manage your app settings</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Store className="w-5 h-5" />
            Connected Store
          </CardTitle>
          <CardDescription>
            Manage your Shopify store connection
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {shop?.isActive ? (
            <>
              <div className="flex items-center justify-between p-4 bg-muted rounded-md">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-10 h-10 rounded-md bg-primary/10">
                    <Store className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium">{shop.shopDomain}</p>
                    <p className="text-sm text-muted-foreground">
                      Connected {shop.installedAt ? new Date(shop.installedAt).toLocaleDateString() : ""}
                    </p>
                  </div>
                </div>
                <Badge className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20">
                  Active
                </Badge>
              </div>

              <Separator />

              <div className="space-y-2">
                <h4 className="font-medium flex items-center gap-2">
                  <Shield className="w-4 h-4" />
                  Permissions
                </h4>
                <p className="text-sm text-muted-foreground">
                  Scopes: {shop.scopes || "read_products, write_inventory"}
                </p>
              </div>

              <Separator />

              <div className="pt-2">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" data-testid="button-disconnect-store">
                      <Trash2 className="w-4 h-4 mr-2" />
                      Disconnect Store
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Disconnect Store?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will disconnect your Shopify store and remove all synced product data.
                        You can reconnect at any time.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => disconnectMutation.mutate()}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Disconnect
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </>
          ) : (
            <div className="text-center py-8">
              <p className="text-muted-foreground mb-4">No store connected</p>
              <Button asChild>
                <a href="/">Connect Store</a>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5" />
            AI Provider
          </CardTitle>
          <CardDescription>
            Choose which AI service to use for SEO optimization
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {shop?.isActive ? (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium">AI Provider</label>
                <Select
                  value={selectedProvider}
                  onValueChange={(value: AiProvider) => {
                    setSelectedProvider(value);
                    saveAiProviderMutation.mutate(value);
                  }}
                  disabled={saveAiProviderMutation.isPending}
                >
                  <SelectTrigger className="w-full" data-testid="select-ai-provider">
                    <SelectValue placeholder="Select AI provider" />
                  </SelectTrigger>
                  <SelectContent>
                    {AI_PROVIDERS.map((provider) => (
                      <SelectItem key={provider.value} value={provider.value}>
                        <div className="flex flex-col">
                          <span>{provider.label}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {AI_PROVIDERS.find(p => p.value === selectedProvider)?.description}
                </p>
              </div>
              <Separator />
              <div className="text-sm text-muted-foreground space-y-1">
                <p>The selected AI provider will be used for:</p>
                <ul className="list-disc list-inside text-xs space-y-0.5">
                  <li>AI Bulk Fix for SEO optimization</li>
                  <li>Individual product SEO suggestions</li>
                  <li>Product FAQ generation</li>
                </ul>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Connect a Shopify store to configure AI settings.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="w-5 h-5" />
            Sync Settings
          </CardTitle>
          <CardDescription>
            Configure automatic sync behavior
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Automatic sync settings will be available in a future update.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
