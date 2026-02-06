import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import Dashboard from "@/pages/dashboard";
import Products from "@/pages/products";
import ProductDetail from "@/pages/product-detail";
import SeoAudit from "@/pages/seo";
import Sync from "@/pages/sync";
import Backups from "@/pages/backups";
import NotFound from "@/pages/not-found";
import SettingsIndex from "@/pages/settings/index";
import UrlCanonicalSettings from "@/pages/settings/url-canonical";
import MetaTitleSettings from "@/pages/settings/meta-title";
import MetaDescriptionSettings from "@/pages/settings/meta-description";
import TagsSettings from "@/pages/settings/tags";
import ShortDescriptionSettings from "@/pages/settings/short-description";
import FullDescriptionSettings from "@/pages/settings/full-description";
import SpecificationsSettings from "@/pages/settings/specifications";
import ImagesSettings from "@/pages/settings/images";
import StructuredDataSettings from "@/pages/settings/structured-data";
import IndexingSettings from "@/pages/settings/indexing";
import SitemapsSettings from "@/pages/settings/sitemaps";
import RedirectsSettings from "@/pages/settings/redirects";
import OpenGraphSettings from "@/pages/settings/open-graph";
import InternalLinkingSettings from "@/pages/settings/internal-linking";
import AuditsSettings from "@/pages/settings/audits";
import BulkToolsSettings from "@/pages/settings/bulk-tools";
import ChangeLogsSettings from "@/pages/settings/change-logs";
import IntegrationsSettings from "@/pages/settings/integrations";
import ApiIntegrations from "@/pages/api-integrations";
import Categories from "@/pages/categories";
import CategorySeo from "@/pages/category-seo";
import SeoTools from "@/pages/seo-tools";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/dashboard"><Redirect to="/" /></Route>
      <Route path="/products" component={Products} />
      <Route path="/products/:id" component={ProductDetail} />
      <Route path="/categories" component={Categories} />
      <Route path="/categories/seo" component={CategorySeo} />
      <Route path="/seo"><Redirect to="/seo-tools/audit" /></Route>
      <Route path="/seo-tools/:tab?" component={SeoTools} />
      <Route path="/sync" component={Sync} />
      <Route path="/backups" component={Backups} />
      <Route path="/api-integrations" component={ApiIntegrations} />
      <Route path="/settings" component={SettingsIndex} />
      <Route path="/settings/urlCanonical" component={UrlCanonicalSettings} />
      <Route path="/settings/metaTitle" component={MetaTitleSettings} />
      <Route path="/settings/metaDescription" component={MetaDescriptionSettings} />
      <Route path="/settings/tags" component={TagsSettings} />
      <Route path="/settings/shortDescription" component={ShortDescriptionSettings} />
      <Route path="/settings/fullDescription" component={FullDescriptionSettings} />
      <Route path="/settings/specifications" component={SpecificationsSettings} />
      <Route path="/settings/images" component={ImagesSettings} />
      <Route path="/settings/structuredData" component={StructuredDataSettings} />
      <Route path="/settings/indexing" component={IndexingSettings} />
      <Route path="/settings/sitemaps" component={SitemapsSettings} />
      <Route path="/settings/redirects" component={RedirectsSettings} />
      <Route path="/settings/openGraph" component={OpenGraphSettings} />
      <Route path="/settings/internalLinking" component={InternalLinkingSettings} />
      <Route path="/settings/audits" component={AuditsSettings} />
      <Route path="/settings/bulkTools" component={BulkToolsSettings} />
      <Route path="/settings/changeLogs" component={ChangeLogsSettings} />
      <Route path="/settings/integrations" component={IntegrationsSettings} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <SidebarProvider style={style as React.CSSProperties}>
          <div className="flex h-screen w-full">
            <AppSidebar />
            <div className="flex flex-col flex-1 min-w-0">
              <header className="flex items-center justify-between gap-4 p-3 border-b shrink-0">
                <SidebarTrigger data-testid="button-sidebar-toggle" />
                <ThemeToggle />
              </header>
              <main className="flex-1 overflow-auto p-6">
                <Router />
              </main>
            </div>
          </div>
        </SidebarProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
