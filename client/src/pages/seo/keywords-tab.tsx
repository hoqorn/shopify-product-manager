import { useQuery } from "@tanstack/react-query";
import { Tile, Button, Tag, Dropdown, ProgressBar, SkeletonText, Search as CarbonSearch } from "@carbon/react";
import { AlertTriangle, ChevronDown, ChevronUp, Copy, Wand2 } from "lucide-react";
import { useState, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQuickTestQuery } from "@/hooks/use-seo-context";
import BulkFixButton from "@/components/seo/BulkFixButton";
import AiFixButton from "@/components/seo/AiFixButton";

export default function KeywordsTab() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<string>("worst");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const { queryKey: keywordsKey } = useQuickTestQuery("/api/seo-tools/keywords");

  const { data, isLoading, isError } = useQuery<{
    products: Array<{
      productId: string; title: string; handle: string | null; wordCount: number;
      keywords: Array<{ word: string; count: number; density: number; inTitle: boolean; inDescription: boolean; inHandle: boolean }>;
      titleKeywords: string[]; topKeywords: string[]; missingFromTitle: string[]; keywordStuffing: string[];
      suggestedTitle: string | null; keywordScore: number;
    }>;
    summary: { totalProducts: number; avgKeywordScore: number; withStuffing: number; missingTitleKeywords: number; noDescription: number; avgWordCount: number };
  }>({ queryKey: [keywordsKey] });

  const filtered = useMemo(() => {
    if (!data?.products) return [];
    let items = data.products.filter(k => !search || k.title.toLowerCase().includes(search.toLowerCase()));
    items = [...items].sort((a, b) => sortOrder === "best" ? b.keywordScore - a.keywordScore : a.keywordScore - b.keywordScore);
    return items;
  }, [data?.products, search, sortOrder]);

  const toggleExpand = (id: string) => {
    setExpanded(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  };

  const copyTitle = (title: string, productId: string) => {
    navigator.clipboard.writeText(title);
    toast({ title: "Copied", description: "Suggested title copied to clipboard" });
  };

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <SkeletonText key={i} paragraph lineCount={2} />)}</div>;
  if (isError) return <Tile><div className="empty-state"><AlertTriangle style={{ color: '#da1e28' }} /><p className="text-sm text-secondary">Failed to load keyword data.</p></div></Tile>;

  const summary = data?.summary;
  const productsNeedingFix = data?.products?.filter(p => p.keywordScore < 100) || [];

  const sortItems = [
    { id: "worst", text: "Worst Score First" },
    { id: "best", text: "Best Score First" },
  ];

  return (
    <div className="space-y-4">
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        <Tile>
          <div className="text-sm text-secondary">Avg Keyword Score</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: (summary?.avgKeywordScore || 0) >= 90 ? '#0e6027' : (summary?.avgKeywordScore || 0) >= 70 ? '#8e6a00' : '#da1e28' }}>{summary?.avgKeywordScore || 0}</div>
          <div className="mt-2">
            <ProgressBar value={summary?.avgKeywordScore || 0} label="Keyword Score" hideLabel size="small" />
          </div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Products Analyzed</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{summary?.totalProducts || 0}</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Keyword Stuffing</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: (summary?.withStuffing || 0) > 0 ? '#da1e28' : '#0e6027' }}>{summary?.withStuffing || 0}</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Missing Title Keywords</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: (summary?.missingTitleKeywords || 0) > 0 ? '#8e6a00' : '#0e6027' }}>{summary?.missingTitleKeywords || 0}</div>
        </Tile>
        <Tile>
          <div className="text-sm text-secondary">Avg Word Count</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{summary?.avgWordCount || 0}</div>
        </Tile>
      </div>

      <Tile style={{ background: 'var(--cds-layer-02)', padding: '0.75rem' }}>
        <div className="text-xs text-secondary mb-1" style={{ fontWeight: 600 }}>Score Breakdown (per product)</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.5rem', fontSize: '0.7rem' }}>
          <div><Tag type="cool-gray" size="sm">+20</Tag> Has Description</div>
          <div><Tag type="cool-gray" size="sm">+15</Tag> 50+ Words</div>
          <div><Tag type="cool-gray" size="sm">+20</Tag> No Stuffing</div>
          <div><Tag type="cool-gray" size="sm">+25</Tag> Top 5 KW in Title</div>
          <div><Tag type="cool-gray" size="sm">+20</Tag> Title/Desc Overlap</div>
        </div>
      </Tile>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <BulkFixButton
          productIds={productsNeedingFix.map(p => p.productId)}
          label="AI Bulk Fix"
        />
      </div>

      <div className="flex-gap" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ flex: 1, minWidth: '200px' }}>
          <CarbonSearch
            labelText=""
            placeholder="Search products..."
            value={search}
            onChange={(e: any) => setSearch(e.target.value)}
            size="md"
          />
        </div>
        <div style={{ width: '200px' }}>
          <Dropdown
            id="keyword-sort"
            label="Sort by score"
            titleText=""
            items={sortItems}
            itemToString={(item: any) => item?.text || ''}
            selectedItem={sortItems.find(i => i.id === sortOrder) || sortItems[0]}
            onChange={({ selectedItem }: any) => setSortOrder(selectedItem?.id || "worst")}
            size="md"
          />
        </div>
      </div>

      <div className="space-y-4">
        {filtered.slice(0, 50).map(item => (
          <Tile key={item.productId}>
            <div className="flex-between" style={{ flexWrap: 'wrap' }}>
              <h4 className="font-medium text-sm truncate" style={{ flex: 1 }}>{item.title}</h4>
              <div className="flex-gap">
                <span className="text-sm font-semibold" style={{ color: item.keywordScore >= 100 ? '#0e6027' : item.keywordScore >= 70 ? '#8e6a00' : '#da1e28' }}>{item.keywordScore}</span>
                <span className="text-xs text-secondary">{item.wordCount} words</span>
                {item.keywordStuffing.length > 0 && <Tag type="red" size="sm">Stuffing</Tag>}
                {item.missingFromTitle.length > 0 && <Tag type="cyan" size="sm">{item.missingFromTitle.length} missing</Tag>}
                {item.keywordScore >= 100 && <Tag type="green" size="sm">100</Tag>}
                {item.keywordScore < 100 && (
                  <AiFixButton productId={item.productId} fields={["title", "description"]} label="AI Fix" />
                )}
                <Button kind="ghost" size="sm" hasIconOnly renderIcon={() => expanded.has(item.productId) ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />} iconDescription="Toggle details" onClick={() => toggleExpand(item.productId)} />
              </div>
            </div>
            <div className="mt-2">
              <ProgressBar value={item.keywordScore} label="Score" hideLabel size="small" />
            </div>
            {expanded.has(item.productId) && (
              <div className="mt-3 space-y-4">
                {item.suggestedTitle && (
                  <div className="flex-gap" style={{ alignItems: 'flex-start', background: 'var(--cds-layer-02)', borderRadius: '4px', padding: '0.75rem' }}>
                    <Wand2 className="w-4 h-4" style={{ flexShrink: 0, marginTop: '2px', color: '#525252' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="text-xs font-medium text-secondary mb-1">Suggested Title</div>
                      <div className="text-sm">{item.suggestedTitle}</div>
                    </div>
                    <Button kind="ghost" size="sm" hasIconOnly renderIcon={() => <Copy className="w-3 h-3" />} iconDescription="Copy title" onClick={() => copyTitle(item.suggestedTitle!, item.productId)} />
                  </div>
                )}
                <div className="two-column-grid">
                  <div>
                    <div className="text-xs font-medium mb-1">Top Keywords</div>
                    <div>
                      {item.keywords.slice(0, 8).map(kw => (
                        <div key={kw.word} className="flex-between text-xs" style={{ padding: '2px 0' }}>
                          <span className="flex-gap">
                            <span style={{ fontFamily: 'monospace' }}>{kw.word}</span>
                            {kw.inTitle && <Tag type="cool-gray" size="sm">title</Tag>}
                            {kw.inHandle && <Tag type="cool-gray" size="sm">url</Tag>}
                          </span>
                          <span className="text-secondary">{kw.count}x ({kw.density}%)</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-4">
                    {item.missingFromTitle.length > 0 && (
                      <div>
                        <div className="text-xs font-medium mb-1" style={{ color: '#8e6a00' }}>Missing from Title</div>
                        <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
                          {item.missingFromTitle.map(w => <Tag key={w} type="cyan" size="sm">{w}</Tag>)}
                        </div>
                      </div>
                    )}
                    {item.keywordStuffing.length > 0 && (
                      <div>
                        <div className="text-xs font-medium mb-1" style={{ color: '#da1e28' }}>Over-used Keywords (&gt;3%)</div>
                        <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
                          {item.keywordStuffing.map(w => <Tag key={w} type="red" size="sm">{w}</Tag>)}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </Tile>
        ))}
      </div>
    </div>
  );
}
