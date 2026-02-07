import { ReactNode, useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ArrowLeft, RotateCcw, Save } from "lucide-react";
import { Link } from "wouter";
import { Tile, Button, InlineLoading } from '@carbon/react';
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
      <div className="loading-spinner">
        <InlineLoading description="Loading settings..." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex-between">
        <div className="flex-gap-lg">
          <Link href="/settings">
            <Button kind="ghost" size="sm" hasIconOnly renderIcon={() => <ArrowLeft size={16} />} iconDescription="Back to settings" data-testid="button-back-settings" />
          </Link>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {icon}
              {title}
            </h1>
            <p className="text-secondary">{description}</p>
          </div>
        </div>
        <div className="flex-gap">
          <Button
            kind="secondary"
            size="sm"
            onClick={handleReset}
            disabled={resetMutation.isPending}
            renderIcon={() => resetMutation.isPending ? <InlineLoading /> : <RotateCcw size={16} />}
            data-testid="button-reset-defaults"
          >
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

  useEffect(() => {
    setFormData(data);
  }, [data]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit}>
      <Tile>
        <div className="space-y-6" style={{ paddingTop: '0.5rem' }}>
          {children(formData, setFormData)}
        </div>
      </Tile>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
        <Button
          type="submit"
          kind="primary"
          disabled={isSaving}
          renderIcon={() => isSaving ? <InlineLoading /> : <Save size={16} />}
          data-testid="button-save-settings"
        >
          Save Changes
        </Button>
      </div>
    </form>
  );
}
