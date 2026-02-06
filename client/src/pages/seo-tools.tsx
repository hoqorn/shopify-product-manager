import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  BarChart3, Search, FileText, Image, Clock, Link2, Download, AlertTriangle,
  CheckCircle, XCircle, Copy, ChevronDown, ChevronUp, TrendingUp, Shield,
  Type, Globe, RefreshCw, GitBranch, ArrowRight, Layers, Wand2,
} from "lucide-react";
import { useState, useMemo } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLocation } from "wouter";
import type { Shop } from "@shared/schema";

type TabId = "scores" | "keywords" | "content" | "structured" | "images" | "stale" | "links" | "interlink" | "export";

const tabs: Array<{ id: TabId; label: string; icon: typeof BarChart3; description: string }> = [
  { id: "scores", label: "SEO Scores", icon: BarChart3, description: "Product SEO grades" },
  { id: "keywords", label: "Keywords", icon: Type, description: "Keyword density" },
  { id: "content", label: "Content Check", icon: FileText, description: "Duplicate & thin content" },
  { id: "structured", label: "Schema", icon: Globe, description: "Structured data" },
  { id: "images", label: "Images", icon: Image, description: "Image optimization" },
  { id: "stale", label: "Freshness", icon: Clock, description: "Stale content" },
  { id: "links", label: "Links", icon: Link2, description: "Link health" },
  { id: "interlink", label: "Interlinking", icon: GitBranch, description: "Product connections" },
  { id: "export", label: "Export", icon: Download, description: "CSV reports" },
];

function GradeBadge({ grade }: { grade: string }) {
  const colors: Record<string, string> = {
    A: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    B: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
    C: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
    D: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
    F: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  };
  return (
    <span className={`inline-flex items-center justify-center w-8 h-8 rounded-md font-bold text-sm ${colors[grade] || ""}`} data-testid={`badge-grade-${grade}`}>
      {grade}
    </span>
  );
}

