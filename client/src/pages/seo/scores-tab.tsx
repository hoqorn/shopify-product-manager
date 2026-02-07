import { useQuery } from "@tanstack/react-query";
import { Tile, Button, Tag, Dropdown, ProgressBar, SkeletonText, Search as CarbonSearch } from "@carbon/react";
import { AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import { useState, useMemo } from "react";
import { useQuickTestQuery } from "@/hooks/use-seo-context";
import { GradeBadge, ScoreBar } from "@/components/seo/shared";
import BulkFixButton from "@/components/seo/BulkFixButton";
import AiFixButton from "@/components/seo/AiFixButton";

export default function ScoresTab() {
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const { queryKey: scoresKey } = useQuickTestQuery("/api/seo-tools/scores");

  const { data, isLoading, isError } = useQuery<{
    scores: Array<{
      productId: string; shopifyProductId: string; title: string; imageUrl: string | null;
      overallScore: number; grade: string;
      breakdown: { titleScore: number; descriptionScore: number; imageScore: number; handleScore: number; contentQuality: number };
      issues: string[]; strengths: string[];
    }>;
    summary: { totalProducts: number; averageScore: number; gradeDistribution: Record<string, number> };
  }>({ queryKey: [scoresKey] });

  const filtered = useMemo(() => {
    if (!data?.scores) return [];
    return data.scores.filter(s => {
      if (gradeFilter !== "all" && s.grade !== gradeFilter) return false;
      if (search && !s.title.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [data?.scores, gradeFilter, search]);

  const topIssues = useMemo(() => {
    if (!data?.scores) return [];
    const issueCounts: Record<string, number> = {};
    data.scores.forEach(s => {
      s.issues.forEach(issue => {
        issueCounts[issue] = (issueCounts[issue] || 0) + 1;
      });
    });
    return Object.entries(issueCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [data?.scores]);

  const toggleExpand = (id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <SkeletonText key={i} paragraph lineCount={3} />)}</div>;
  if (isError) return <Tile><div className="empty-state"><AlertTriangle style={{ color: '#da1e28' }} /><p className="text-sm text-secondary">Failed to load SEO scores. Please try again later.</p></div></Tile>;

  const summary = data?.summary;
  const avgGrade = (summary?.averageScore || 0) >= 90 ? "A" : (summary?.averageScore || 0) >= 75 ? "B" : (summary?.averageScore || 0) >= 60 ? "C" : (summary?.averageScore || 0) >= 40 ? "D" : "F";

  const gradeItems = [
    { id: "all", text: "All Grades" },
    ...["A", "B", "C", "D", "F"].map(g => ({ id: g, text: `Grade ${g}` })),
  ];

  return (
    <div className="space-y-4">
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
        <Tile>
          <div className="text-secondary text-sm">Average Score</div>
          <div className="flex-gap mt-1">
            <span style={{ fontSize: '1.5rem', fontWeight: 700 }} data-testid="text-avg-score">{summary?.averageScore || 0}</span>
            <GradeBadge grade={avgGrade} />
          </div>
        </Tile>
        {["A", "B", "C", "D", "F"].map(g => (
          <Tile key={g}>
            <div className="flex-between">
              <GradeBadge grade={g} />
              <span style={{ fontSize: '1.25rem', fontWeight: 700 }} data-testid={`text-grade-count-${g}`}>{summary?.gradeDistribution?.[g] || 0}</span>
            </div>
            <div className="text-xs text-secondary mt-1">
              {g === "A" ? "Excellent" : g === "B" ? "Good" : g === "C" ? "Average" : g === "D" ? "Poor" : "Failing"}
            </div>
          </Tile>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <BulkFixButton productIds={data?.scores?.filter(s => s.grade !== "A").map(s => s.productId) || []} label="AI Bulk Fix" />
      </div>

      {topIssues.length > 0 && (
        <Tile data-testid="text-top-issues">
          <h4 className="section-title flex-gap mb-2">
            <AlertTriangle className="w-4 h-4" /> Top Issues
          </h4>
          <div className="space-y-4">
            {topIssues.map(([issue, count]) => (
              <div key={issue} className="flex-between">
                <span className="text-sm">{issue}</span>
                <Tag type="cyan" size="sm">{count} product{count !== 1 ? "s" : ""}</Tag>
              </div>
            ))}
          </div>
        </Tile>
      )}

      <div className="flex-gap" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ flex: 1, minWidth: '200px' }}>
          <CarbonSearch
            labelText=""
            placeholder="Search products..."
            value={search}
            onChange={(e: any) => setSearch(e.target.value)}
            data-testid="input-search-scores"
            size="md"
          />
        </div>
        <div style={{ width: '180px' }}>
          <Dropdown
            id="grade-filter"
            label="All Grades"
            titleText=""
            items={gradeItems}
            itemToString={(item: any) => item?.text || ''}
            selectedItem={gradeItems.find(i => i.id === gradeFilter) || gradeItems[0]}
            onChange={({ selectedItem }: any) => setGradeFilter(selectedItem?.id || "all")}
            data-testid="select-grade-filter"
            size="md"
          />
        </div>
      </div>

      <div className="text-sm text-secondary">{filtered.length} products</div>

      <div className="space-y-4">
        {filtered.map(score => (
          <Tile key={score.productId}>
            <div className="flex-gap" style={{ alignItems: 'flex-start', gap: '0.75rem' }}>
              <GradeBadge grade={score.grade} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="flex-between">
                  <h4 className="font-medium text-sm truncate" data-testid={`text-product-title-${score.productId}`}>{score.title}</h4>
                  <span className="text-sm font-semibold">{score.overallScore}/100</span>
                </div>
                <div className="mt-2">
                  <ProgressBar value={score.overallScore} label="Score" hideLabel size="small" />
                </div>
                <div className="flex-gap mt-2">
                  <AiFixButton productId={score.productId} fields={["title", "description", "imageAlt"]} label="AI Fix" />
                  <Button kind="ghost" size="sm" onClick={() => toggleExpand(score.productId)} data-testid={`button-expand-${score.productId}`}>
                    {expanded.has(score.productId) ? <ChevronUp className="w-3 h-3 mr-2" /> : <ChevronDown className="w-3 h-3 mr-2" />}
                    {expanded.has(score.productId) ? "Less" : "Details"}
                  </Button>
                </div>
                {expanded.has(score.productId) && (
                  <div className="mt-3 space-y-4">
                    <div>
                      <ScoreBar score={score.breakdown.titleScore} label="Title" />
                      <ScoreBar score={score.breakdown.descriptionScore} label="Description" />
                      <ScoreBar score={score.breakdown.imageScore} label="Images" />
                      <ScoreBar score={score.breakdown.handleScore} label="URL Handle" />
                      <ScoreBar score={score.breakdown.contentQuality} label="Content" />
                    </div>
                    {score.issues.length > 0 && (
                      <div>
                        <div className="text-xs font-medium text-secondary mb-1">Issues</div>
                        <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
                          {score.issues.map((issue, i) => (
                            <Tag key={i} type="cyan" size="sm">{issue}</Tag>
                          ))}
                        </div>
                      </div>
                    )}
                    {score.strengths.length > 0 && (
                      <div>
                        <div className="text-xs font-medium text-secondary mb-1">Strengths</div>
                        <div className="flex-gap" style={{ flexWrap: 'wrap' }}>
                          {score.strengths.map((s, i) => (
                            <Tag key={i} type="green" size="sm">{s}</Tag>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </Tile>
        ))}
      </div>
    </div>
  );
}
