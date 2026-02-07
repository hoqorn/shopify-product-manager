import { useQuery } from "@tanstack/react-query";
import { Tile, Button, Tag, SkeletonText } from "@carbon/react";
import { Link2, AlertTriangle, CheckCircle, Copy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuickTestQuery } from "@/hooks/use-seo-context";
import { ErrorState } from "@/components/seo/shared";

export default function LinksTab() {
  const { toast } = useToast();
  const { queryKey: linksKey } = useQuickTestQuery("/api/seo-tools/link-audit");
  const { data, isLoading, isError } = useQuery<{
    results: Array<{
      productId: string; title: string;
      externalLinks: Array<{ url: string; hasNofollow: boolean; hasSponsored: boolean; isSupplierUrl: boolean; domain: string }>;
      issues: string[];
    }>;
    summary: { totalProducts: number; productsWithLinks: number; productsWithoutLinks: number; productsWithEmptyDescriptions: number; totalExternalLinks: number; supplierLinks: number; missingNofollow: number };
  }>({ queryKey: [linksKey] });

  const copySnippet = () => {
    navigator.clipboard.writeText('rel="nofollow noopener"');
    toast({ title: "Copied", description: 'rel="nofollow noopener" copied to clipboard' });
  };

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <SkeletonText key={i} paragraph lineCount={2} />)}</div>;
  if (isError) return <ErrorState message="Failed to load link audit data." />;

  const summary = data?.summary;
  const productsWithIssues = data?.results?.filter(r => r.externalLinks.length > 0) || [];

  return (
    <div className="space-y-4">
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        <Tile>
          <div className="flex-gap"><Link2 className="w-4 h-4" /><span className="text-sm text-secondary">Total Products</span></div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{summary?.totalProducts || 0}</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">With External Links</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#8e6a00' }}>{summary?.productsWithLinks || 0}</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Without Links</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#0e6027' }}>{summary?.productsWithoutLinks || 0}</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Empty Descriptions</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{summary?.productsWithEmptyDescriptions || 0}</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Supplier Links</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#da1e28' }}>{summary?.supplierLinks || 0}</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Missing Nofollow</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#8e6a00' }}>{summary?.missingNofollow || 0}</div>
        </Tile>
      </div>

      {productsWithIssues.length > 0 ? (
        <div className="space-y-4">
          {productsWithIssues.map(item => (
            <Tile key={item.productId}>
              <h4 className="font-medium text-sm mb-2">{item.title}</h4>
              {item.issues.length > 0 && (
                <div className="flex-gap mb-2" style={{ flexWrap: 'wrap' }}>
                  {item.issues.map((issue, i) => (
                    <Tag key={i} type="cyan" size="sm">{issue}</Tag>
                  ))}
                </div>
              )}
              <div className="space-y-4">
                {item.externalLinks.map((link, i) => (
                  <div key={i} style={{ paddingLeft: '0.75rem', borderLeft: '2px solid var(--cds-border-subtle)' }}>
                    <Tag type={link.isSupplierUrl ? "red" : link.hasNofollow ? "green" : "cyan"} size="sm" style={{ fontFamily: 'monospace', wordBreak: 'break-all', maxWidth: '100%', whiteSpace: 'normal' }}>
                      {link.url.substring(0, 80)}{link.url.length > 80 ? "..." : ""}
                      {link.isSupplierUrl && " [supplier]"}
                      {link.hasNofollow && " [nofollow]"}
                      {link.hasSponsored && " [sponsored]"}
                    </Tag>
                    {!link.hasNofollow && (
                      <div className="flex-gap mt-1">
                        <code style={{ fontSize: '10px', background: 'var(--cds-layer-02)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'monospace' }}>rel="nofollow noopener"</code>
                        <Button kind="ghost" size="sm" hasIconOnly renderIcon={() => <Copy className="w-3 h-3" />} iconDescription="Copy nofollow" onClick={copySnippet} data-testid={`button-copy-nofollow-${item.productId}-${i}`} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Tile>
          ))}
        </div>
      ) : (
        <Tile>
          <div className="empty-state">
            <CheckCircle style={{ color: '#0e6027' }} />
            <h3>Clean Link Profile</h3>
            <p>None of your {summary?.totalProducts || 0} products contain external links in their descriptions. This is good for SEO - no link juice is leaking to external sites.</p>
          </div>
        </Tile>
      )}
    </div>
  );
}
