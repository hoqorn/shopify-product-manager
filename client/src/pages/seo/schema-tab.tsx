import { useQuery } from "@tanstack/react-query";
import { Tile, Button, Tag, SkeletonText, Search as CarbonSearch } from "@carbon/react";
import { Copy, ChevronDown, ChevronUp } from "lucide-react";
import { useState, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQuickTestQuery } from "@/hooks/use-seo-context";
import { ErrorState } from "@/components/seo/shared";

export default function StructuredDataTab() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const { queryKey: schemaKey } = useQuickTestQuery("/api/seo-tools/structured-data");

  const { data, isLoading, isError } = useQuery<Array<{
    productId: string; title: string; jsonLd: object; missingFields: string[]; score: number;
  }>>({ queryKey: [schemaKey] });

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.filter(d => !search || d.title.toLowerCase().includes(search.toLowerCase()));
  }, [data, search]);

  const toggleExpand = (id: string) => {
    setExpanded(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  };

  const copyJsonLd = (jsonLd: object) => {
    const script = `<script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 2)}\n</script>`;
    navigator.clipboard.writeText(script);
    toast({ title: "Copied", description: "Schema markup copied to clipboard" });
  };

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <SkeletonText key={i} paragraph lineCount={2} />)}</div>;
  if (isError) return <ErrorState message="Failed to load structured data." />;

  const avgScore = filtered.length > 0 ? Math.round(filtered.reduce((s, d) => s + d.score, 0) / filtered.length) : 0;
  const fullSchema = filtered.filter(d => d.missingFields.length === 0).length;

  return (
    <div className="space-y-4">
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <Tile><div className="text-sm text-secondary">Average Completeness</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{avgScore}%</div></Tile>
        <Tile><div className="text-sm text-secondary">Complete Schema</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#0e6027' }}>{fullSchema}</div></Tile>
        <Tile><div className="text-sm text-secondary">Incomplete</div><div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#8e6a00' }}>{filtered.length - fullSchema}</div></Tile>
      </div>

      <CarbonSearch
        labelText=""
        placeholder="Search products..."
        value={search}
        onChange={(e: any) => setSearch(e.target.value)}
        data-testid="input-search-schema"
        size="md"
      />

      <div className="space-y-4">
        {filtered.slice(0, 50).map(item => (
          <Tile key={item.productId}>
            <div className="flex-between" style={{ flexWrap: 'wrap' }}>
              <div className="flex-gap" style={{ flex: 1, minWidth: 0 }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', flexShrink: 0, background: item.score === 100 ? '#0e6027' : item.score >= 67 ? '#8e6a00' : '#da1e28' }} />
                <h4 className="font-medium text-sm truncate">{item.title}</h4>
              </div>
              <div className="flex-gap">
                <span className="text-xs text-secondary">{item.score}%</span>
                {item.missingFields.length > 0 && (
                  <Tag type="cyan" size="sm">{item.missingFields.length} missing</Tag>
                )}
                <Button kind="ghost" size="sm" hasIconOnly renderIcon={() => <Copy className="w-3 h-3" />} iconDescription="Copy schema" onClick={() => copyJsonLd(item.jsonLd)} data-testid={`button-copy-schema-${item.productId}`} />
                <Button kind="ghost" size="sm" hasIconOnly renderIcon={() => expanded.has(item.productId) ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />} iconDescription="Toggle details" onClick={() => toggleExpand(item.productId)} data-testid={`button-expand-schema-${item.productId}`} />
              </div>
            </div>
            {expanded.has(item.productId) && (
              <div className="mt-3 space-y-4">
                {item.missingFields.length > 0 && (
                  <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
                    {item.missingFields.map(f => <Tag key={f} type="red" size="sm">Missing: {f}</Tag>)}
                  </div>
                )}
                <pre style={{ fontSize: '0.75rem', background: 'var(--cds-layer-02)', padding: '0.75rem', borderRadius: '4px', overflowX: 'auto', maxHeight: '240px' }}>{JSON.stringify(item.jsonLd, null, 2)}</pre>
              </div>
            )}
          </Tile>
        ))}
      </div>
    </div>
  );
}
