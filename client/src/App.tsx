import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  Header,
  HeaderName,
  HeaderMenuButton,
  SideNav,
  SideNavItems,
  SideNavLink,
  SideNavMenu,
  SideNavMenuItem,
} from "@carbon/react";
import { ToastNotification } from "@carbon/react";
import { useLocation } from "wouter";
import { useState } from "react";
import { useToastState } from "@/hooks/use-toast";
import Dashboard from "@/pages/dashboard";
import Products from "@/pages/products";
import ProductDetail from "@/pages/product-detail";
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
import SeoTools from "@/pages/seo/index";
import Redirects from "@/pages/redirects";
import AiIdentify from "@/pages/ai-identify";

function AppRouter() {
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
      <Route path="/ai-identify" component={AiIdentify} />
      <Route path="/redirects" component={Redirects} />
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

function AppNavigation() {
  const [location, navigate] = useLocation();
  const [isSideNavExpanded, setSideNavExpanded] = useState(false);

  const isActive = (path: string) => {
    if (path === "/") return location === "/";
    return location === path || location.startsWith(path + "/");
  };

  const go = (path: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(path);
  };

  return (
    <>
      <Header aria-label="Shopify Product Manager">
        <HeaderMenuButton
          aria-label="Toggle navigation"
          onClick={() => setSideNavExpanded(!isSideNavExpanded)}
          isActive={isSideNavExpanded}
          data-testid="button-sidebar-toggle"
        />
        <HeaderName href="/" prefix="" onClick={go("/")}>
          Product Manager
        </HeaderName>
      </Header>

      <div className="app-container">
        <SideNav
          aria-label="Side navigation"
          isRail={false}
          expanded={isSideNavExpanded}
          className="app-sidenav"
        >
          <SideNavItems>
            <SideNavLink
              href="/"
              isActive={isActive("/")}
              onClick={go("/")}
              data-testid="nav-dashboard"
            >
              Dashboard
            </SideNavLink>

            <SideNavLink
              href="/products"
              isActive={isActive("/products")}
              onClick={go("/products")}
              data-testid="nav-products"
            >
              Products
            </SideNavLink>

            <SideNavMenu title="Categories" isActive={isActive("/categories")}>
              <SideNavMenuItem
                href="/categories"
                isActive={location === "/categories"}
                onClick={go("/categories")}
                data-testid="nav-sub-ai-categorization"
              >
                AI Categorization
              </SideNavMenuItem>
              <SideNavMenuItem
                href="/categories/seo"
                isActive={location === "/categories/seo"}
                onClick={go("/categories/seo")}
                data-testid="nav-sub-seo-descriptions"
              >
                SEO Descriptions
              </SideNavMenuItem>
            </SideNavMenu>

            <SideNavMenu title="SEO" isActive={isActive("/seo-tools")}>
              <SideNavMenuItem href="/seo-tools/audit" isActive={location === "/seo-tools/audit"} onClick={go("/seo-tools/audit")} data-testid="nav-sub-audit-&-fix">Audit & Fix</SideNavMenuItem>
              <SideNavMenuItem href="/seo-tools/scores" isActive={location === "/seo-tools/scores"} onClick={go("/seo-tools/scores")} data-testid="nav-sub-seo-scores">SEO Scores</SideNavMenuItem>
              <SideNavMenuItem href="/seo-tools/keywords" isActive={location === "/seo-tools/keywords"} onClick={go("/seo-tools/keywords")} data-testid="nav-sub-keywords">Keywords</SideNavMenuItem>
              <SideNavMenuItem href="/seo-tools/images" isActive={location === "/seo-tools/images"} onClick={go("/seo-tools/images")} data-testid="nav-sub-images">Images</SideNavMenuItem>
              <SideNavMenuItem href="/seo-tools/content" isActive={location === "/seo-tools/content"} onClick={go("/seo-tools/content")} data-testid="nav-sub-content-check">Content Check</SideNavMenuItem>
              <SideNavMenuItem href="/seo-tools/stale" isActive={location === "/seo-tools/stale"} onClick={go("/seo-tools/stale")} data-testid="nav-sub-freshness">Freshness</SideNavMenuItem>
              <SideNavMenuItem href="/seo-tools/links" isActive={location === "/seo-tools/links"} onClick={go("/seo-tools/links")} data-testid="nav-sub-links">Links</SideNavMenuItem>
              <SideNavMenuItem href="/seo-tools/interlink" isActive={location === "/seo-tools/interlink"} onClick={go("/seo-tools/interlink")} data-testid="nav-sub-interlinking">Interlinking</SideNavMenuItem>
              <SideNavMenuItem href="/seo-tools/export" isActive={location === "/seo-tools/export"} onClick={go("/seo-tools/export")} data-testid="nav-sub-export">Export</SideNavMenuItem>
            </SideNavMenu>

            <SideNavLink
              href="/ai-identify"
              isActive={isActive("/ai-identify")}
              onClick={go("/ai-identify")}
              data-testid="nav-ai-identify"
            >
              AI Identifier
            </SideNavLink>

            <SideNavLink
              href="/redirects"
              isActive={isActive("/redirects")}
              onClick={go("/redirects")}
              data-testid="nav-redirects"
            >
              Redirects
            </SideNavLink>

            <SideNavLink
              href="/sync"
              isActive={isActive("/sync")}
              onClick={go("/sync")}
              data-testid="nav-sync"
            >
              Sync
            </SideNavLink>

            <SideNavLink
              href="/backups"
              isActive={isActive("/backups")}
              onClick={go("/backups")}
              data-testid="nav-backups"
            >
              Backups
            </SideNavLink>

            <SideNavLink
              href="/api-integrations"
              isActive={isActive("/api-integrations")}
              onClick={go("/api-integrations")}
              data-testid="nav-api-integrations"
            >
              API Integrations
            </SideNavLink>

            <SideNavLink
              href="/settings"
              isActive={isActive("/settings")}
              onClick={go("/settings")}
              data-testid="nav-settings"
            >
              Settings
            </SideNavLink>
          </SideNavItems>
        </SideNav>

        <div className={`app-content ${isSideNavExpanded ? 'app-content-with-sidenav' : ''}`}>
          <AppRouter />
        </div>
      </div>
    </>
  );
}

function Toaster() {
  const { toasts, dismissToast } = useToastState();

  return (
    <div className="toast-container">
      {toasts.map((t) => (
        <ToastNotification
          key={t.id}
          kind={t.variant === "destructive" ? "error" : "success"}
          title={t.title}
          subtitle={t.description}
          onCloseButtonClick={() => dismissToast(t.id)}
          timeout={5000}
        />
      ))}
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppNavigation />
      <Toaster />
    </QueryClientProvider>
  );
}

export default App;