function ScoreBar({ score, label }: { score: number; label: string }) {
  const color = score >= 80 ? "bg-green-500" : score >= 60 ? "bg-yellow-500" : score >= 40 ? "bg-orange-500" : "bg-red-500";
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted-foreground w-20 shrink-0">{label}</span>
      <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${score}%` }} />
      </div>
      <span className="text-xs font-medium w-8 text-right">{score}</span>
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <Card>
      <CardContent className="p-6 text-center">
        <AlertTriangle className="w-10 h-10 mx-auto text-destructive mb-2" />
        <p className="text-sm text-muted-foreground">{message}</p>
      </CardContent>
    </Card>
  );
}

function ScoresTab() {
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const { data, isLoading, isError } = useQuery<{
    scores: Array<{
      productId: string; shopifyProductId: string; title: string; imageUrl: string | null;
      overallScore: number; grade: string;
      breakdown: { titleScore: number; descriptionScore: number; imageScore: number; handleScore: number; contentQuality: number };
      issues: string[]; strengths: string[];
    }>;
    summary: { totalProducts: number; averageScore: number; gradeDistribution: Record<string, number> };
  }>({ queryKey: ["/api/seo-tools/scores"] });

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

  if (isLoading) return <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>;
  if (isError) return <Card><CardContent className="p-6 text-center"><AlertTriangle className="w-10 h-10 mx-auto text-destructive mb-2" /><p className="text-sm text-muted-foreground">Failed to load SEO scores. Please try again later.</p></CardContent></Card>;

  const summary = data?.summary;
  const avgGrade = (summary?.averageScore || 0) >= 90 ? "A" : (summary?.averageScore || 0) >= 75 ? "B" : (summary?.averageScore || 0) >= 60 ? "C" : (summary?.averageScore || 0) >= 40 ? "D" : "F";

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Average Score</div>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-2xl font-bold" data-testid="text-avg-score">{summary?.averageScore || 0}</span>
              <GradeBadge grade={avgGrade} />
            </div>
          </CardContent>
        </Card>
        {["A", "B", "C", "D", "F"].map(g => (
          <Card key={g}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <GradeBadge grade={g} />
                <span className="text-xl font-bold" data-testid={`text-grade-count-${g}`}>{summary?.gradeDistribution?.[g] || 0}</span>
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {g === "A" ? "Excellent" : g === "B" ? "Good" : g === "C" ? "Average" : g === "D" ? "Poor" : "Failing"}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {topIssues.length > 0 && (
        <Card data-testid="text-top-issues">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" /> Top Issues
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {topIssues.map(([issue, count]) => (
                <div key={issue} className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-sm">{issue}</span>
                  <Badge variant="outline" className="text-xs">{count} product{count !== 1 ? "s" : ""}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" data-testid="input-search-scores" />
        </div>
        <Select value={gradeFilter} onValueChange={setGradeFilter}>
          <SelectTrigger className="w-[140px]" data-testid="select-grade-filter">
            <SelectValue placeholder="All Grades" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Grades</SelectItem>
            {["A", "B", "C", "D", "F"].map(g => <SelectItem key={g} value={g}>Grade {g}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="text-sm text-muted-foreground">{filtered.length} products</div>

      <div className="space-y-2">
        {filtered.map(score => (
          <Card key={score.productId}>
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <GradeBadge grade={score.grade} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h4 className="font-medium text-sm truncate" data-testid={`text-product-title-${score.productId}`}>{score.title}</h4>
                    <span className="text-sm font-bold">{score.overallScore}/100</span>
                  </div>
                  <Progress value={score.overallScore} className="mt-2 h-2" />
                  <Button variant="ghost" size="sm" className="mt-2 text-muted-foreground" onClick={() => toggleExpand(score.productId)} data-testid={`button-expand-${score.productId}`}>
                    {expanded.has(score.productId) ? <ChevronUp className="w-3 h-3 mr-1" /> : <ChevronDown className="w-3 h-3 mr-1" />}
                    {expanded.has(score.productId) ? "Less" : "Details"}
                  </Button>
                  {expanded.has(score.productId) && (
                    <div className="mt-3 space-y-3">
                      <div className="space-y-1.5">
                        <ScoreBar score={score.breakdown.titleScore} label="Title" />
                        <ScoreBar score={score.breakdown.descriptionScore} label="Description" />
                        <ScoreBar score={score.breakdown.imageScore} label="Images" />
                        <ScoreBar score={score.breakdown.handleScore} label="URL Handle" />
                        <ScoreBar score={score.breakdown.contentQuality} label="Content" />
                      </div>
                      {score.issues.length > 0 && (
                        <div>
                          <div className="text-xs font-medium text-muted-foreground mb-1">Issues</div>
                          <div className="flex flex-wrap gap-1">
                            {score.issues.map((issue, i) => (
                              <Badge key={i} variant="outline" className="text-xs">{issue}</Badge>
                            ))}
                          </div>
                        </div>
                      )}
                      {score.strengths.length > 0 && (
                        <div>
                          <div className="text-xs font-medium text-muted-foreground mb-1">Strengths</div>
                          <div className="flex flex-wrap gap-1">
                            {score.strengths.map((s, i) => (
                              <Badge key={i} variant="secondary" className="text-xs">{s}</Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function KeywordsTab() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<string>("worst");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const { data, isLoading, isError } = useQuery<{
    products: Array<{
      productId: string; title: string; handle: string | null; wordCount: number;
      keywords: Array<{ word: string; count: number; density: number; inTitle: boolean; inDescription: boolean; inHandle: boolean }>;
      titleKeywords: string[]; topKeywords: string[]; missingFromTitle: string[]; keywordStuffing: string[];
      suggestedTitle: string | null; keywordScore: number;
    }>;
    summary: { totalProducts: number; avgKeywordScore: number; withStuffing: number; missingTitleKeywords: number; noDescription: number; avgWordCount: number };
  }>({ queryKey: ["/api/seo-tools/keywords"] });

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

  if (isLoading) return <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>;
  if (isError) return <Card><CardContent className="p-6 text-center"><AlertTriangle className="w-10 h-10 mx-auto text-destructive mb-2" /><p className="text-sm text-muted-foreground">Failed to load keyword data.</p></CardContent></Card>;

  const summary = data?.summary;
  const kwScoreColor = (summary?.avgKeywordScore || 0) >= 70 ? "text-green-600 dark:text-green-400" : (summary?.avgKeywordScore || 0) >= 40 ? "text-yellow-600 dark:text-yellow-400" : "text-red-600 dark:text-red-400";

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Avg Keyword Score</div>
            <div className={`text-2xl font-bold mt-1 ${kwScoreColor}`} data-testid="text-avg-kw-score">{summary?.avgKeywordScore || 0}</div>
            <Progress value={summary?.avgKeywordScore || 0} className="mt-2 h-1.5" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Products Analyzed</div>
            <div className="text-2xl font-bold mt-1" data-testid="text-keyword-count">{summary?.totalProducts || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Keyword Stuffing</div>
            <div className="text-2xl font-bold mt-1 text-red-600 dark:text-red-400">{summary?.withStuffing || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Missing Title Keywords</div>
            <div className="text-2xl font-bold mt-1 text-yellow-600 dark:text-yellow-400">{summary?.missingTitleKeywords || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Avg Word Count</div>
            <div className="text-2xl font-bold mt-1">{summary?.avgWordCount || 0}</div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" data-testid="input-search-keywords" />
        </div>
        <Select value={sortOrder} onValueChange={setSortOrder}>
          <SelectTrigger className="w-[180px]" data-testid="select-keyword-sort">
            <SelectValue placeholder="Sort by score" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="worst">Worst Score First</SelectItem>
            <SelectItem value="best">Best Score First</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        {filtered.slice(0, 50).map(item => {
          const scoreColor = item.keywordScore >= 70 ? "text-green-600 dark:text-green-400" : item.keywordScore >= 40 ? "text-yellow-600 dark:text-yellow-400" : "text-red-600 dark:text-red-400";
          const barColor = item.keywordScore >= 70 ? "bg-green-500" : item.keywordScore >= 40 ? "bg-yellow-500" : "bg-red-500";
          return (
            <Card key={item.productId}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h4 className="font-medium text-sm truncate flex-1">{item.title}</h4>
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-bold ${scoreColor}`}>{item.keywordScore}</span>
                    <span className="text-xs text-muted-foreground">{item.wordCount} words</span>
                    {item.keywordStuffing.length > 0 && <Badge variant="destructive" className="text-xs">Stuffing</Badge>}
                    <Button variant="ghost" size="icon" onClick={() => toggleExpand(item.productId)} data-testid={`button-expand-kw-${item.productId}`}>
                      {expanded.has(item.productId) ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </Button>
                  </div>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-muted overflow-hidden">
                  <div className={`h-full rounded-full ${barColor}`} style={{ width: `${item.keywordScore}%` }} />
                </div>
                {expanded.has(item.productId) && (
                  <div className="mt-3 space-y-3">
                    {item.suggestedTitle && (
                      <div className="flex items-start gap-2 bg-muted/50 dark:bg-muted/30 rounded-md p-3">
                        <Wand2 className="w-4 h-4 mt-0.5 shrink-0 text-muted-foreground" />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-medium text-muted-foreground mb-1">Suggested Title</div>
                          <div className="text-sm">{item.suggestedTitle}</div>
                        </div>
                        <Button variant="ghost" size="icon" onClick={() => copyTitle(item.suggestedTitle!, item.productId)} data-testid={`button-copy-title-${item.productId}`}>
                          <Copy className="w-3 h-3" />
                        </Button>
                      </div>
                    )}
                    <div className="grid gap-2 grid-cols-1 sm:grid-cols-2">
                      <div>
                        <div className="text-xs font-medium mb-1">Top Keywords</div>
                        <div className="space-y-1">
                          {item.keywords.slice(0, 8).map(kw => (
                            <div key={kw.word} className="flex items-center justify-between text-xs">
                              <span className="flex items-center gap-1">
                                <span className="font-mono">{kw.word}</span>
                                {kw.inTitle && <Badge variant="secondary" className="text-[10px]">title</Badge>}
                                {kw.inHandle && <Badge variant="secondary" className="text-[10px]">url</Badge>}
                              </span>
                              <span className="text-muted-foreground">{kw.count}x ({kw.density}%)</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-2">
                        {item.missingFromTitle.length > 0 && (
                          <div>
                            <div className="text-xs font-medium mb-1 text-yellow-600 dark:text-yellow-400">Missing from Title</div>
                            <div className="flex flex-wrap gap-1">
                              {item.missingFromTitle.map(w => <Badge key={w} variant="outline" className="text-xs">{w}</Badge>)}
                            </div>
                          </div>
                        )}
                        {item.keywordStuffing.length > 0 && (
                          <div>
                            <div className="text-xs font-medium mb-1 text-destructive">Over-used Keywords (&gt;3%)</div>
                            <div className="flex flex-wrap gap-1">
                              {item.keywordStuffing.map(w => <Badge key={w} variant="destructive" className="text-xs">{w}</Badge>)}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function ContentCheckTab() {
  const { data, isLoading, isError } = useQuery<{
    groups: Array<{ similarity: number; products: Array<{ productId: string; title: string; descriptionPreview: string }> }>;
    thinContent: Array<{ productId: string; title: string; wordCount: number; reason: string }>;
    supplierUrls: Array<{ productId: string; title: string; urls: string[] }>;
  }>({ queryKey: ["/api/seo-tools/duplicate-content"] });

  if (isLoading) return <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>;
  if (isError) return <ErrorState message="Failed to load content analysis." />;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 grid-cols-3">
        <Card><CardContent className="p-4"><div className="flex items-center gap-2"><FileText className="w-4 h-4 text-destructive" /><span className="text-sm text-muted-foreground">Duplicate Groups</span></div><div className="text-2xl font-bold mt-1" data-testid="text-duplicate-groups">{data?.groups.length || 0}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-yellow-500" /><span className="text-sm text-muted-foreground">Thin Content</span></div><div className="text-2xl font-bold mt-1">{data?.thinContent.length || 0}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="flex items-center gap-2"><Shield className="w-4 h-4 text-red-500" /><span className="text-sm text-muted-foreground">Supplier URLs</span></div><div className="text-2xl font-bold mt-1">{data?.supplierUrls.length || 0}</div></CardContent></Card>
      </div>

      {(data?.groups.length || 0) > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-2">Duplicate Content Groups</h3>
          <div className="space-y-2">
            {data!.groups.map((group, gi) => (
              <Card key={gi}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="destructive" className="text-xs">{group.similarity}% similar</Badge>
                    <span className="text-xs text-muted-foreground">{group.products.length} products</span>
                  </div>
                  <div className="space-y-2">
                    {group.products.map(p => (
                      <div key={p.productId} className="pl-3 border-l-2 border-muted">
                        <div className="font-medium text-sm">{p.title}</div>
                        <div className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{p.descriptionPreview}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-start gap-1.5 mt-3 text-xs text-muted-foreground">
                    <Wand2 className="w-3 h-3 mt-0.5 shrink-0" />
                    <span>Rewrite descriptions to be unique for each product</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {(data?.thinContent.length || 0) > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-2">Thin Content</h3>
          <div className="space-y-1">
            {data!.thinContent.map(item => (
              <Card key={item.productId}>
                <CardContent className="p-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <div className="font-medium text-sm">{item.title}</div>
                      <div className="text-xs text-muted-foreground">{item.reason}</div>
                    </div>
                    <Badge variant="outline" className="text-xs">{item.wordCount} words</Badge>
                  </div>
                  <div className="flex items-start gap-1.5 mt-2 text-xs text-muted-foreground">
                    <Wand2 className="w-3 h-3 mt-0.5 shrink-0" />
                    <span>Aim for 50+ words with product details, features, and benefits</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {(data?.supplierUrls.length || 0) > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-2">Supplier URLs Detected</h3>
          <div className="space-y-1">
            {data!.supplierUrls.map(item => (
              <Card key={item.productId}>
                <CardContent className="p-3">
                  <div className="font-medium text-sm">{item.title}</div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {item.urls.map((url, i) => (
                      <Badge key={i} variant="destructive" className="text-xs font-mono break-all">{url.substring(0, 60)}...</Badge>
                    ))}
                  </div>
                  <div className="flex items-start gap-1.5 mt-2 text-xs text-yellow-600 dark:text-yellow-400">
                    <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
                    <span>Remove supplier URLs before publishing</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {!data?.groups.length && !data?.thinContent.length && !data?.supplierUrls.length && (
        <Card>
          <CardContent className="p-8 text-center">
            <CheckCircle className="w-12 h-12 mx-auto text-green-500 mb-3" />
            <h3 className="font-medium">No Content Issues Found</h3>
            <p className="text-sm text-muted-foreground mt-1">Your product content looks unique and well-written.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function StructuredDataTab() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const { data, isLoading, isError } = useQuery<Array<{
    productId: string; title: string; jsonLd: object; missingFields: string[]; score: number;
  }>>({ queryKey: ["/api/seo-tools/structured-data"] });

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

  if (isLoading) return <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>;
  if (isError) return <ErrorState message="Failed to load structured data." />;

  const avgScore = filtered.length > 0 ? Math.round(filtered.reduce((s, d) => s + d.score, 0) / filtered.length) : 0;
  const fullSchema = filtered.filter(d => d.missingFields.length === 0).length;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-3">
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Average Completeness</div><div className="text-2xl font-bold mt-1">{avgScore}%</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Complete Schema</div><div className="text-2xl font-bold mt-1 text-green-600">{fullSchema}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Incomplete</div><div className="text-2xl font-bold mt-1 text-yellow-600">{filtered.length - fullSchema}</div></CardContent></Card>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" data-testid="input-search-schema" />
      </div>

      <div className="space-y-2">
        {filtered.slice(0, 50).map(item => (
          <Card key={item.productId}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <div className={`w-2 h-2 rounded-full shrink-0 ${item.score === 100 ? "bg-green-500" : item.score >= 67 ? "bg-yellow-500" : "bg-red-500"}`} />
                  <h4 className="font-medium text-sm truncate">{item.title}</h4>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">{item.score}%</span>
                  {item.missingFields.length > 0 && (
                    <Badge variant="outline" className="text-xs">{item.missingFields.length} missing</Badge>
                  )}
                  <Button variant="ghost" size="icon" onClick={() => copyJsonLd(item.jsonLd)} data-testid={`button-copy-schema-${item.productId}`}>
                    <Copy className="w-3 h-3" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => toggleExpand(item.productId)} data-testid={`button-expand-schema-${item.productId}`}>
                    {expanded.has(item.productId) ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </Button>
                </div>
              </div>
              {expanded.has(item.productId) && (
                <div className="mt-3 space-y-2">
                  {item.missingFields.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {item.missingFields.map(f => <Badge key={f} variant="destructive" className="text-xs">Missing: {f}</Badge>)}
                    </div>
                  )}
                  <pre className="text-xs bg-muted p-3 rounded-md overflow-x-auto max-h-60">{JSON.stringify(item.jsonLd, null, 2)}</pre>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function ImagesTab() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [issueFilter, setIssueFilter] = useState<string>("all");

  const { data, isLoading, isError } = useQuery<{
    results: Array<{
      productId: string; title: string; imageUrl: string | null; altText: string | null;
      score: number; issues: string[]; recommendations: string[];
      hasImage: boolean; altTextLength: number; filenameOptimized: boolean;
      suggestedAltText: string | null; suggestedFilename: string | null;
    }>;
    summary: { totalImages: number; missingImages: number; missingAltText: number; averageScore: number };
  }>({ queryKey: ["/api/seo-tools/image-audit"] });

  const filtered = useMemo(() => {
    if (!data?.results) return [];
    return data.results.filter(r => {
      if (search && !r.title.toLowerCase().includes(search.toLowerCase())) return false;
      if (issueFilter === "missing-image" && r.hasImage) return false;
      if (issueFilter === "missing-alt" && r.altTextLength > 0) return false;
      if (issueFilter === "bad-filename" && r.filenameOptimized) return false;
      return true;
    });
  }, [data?.results, search, issueFilter]);

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied", description: `${label} copied to clipboard` });
  };

  if (isLoading) return <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>;
  if (isError) return <ErrorState message="Failed to load image audit data." />;

  const summary = data?.summary;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Average Score</div><div className="text-2xl font-bold mt-1">{summary?.averageScore || 0}/100</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">With Images</div><div className="text-2xl font-bold mt-1 text-green-600">{summary?.totalImages || 0}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Missing Images</div><div className="text-2xl font-bold mt-1 text-red-600">{summary?.missingImages || 0}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Missing Alt Text</div><div className="text-2xl font-bold mt-1 text-yellow-600">{summary?.missingAltText || 0}</div></CardContent></Card>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" data-testid="input-search-images" />
        </div>
        <Select value={issueFilter} onValueChange={setIssueFilter}>
          <SelectTrigger className="w-[180px]" data-testid="select-image-filter">
            <SelectValue placeholder="All Issues" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Products</SelectItem>
            <SelectItem value="missing-image">Missing Image</SelectItem>
            <SelectItem value="missing-alt">Missing Alt Text</SelectItem>
            <SelectItem value="bad-filename">Bad Filename</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        {filtered.slice(0, 50).map(item => (
          <Card key={item.productId}>
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.altText || ""} className="w-12 h-12 rounded-md object-cover shrink-0" />
                ) : (
                  <div className="w-12 h-12 rounded-md bg-muted flex items-center justify-center shrink-0">
                    <XCircle className="w-5 h-5 text-muted-foreground" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h4 className="font-medium text-sm truncate">{item.title}</h4>
                    <span className={`text-sm font-bold ${item.score >= 70 ? "text-green-600" : item.score >= 40 ? "text-yellow-600" : "text-red-600"}`}>{item.score}/100</span>
                  </div>
                  {item.issues.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {item.issues.map((issue, i) => <Badge key={i} variant="outline" className="text-xs">{issue}</Badge>)}
                    </div>
                  )}
                  {item.recommendations.length > 0 && (
                    <div className="mt-1.5 space-y-0.5">
                      {item.recommendations.map((rec, i) => (
                        <div key={i} className="text-xs text-muted-foreground flex items-start gap-1">
                          <TrendingUp className="w-3 h-3 mt-0.5 shrink-0" />
                          {rec}
                        </div>
                      ))}
                    </div>
                  )}
                  {item.suggestedAltText && (
                    <div className="flex items-start gap-2 mt-2 bg-muted/50 dark:bg-muted/30 rounded-md p-2">
                      <Wand2 className="w-3 h-3 mt-0.5 shrink-0 text-muted-foreground" />
                      <div className="flex-1 min-w-0">
                        <div className="text-[10px] font-medium text-muted-foreground">Suggested Alt Text</div>
                        <div className="text-xs mt-0.5">{item.suggestedAltText}</div>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => copyText(item.suggestedAltText!, "Suggested alt text")} data-testid={`button-copy-alt-${item.productId}`}>
                        <Copy className="w-3 h-3" />
                      </Button>
                    </div>
                  )}
                  {item.suggestedFilename && (
                    <div className="flex items-start gap-2 mt-1.5 bg-muted/50 dark:bg-muted/30 rounded-md p-2">
                      <Wand2 className="w-3 h-3 mt-0.5 shrink-0 text-muted-foreground" />
                      <div className="flex-1 min-w-0">
                        <div className="text-[10px] font-medium text-muted-foreground">Suggested Filename</div>
                        <div className="text-xs font-mono mt-0.5">{item.suggestedFilename}</div>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => copyText(item.suggestedFilename!, "Suggested filename")} data-testid={`button-copy-filename-${item.productId}`}>
                        <Copy className="w-3 h-3" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function StaleContentTab() {
  const { data, isLoading, isError } = useQuery<{
    staleProducts: Array<{
      productId: string; title: string; lastSyncedAt: string | null;
      daysSinceUpdate: number; severity: string;
    }>;
    freshCount: number; staleCount: number; averageAge: number;
  }>({ queryKey: ["/api/seo-tools/stale-content"] });

  const severityCounts = useMemo(() => {
    if (!data?.staleProducts) return { critical: 0, warning: 0, info: 0 };
    return data.staleProducts.reduce(
      (acc, p) => {
        if (p.severity === "critical") acc.critical++;
        else if (p.severity === "warning") acc.warning++;
        else acc.info++;
        return acc;
      },
      { critical: 0, warning: 0, info: 0 }
    );
  }, [data?.staleProducts]);

  if (isLoading) return <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>;
  if (isError) return <ErrorState message="Failed to load freshness data." />;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-3">
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Fresh Content</div><div className="text-2xl font-bold mt-1 text-green-600">{data?.freshCount || 0}</div><div className="text-xs text-muted-foreground">Updated &lt; 14 days</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Stale Content</div><div className="text-2xl font-bold mt-1 text-yellow-600">{data?.staleCount || 0}</div><div className="text-xs text-muted-foreground">Needs refresh</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Average Age</div><div className="text-2xl font-bold mt-1">{data?.averageAge || 0}</div><div className="text-xs text-muted-foreground">days since update</div></CardContent></Card>
      </div>

      {(data?.staleCount || 0) > 0 && (
        <div className="grid gap-3 grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
                <span className="text-sm text-muted-foreground">Critical</span>
              </div>
              <div className="text-2xl font-bold mt-1 text-red-600 dark:text-red-400">{severityCounts.critical}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-yellow-500 shrink-0" />
                <span className="text-sm text-muted-foreground">Warning</span>
              </div>
              <div className="text-2xl font-bold mt-1 text-yellow-600 dark:text-yellow-400">{severityCounts.warning}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                <span className="text-sm text-muted-foreground">Info</span>
              </div>
              <div className="text-2xl font-bold mt-1 text-blue-600 dark:text-blue-400">{severityCounts.info}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {(data?.staleProducts.length || 0) > 0 ? (
        <div className="space-y-2">
          <div className="flex items-start gap-1.5 text-xs text-muted-foreground mb-2">
            <RefreshCw className="w-3 h-3 mt-0.5 shrink-0" />
            <span>Re-sync your products to update content freshness</span>
          </div>
          {data!.staleProducts.slice(0, 50).map(item => (
            <Card key={item.productId}>
              <CardContent className="p-3 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <div className={`w-2 h-2 rounded-full shrink-0 ${item.severity === "critical" ? "bg-red-500" : item.severity === "warning" ? "bg-yellow-500" : "bg-blue-500"}`} />
                  <span className="font-medium text-sm truncate">{item.title}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={item.severity === "critical" ? "destructive" : "outline"} className="text-xs">
                    {item.daysSinceUpdate} days
                  </Badge>
                  {item.lastSyncedAt && (
                    <span className="text-xs text-muted-foreground">
                      {new Date(item.lastSyncedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-8 text-center">
            <CheckCircle className="w-12 h-12 mx-auto text-green-500 mb-3" />
            <h3 className="font-medium">All Content is Fresh</h3>
            <p className="text-sm text-muted-foreground mt-1">Your products have been updated recently.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function LinksTab() {
  const { toast } = useToast();
  const { data, isLoading, isError } = useQuery<{
    results: Array<{
      productId: string; title: string;
      externalLinks: Array<{ url: string; hasNofollow: boolean; hasSponsored: boolean; isSupplierUrl: boolean; domain: string }>;
      issues: string[];
    }>;
    summary: { productsWithLinks: number; totalExternalLinks: number; supplierLinks: number; missingNofollow: number };
  }>({ queryKey: ["/api/seo-tools/link-audit"] });

  const copySnippet = () => {
    navigator.clipboard.writeText('rel="nofollow noopener"');
    toast({ title: "Copied", description: 'rel="nofollow noopener" copied to clipboard' });
  };

  if (isLoading) return <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>;
  if (isError) return <ErrorState message="Failed to load link audit data." />;

  const summary = data?.summary;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Products with Links</div><div className="text-2xl font-bold mt-1">{summary?.productsWithLinks || 0}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">External Links</div><div className="text-2xl font-bold mt-1">{summary?.totalExternalLinks || 0}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Supplier Links</div><div className="text-2xl font-bold mt-1 text-red-600">{summary?.supplierLinks || 0}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-sm text-muted-foreground">Missing nofollow</div><div className="text-2xl font-bold mt-1 text-yellow-600">{summary?.missingNofollow || 0}</div></CardContent></Card>
      </div>

      {(data?.results.length || 0) > 0 ? (
        <div className="space-y-2">
          {data!.results.map(item => (
            <Card key={item.productId}>
              <CardContent className="p-4">
                <h4 className="font-medium text-sm mb-2">{item.title}</h4>
                {item.issues.map((issue, i) => (
                  <div key={i} className="text-xs text-muted-foreground flex items-start gap-1 mb-1">
                    <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0 text-yellow-500" />
                    {issue}
                  </div>
                ))}
                <div className="flex flex-wrap gap-1 mt-2">
                  {item.externalLinks.map((link, i) => (
                    <div key={i} className="space-y-1">
                      <Badge variant={link.isSupplierUrl ? "destructive" : "outline"} className="text-xs">
                        {link.domain}
                        {link.hasNofollow && " [nofollow]"}
                        {link.hasSponsored && " [sponsored]"}
                      </Badge>
                      {!link.hasNofollow && (
                        <div className="flex items-center gap-1">
                          <code className="text-[10px] bg-muted px-1.5 py-0.5 rounded font-mono">rel="nofollow noopener"</code>
                          <Button variant="ghost" size="icon" onClick={copySnippet} data-testid={`button-copy-nofollow-${item.productId}-${i}`}>
                            <Copy className="w-3 h-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-8 text-center">
            <CheckCircle className="w-12 h-12 mx-auto text-green-500 mb-3" />
            <h3 className="font-medium">No Link Issues Found</h3>
            <p className="text-sm text-muted-foreground mt-1">No external links or supplier URLs detected in product descriptions.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function StrengthBar({ strength }: { strength: number }) {
  const color = strength >= 70 ? "bg-green-500" : strength >= 45 ? "bg-blue-500" : "bg-yellow-500";
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${strength}%` }} />
      </div>
      <span className="text-xs text-muted-foreground w-8 text-right shrink-0">{strength}%</span>
    </div>
  );
}

function InterlinkingTab() {
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [minStrength, setMinStrength] = useState<string>("all");

  const { data, isLoading, isError } = useQuery<{
    suggestions: Array<{
      productId: string;
      title: string;
      imageUrl: string | null;
      productType: string | null;
      vendor: string | null;
      relatedProducts: Array<{
        productId: string;
        title: string;
        imageUrl: string | null;
        handle: string | null;
        strength: number;
        reasons: string[];
      }>;
      linkCount: number;
    }>;
    summary: {
      totalProducts: number;
      productsWithLinks: number;
      totalSuggestions: number;
      averageConnections: number;
      clusters: Array<{ name: string; count: number; productIds: string[] }>;
    };
  }>({ queryKey: ["/api/seo-tools/interlinking"] });

  const filtered = useMemo(() => {
    if (!data?.suggestions) return [];
    return data.suggestions.filter(s => {
      if (search && !s.title.toLowerCase().includes(search.toLowerCase())) return false;
      if (minStrength !== "all") {
        const threshold = parseInt(minStrength);
        if (!s.relatedProducts.some(r => r.strength >= threshold)) return false;
      }
      return true;
    });
  }, [data?.suggestions, search, minStrength]);

  const toggleExpand = (id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (isLoading) return <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>;
  if (isError) return <Card><CardContent className="p-6 text-center"><AlertTriangle className="w-10 h-10 mx-auto text-destructive mb-2" /><p className="text-sm text-muted-foreground">Failed to load interlinking data. Please try again later.</p></CardContent></Card>;

  const summary = data?.summary;
  const clusters = summary?.clusters || [];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Products Linked</div>
            <div className="text-2xl font-bold mt-1" data-testid="text-products-linked">{summary?.productsWithLinks || 0}</div>
            <div className="text-xs text-muted-foreground">of {summary?.totalProducts || 0} total</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Total Suggestions</div>
            <div className="text-2xl font-bold mt-1" data-testid="text-total-suggestions">{summary?.totalSuggestions || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Avg Connections</div>
            <div className="text-2xl font-bold mt-1" data-testid="text-avg-connections">{summary?.averageConnections || 0}</div>
            <div className="text-xs text-muted-foreground">per product</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Product Clusters</div>
            <div className="text-2xl font-bold mt-1" data-testid="text-cluster-count">{clusters.length}</div>
            <div className="text-xs text-muted-foreground">groups found</div>
          </CardContent>
        </Card>
      </div>

      {clusters.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2"><Layers className="w-4 h-4" /> Product Clusters</CardTitle>
            <CardDescription>Groups of related products by type</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2 flex-wrap">
              {clusters.slice(0, 12).map(cluster => (
                <Badge key={cluster.name} variant="secondary" data-testid={`badge-cluster-${cluster.name}`}>
                  {cluster.name} ({cluster.count})
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" data-testid="input-search-interlink" />
        </div>
        <Select value={minStrength} onValueChange={setMinStrength}>
          <SelectTrigger className="w-[180px]" data-testid="select-strength-filter">
            <SelectValue placeholder="All Strengths" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Strengths</SelectItem>
            <SelectItem value="70">Strong (70%+)</SelectItem>
            <SelectItem value="45">Medium (45%+)</SelectItem>
            <SelectItem value="25">Weak (25%+)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="text-sm text-muted-foreground">{filtered.length} products with suggestions</div>

      <div className="space-y-2">
        {filtered.map(suggestion => (
          <Card key={suggestion.productId}>
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-md bg-muted flex items-center justify-center shrink-0">
                  <GitBranch className="w-4 h-4 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h4 className="font-medium text-sm truncate" data-testid={`text-interlink-product-${suggestion.productId}`}>{suggestion.title}</h4>
                    <Badge variant="secondary">{suggestion.linkCount} link{suggestion.linkCount !== 1 ? "s" : ""}</Badge>
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                    {suggestion.productType && <span>{suggestion.productType}</span>}
                    {suggestion.vendor && <span>{suggestion.vendor}</span>}
                  </div>
                  <Button variant="ghost" size="sm" className="mt-2 text-muted-foreground" onClick={() => toggleExpand(suggestion.productId)} data-testid={`button-expand-interlink-${suggestion.productId}`}>
                    {expanded.has(suggestion.productId) ? <ChevronUp className="w-3 h-3 mr-1" /> : <ChevronDown className="w-3 h-3 mr-1" />}
                    {expanded.has(suggestion.productId) ? "Hide" : "Show"} connections
                  </Button>
                  {expanded.has(suggestion.productId) && (
                    <div className="mt-3 space-y-2">
                      {suggestion.relatedProducts.map(related => (
                        <div key={related.productId} className="border rounded-md p-3">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <ArrowRight className="w-3 h-3 text-muted-foreground shrink-0" />
                              <span className="text-sm font-medium truncate">{related.title}</span>
                            </div>
                          </div>
                          <StrengthBar strength={related.strength} />
                          <div className="flex gap-1.5 flex-wrap mt-2">
                            {related.reasons.map((reason, idx) => (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {reason}
                              </Badge>
                            ))}
                          </div>
                          {related.handle && (
                            <div className="text-xs text-muted-foreground mt-1">/products/{related.handle}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {filtered.length === 0 && (
          <Card>
            <CardContent className="p-6 text-center">
              <GitBranch className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">No interlinking suggestions found matching your filters.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function ExportTab() {
  const { toast } = useToast();
  const [downloading, setDownloading] = useState(false);

  const handleExport = async () => {
    setDownloading(true);
    try {
      const response = await fetch("/api/seo-tools/export");
      if (!response.ok) throw new Error("Export failed");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `seo-report-${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast({ title: "Export Complete", description: "SEO report downloaded successfully." });
    } catch {
      toast({ title: "Export Failed", description: "Could not generate the report.", variant: "destructive" });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">SEO Report Export</CardTitle>
          <CardDescription>Download a comprehensive CSV report of all product SEO scores and metrics.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2 text-sm">
            <div className="font-medium">Report includes:</div>
            <ul className="space-y-1 text-muted-foreground">
              <li className="flex items-center gap-2"><CheckCircle className="w-3 h-3 text-green-500" /> SEO grade and score per product (A-F)</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-3 h-3 text-green-500" /> Title, description, image, handle, and content scores</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-3 h-3 text-green-500" /> Product metadata (handle, vendor, type, price, status)</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-3 h-3 text-green-500" /> Image and alt text status</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-3 h-3 text-green-500" /> Top SEO issues per product</li>
            </ul>
          </div>
          <Button onClick={handleExport} disabled={downloading} data-testid="button-export-csv">
            {downloading ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
            {downloading ? "Generating..." : "Download CSV Report"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export default function SeoToolsPage() {
  const [activeTab, setActiveTab] = useState<TabId>("scores");
  const [, navigate] = useLocation();

  const { data: shop, isLoading: shopLoading } = useQuery<Shop | null>({ queryKey: ["/api/shop"] });

  if (shopLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!shop) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">SEO Tools</h1>
          <p className="text-muted-foreground">Advanced SEO analysis and optimization tools</p>
        </div>
        <Card>
          <CardContent className="p-6 text-center">
            <BarChart3 className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No Store Connected</h3>
            <p className="text-muted-foreground">Connect your Shopify store to use SEO tools.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const renderTab = () => {
    switch (activeTab) {
      case "scores": return <ScoresTab />;
      case "keywords": return <KeywordsTab />;
      case "content": return <ContentCheckTab />;
      case "structured": return <StructuredDataTab />;
      case "images": return <ImagesTab />;
      case "stale": return <StaleContentTab />;
      case "links": return <LinksTab />;
      case "interlink": return <InterlinkingTab />;
      case "export": return <ExportTab />;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-seo-tools-heading">SEO Tools</h1>
          <p className="text-muted-foreground">Advanced SEO analysis for ecommerce, dropshipping, and affiliate stores</p>
        </div>
        <Button onClick={() => navigate("/seo")} data-testid="button-fix-all-ai">
          <Wand2 className="w-4 h-4 mr-2" />
          Fix All with AI
        </Button>
      </div>

      <Card className="border-primary/30 bg-primary/5">
        <CardContent className="p-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Wand2 className="w-5 h-5 text-primary shrink-0" />
            <div>
              <p className="text-sm font-medium">AI Bulk Fix Available</p>
              <p className="text-xs text-muted-foreground">Automatically fix SEO issues across all your products using AI - titles, descriptions, handles, and image alt text</p>
            </div>
          </div>
          <Button size="sm" onClick={() => navigate("/seo")} data-testid="button-go-to-bulk-fix">
            Go to AI Bulk Fix
            <ArrowRight className="w-4 h-4 ml-1.5" />
          </Button>
        </CardContent>
      </Card>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map(tab => {
          const Icon = tab.icon;
          return (
            <Button
              key={tab.id}
              variant={activeTab === tab.id ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveTab(tab.id)}
              className="shrink-0"
              data-testid={`tab-${tab.id}`}
            >
              <Icon className="w-3.5 h-3.5 mr-1.5" />
              {tab.label}
            </Button>
          );
        })}
      </div>

      {renderTab()}
    </div>
  );
}
