import { useState, useContext } from "react";
import { Button } from "@carbon/react";
import { Wand2, Loader2, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { RefreshContext } from "@/hooks/use-seo-context";

export default function AiFixButton({ productId, fields, size = "sm", label = "AI Fix", onApplied }: {
  productId: string;
  fields: string[];
  size?: "sm" | "default" | "icon";
  label?: string;
  onApplied?: () => void;
}) {
  const { toast } = useToast();
  const { triggerRefresh } = useContext(RefreshContext);
  const [generating, setGenerating] = useState(false);
  const [fixes, setFixes] = useState<Record<string, { before: string; after: string }> | null>(null);
  const [applying, setApplying] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });

  const generate = async () => {
    setGenerating(true);
    setFixes(null);
    setProgress({ current: 0, total: 0 });
    try {
      const res = await fetch(`/api/products/${productId}/ai-fix`, { method: "POST" });
      const reader = res.body?.getReader();
      if (!reader) throw new Error("No response stream");

      const decoder = new TextDecoder();
      let buffer = "";
      const collectedFixes: Record<string, { before: string; after: string }> = {};

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.type === "error") {
              throw new Error(event.error);
            }
            if (event.type === "start") {
              setProgress({ current: 0, total: event.total });
            }
            if (event.type === "fix" && event.fix) {
              if (fields.includes(event.fix.field)) {
                collectedFixes[event.fix.field] = {
                  before: event.fix.field === "title" ? (event.fix.productTitle || "")
                    : event.fix.field === "description" ? "(current description)"
                    : event.fix.field === "imageAlt" ? "(current alt text)"
                    : event.fix.field === "handle" ? "(current handle)"
                    : "",
                  after: event.fix.suggestion,
                };
              }
              setProgress({ current: event.current, total: event.total });
            }
            if (event.type === "complete") {
              setProgress({ current: event.total, total: event.total });
            }
          } catch (parseError: any) {
            if (parseError.message && !parseError.message.includes("JSON")) {
              throw parseError;
            }
          }
        }
      }

      if (Object.keys(collectedFixes).length > 0) {
        setFixes(collectedFixes);
      } else {
        toast({ title: "No Fixes", description: "AI did not generate fixes for the requested fields." });
      }
    } catch (error: any) {
      toast({ title: "AI Fix Error", description: error.message, variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  };

  const apply = async () => {
    if (!fixes) return;
    setApplying(true);
    try {
      const fixValues: Record<string, string> = {};
      for (const [field, fix] of Object.entries(fixes)) {
        fixValues[field] = fix.after;
      }
      const res = await fetch(`/api/products/${productId}/ai-fix/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fixes: fixValues }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to apply fix");
      toast({ title: "Fix Applied", description: "Changes saved to Shopify successfully." });
      setFixes(null);
      triggerRefresh();
      onApplied?.();
    } catch (error: any) {
      toast({ title: "Apply Error", description: error.message, variant: "destructive" });
    } finally {
      setApplying(false);
    }
  };

  if (fixes) {
    return (
      <div style={{ marginTop: '0.5rem', border: '1px solid var(--cds-border-subtle)', borderRadius: '4px', padding: '0.75rem', background: 'var(--cds-layer-02)' }}>
        <div className="text-secondary text-xs flex-gap mb-2">
          <Wand2 className="w-3 h-3" /> AI Suggestions
        </div>
        {Object.entries(fixes).map(([field, fix]) => (
          <div key={field} style={{ marginBottom: '0.5rem' }}>
            <div className="text-xs font-medium" style={{ textTransform: 'capitalize' }}>{field === "imageAlt" ? "Image Alt Text" : field === "imageFilename" ? "Image Filename" : field}</div>
            <div className="text-xs text-secondary" style={{ textDecoration: 'line-through' }}>{fix.before || "(empty)"}</div>
            <div className="text-xs">{fix.after}</div>
          </div>
        ))}
        <div className="flex-gap mt-2">
          <Button kind="primary" size="sm" onClick={apply} disabled={applying} data-testid={`button-apply-fix-${productId}`}>
            {applying ? <Loader2 className="w-3 h-3 mr-2 animate-spin" /> : <CheckCircle className="w-3 h-3 mr-2" />}
            {applying ? "Applying..." : "Apply to Shopify"}
          </Button>
          <Button kind="secondary" size="sm" onClick={() => setFixes(null)} data-testid={`button-cancel-fix-${productId}`}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Button
      kind="tertiary"
      size="sm"
      onClick={generate}
      disabled={generating}
      data-testid={`button-ai-fix-${productId}`}
    >
      {generating ? <Loader2 className="w-3 h-3 mr-2 animate-spin" /> : <Wand2 className="w-3 h-3 mr-2" />}
      {generating ? (progress.total > 0 ? `${progress.current}/${progress.total}` : "Starting...") : label}
    </Button>
  );
}
