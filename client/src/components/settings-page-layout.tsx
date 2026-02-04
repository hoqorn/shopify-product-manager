import { ReactNode } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ArrowLeft, RotateCcw, Save, Loader2 } from "lucide-react";
import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { SettingsSection } from "@shared/settings-defaults";

interface SettingsPageLayoutProps {
  section: SettingsSection;
  title: string;
  description: string;
  icon: ReactNode;
  children: (data: any, setData: (data: any) => void) => ReactNode;
}

export function SettingsPageLayout({
  section,
  title,
  description,
  icon,
  children,
}: SettingsPageLayoutProps) {
  const { toast } = useToast();

  const { data, isLoading } = useQuery({
    queryKey: ["/api/settings", section],
    queryFn: async () => {
      const response = await fetch(`/api/settings/${section}`);
      return response.json();
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (newData: any) => {
      return apiRequest("PUT", `/api/settings/${section}`, newData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/settings", section] });
      toast({ title: "Settings Saved", description: `${title} settings have been updated.` });
    },
    onError: () => {
      toast({ title: "Save Failed", description: "Could not save settings.", variant: "destructive" });
    },
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/settings/${section}/reset`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/settings", section] });
      toast({ title: "Settings Reset", description: `${title} settings have been reset to defaults.` });
    },
    onError: () => {
      toast({ title: "Reset Failed", description: "Could not reset settings.", variant: "destructive" });
    },
  });

  const handleSave = (formData: any) => {
    saveMutation.mutate(formData);
  };

  const handleReset = () => {
    resetMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/settings">
          <Button variant="ghost" size="icon" data-testid="button-back-settings">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            {icon}
            {title}
          </h1>
          <p className="text-muted-foreground">{description}</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={handleReset}
            disabled={resetMutation.isPending}
            data-testid="button-reset-defaults"
          >
            {resetMutation.isPending ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <RotateCcw className="w-4 h-4 mr-2" />
            )}
            Reset to Defaults
          </Button>
        </div>
      </div>

      <SettingsForm
        data={data}
        onSave={handleSave}
        isSaving={saveMutation.isPending}
      >
        {children}
      </SettingsForm>
    </div>
  );
}

interface SettingsFormProps {
  data: any;
  onSave: (data: any) => void;
  isSaving: boolean;
  children: (data: any, setData: (data: any) => void) => ReactNode;
}

function SettingsForm({ data, onSave, isSaving, children }: SettingsFormProps) {
  const [formData, setFormData] = useState(data);

  // Update formData when data changes (e.g., after reset)
  useEffect(() => {
    setFormData(data);
  }, [data]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit}>
      <Card>
        <CardContent className="pt-6 space-y-6">
          {children(formData, setFormData)}
        </CardContent>
      </Card>
      <div className="flex justify-end mt-4">
        <Button type="submit" disabled={isSaving} data-testid="button-save-settings">
          {isSaving ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Save className="w-4 h-4 mr-2" />
          )}
          Save Changes
        </Button>
      </div>
    </form>
  );
}

import { useState, useEffect } from "react";
