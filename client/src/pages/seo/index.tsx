import { useQuery } from "@tanstack/react-query";
import {
  Tile,
  Button,
  Tag,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  SkeletonText,
} from "@carbon/react";
import {
  BarChart3, FileText, Image, Clock, Link2, Download,
  Type, Globe, GitBranch, Wand2, Bot, Zap,
} from "lucide-react";
import { useState, useCallback, useEffect } from "react";
import { useLocation, useRoute } from "wouter";
import type { Shop } from "@shared/schema";
import { QuickTestContext, RefreshContext } from "@/hooks/use-seo-context";

import CleanupTab from "./cleanup-tab";
import AiAgentTab from "./ai-agent-tab";
import AuditTab from "./audit-tab";
import ScoresTab from "./scores-tab";
import KeywordsTab from "./keywords-tab";
import ContentCheckTab from "./content-tab";
import StructuredDataTab from "./schema-tab";
import ImagesTab from "./images-tab";
import FreshnessTab from "./freshness-tab";
import LinksTab from "./links-tab";
import InterlinkingTab from "./interlinking-tab";
import ExportTab from "./export-tab";

type TabId = "agent" | "audit" | "scores" | "keywords" | "content" | "structured" | "images" | "stale" | "links" | "interlink" | "export" | "cleanup";

const tabs: Array<{ id: TabId; label: string; icon: typeof BarChart3; description: string }> = [
  { id: "cleanup", label: "Full Cleanup", icon: Zap, description: "Comprehensive SEO cleanup" },
  { id: "agent", label: "AI Agent", icon: Bot, description: "AI-powered SEO analysis" },
  { id: "audit", label: "Audit & Fix", icon: Wand2, description: "AI-powered bulk fix" },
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

export default function SeoToolsPage() {
  const [, params] = useRoute("/seo-tools/:tab");
  const [, navigate] = useLocation();
  const tabParam = params?.tab as TabId | undefined;
  const [activeTab, setActiveTab] = useState<TabId>(tabParam && tabs.some(t => t.id === tabParam) ? tabParam : "agent");
  const [quickTest, setQuickTest] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const triggerRefresh = useCallback(() => setRefreshKey(k => k + 1), []);

  useEffect(() => {
    if (tabParam && tabs.some(t => t.id === tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const { data: shop, isLoading: shopLoading } = useQuery<Shop | null>({ queryKey: ["/api/shop"] });

  if (shopLoading) {
    return (
      <div className="space-y-6">
        <SkeletonText heading width="200px" />
        <SkeletonText paragraph lineCount={4} />
      </div>
    );
  }

  if (!shop) {
    return (
      <div className="space-y-6">
        <div className="page-header">
          <div>
            <h1>SEO Tools</h1>
            <p>Advanced SEO analysis and optimization tools</p>
          </div>
        </div>
        <Tile>
          <div className="empty-state">
            <BarChart3 />
            <h3>No Store Connected</h3>
            <p>Connect your Shopify store to use SEO tools.</p>
          </div>
        </Tile>
      </div>
    );
  }

  const tabIndex = tabs.findIndex(t => t.id === activeTab);

  return (
    <div className="space-y-4">
      <div className="page-header">
        <div>
          <h1 data-testid="text-seo-tools-heading">SEO Tools</h1>
          <p>Advanced SEO analysis for ecommerce, dropshipping, and affiliate stores</p>
        </div>
        <Button
          kind={quickTest ? "primary" : "secondary"}
          size="sm"
          onClick={() => setQuickTest(!quickTest)}
          renderIcon={() => <Bot className="w-4 h-4" />}
        >
          {quickTest ? "Quick Test ON (2 Products)" : "Quick Test (2 Products)"}
        </Button>
      </div>

      {quickTest && (
        <Tag type="blue" size="md">Testing with 2 products only — toggle off to see all products</Tag>
      )}

      <RefreshContext.Provider value={{ refreshKey, triggerRefresh }}>
      <QuickTestContext.Provider value={{ quickTest, setQuickTest }}>
        <Tabs
          selectedIndex={tabIndex >= 0 ? tabIndex : 0}
          onChange={({ selectedIndex }: { selectedIndex: number }) => {
            const tab = tabs[selectedIndex];
            if (tab) {
              navigate(`/seo-tools/${tab.id}`);
              setActiveTab(tab.id);
            }
          }}
        >
          <TabList aria-label="SEO Tools tabs" contained>
            {tabs.map(tab => {
              const Icon = tab.icon;
              return (
                <Tab key={tab.id} data-testid={`tab-${tab.id}`}>
                  <span className="flex-gap">
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </span>
                </Tab>
              );
            })}
          </TabList>
          <TabPanels>
            <TabPanel><CleanupTab /></TabPanel>
            <TabPanel><AiAgentTab /></TabPanel>
            <TabPanel><AuditTab /></TabPanel>
            <TabPanel><ScoresTab /></TabPanel>
            <TabPanel><KeywordsTab /></TabPanel>
            <TabPanel><ContentCheckTab /></TabPanel>
            <TabPanel><StructuredDataTab /></TabPanel>
            <TabPanel><ImagesTab /></TabPanel>
            <TabPanel><FreshnessTab /></TabPanel>
            <TabPanel><LinksTab /></TabPanel>
            <TabPanel><InterlinkingTab /></TabPanel>
            <TabPanel><ExportTab /></TabPanel>
          </TabPanels>
        </Tabs>
      </QuickTestContext.Provider>
      </RefreshContext.Provider>
    </div>
  );
}
