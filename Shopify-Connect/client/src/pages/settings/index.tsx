import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import {
  Settings,
  Link2,
  Type,
  FileText,
  Tags,
  AlignLeft,
  FileTextIcon,
  List,
  Image,
  Code,
  EyeOff,
  Map,
  ArrowRightLeft,
  Share2,
  LinkIcon,
  ClipboardCheck,
  Wrench,
  History,
  Plug,
  Download,
  Upload,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { SeoSettings } from "@shared/settings-defaults";

const settingsSections = [
  { id: "urlCanonical", label: "URL & Canonical", icon: Link2, description: "URL structure and canonical settings" },
  { id: "metaTitle", label: "Meta Title", icon: Type, description: "Title tag templates and rules" },
  { id: "metaDescription", label: "Meta Description", icon: FileText, description: "Meta description templates" },
  { id: "tags", label: "Tags", icon: Tags, description: "Product tag configuration" },
  { id: "shortDescription", label: "Short Description", icon: AlignLeft, description: "Short description format" },
  { id: "fullDescription", label: "Full Description", icon: FileTextIcon, description: "Full description rules" },
  { id: "specifications", label: "Specifications", icon: List, description: "Product specifications format" },
  { id: "images", label: "Images (Alt Text)", icon: Image, description: "Image alt text generation" },
  { id: "structuredData", label: "Structured Data", icon: Code, description: "JSON-LD schema settings" },
  { id: "indexing", label: "Indexing", icon: EyeOff, description: "Robots and indexing rules" },
  { id: "sitemaps", label: "Sitemaps", icon: Map, description: "Sitemap configuration" },
  { id: "redirects", label: "Redirects", icon: ArrowRightLeft, description: "Redirect manager settings" },
  { id: "openGraph", label: "Open Graph", icon: Share2, description: "Social sharing settings" },
  { id: "internalLinking", label: "Internal Linking", icon: LinkIcon, description: "Auto-linking configuration" },
  { id: "audits", label: "Audits", icon: ClipboardCheck, description: "SEO audit flags" },
  { id: "bulkTools", label: "Bulk Tools", icon: Wrench, description: "Bulk operation settings" },
  { id: "changeLogs", label: "Change Logs", icon: History, description: "Change tracking settings" },
  { id: "integrations", label: "Integrations", icon: Plug, description: "Third-party integrations" },
];

export default function SettingsIndex() {
  const { toast } = useToast();
  const [showImport, setShowImport] = useState(false);
  const [importJson, setImportJson] = useState("");

  const { data: settings } = useQuery<SeoSettings>({
    queryKey: ["/api/settings"],
  });

  const handleExport = async () => {
    try {
      const response = await fetch("/api/settings/export/all");
      const data = await response.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "seo-settings.json";
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: "Settings Exported", description: "Your settings have been downloaded." });
    } catch (error) {
      toast({ title: "Export Failed", description: "Could not export settings.", variant: "destructive" });
    }
  };

  const handleImport = async () => {
    try {
      const parsed = JSON.parse(importJson);
      await apiRequest("POST", "/api/settings/import/all", parsed);
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      setShowImport(false);
      setImportJson("");
      toast({ title: "Settings Imported", description: "Your settings have been updated." });
    } catch (error) {
      toast({ title: "Import Failed", description: "Invalid JSON or import failed.", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Settings className="w-6 h-6" />
            SEO Settings
          </h1>
          <p className="text-muted-foreground">
            Configure SEO rules and templates for your store
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowImport(true)} data-testid="button-import-settings">
            <Upload className="w-4 h-4 mr-2" />
            Import
          </Button>
          <Button variant="outline" onClick={handleExport} data-testid="button-export-settings">
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {settingsSections.map((section) => {
          const Icon = section.icon;
          return (
            <Link key={section.id} href={`/settings/${section.id}`}>
              <Card className="hover-elevate cursor-pointer h-full" data-testid={`card-settings-${section.id}`}>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Icon className="w-4 h-4" />
                    {section.label}
                  </CardTitle>
                  <CardDescription className="text-sm">
                    {section.description}
                  </CardDescription>
                </CardHeader>
              </Card>
            </Link>
          );
        })}
      </div>

      <Dialog open={showImport} onOpenChange={setShowImport}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import Settings</DialogTitle>
            <DialogDescription>
              Paste your exported settings JSON below to import.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
            placeholder='{"urlCanonical": {...}, ...}'
            className="min-h-[200px] font-mono text-sm"
            data-testid="textarea-import-json"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowImport(false)}>
              Cancel
            </Button>
            <Button onClick={handleImport} data-testid="button-confirm-import">
              Import
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
