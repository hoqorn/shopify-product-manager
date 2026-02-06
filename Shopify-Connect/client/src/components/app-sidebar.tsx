import { Package, LayoutDashboard, RefreshCw, Settings, Store, Search, Database, Plug, FolderTree, BarChart3 } from "lucide-react";
import { Link, useLocation } from "wouter";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";

interface MenuItem {
  title: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
  subItems?: Array<{ title: string; url: string }>;
}

const menuItems: MenuItem[] = [
  {
    title: "Dashboard",
    url: "/",
    icon: LayoutDashboard,
  },
  {
    title: "Products",
    url: "/products",
    icon: Package,
  },
  {
    title: "Categories",
    url: "/categories",
    icon: FolderTree,
    subItems: [
      { title: "AI Categorization", url: "/categories" },
      { title: "SEO Descriptions", url: "/categories/seo" },
    ],
  },
  {
    title: "SEO",
    url: "/seo-tools",
    icon: Search,
    subItems: [
      { title: "Audit & Fix", url: "/seo-tools/audit" },
      { title: "SEO Scores", url: "/seo-tools/scores" },
      { title: "Keywords", url: "/seo-tools/keywords" },
      { title: "Images", url: "/seo-tools/images" },
      { title: "Content Check", url: "/seo-tools/content" },
      { title: "Freshness", url: "/seo-tools/freshness" },
      { title: "Links", url: "/seo-tools/links" },
      { title: "Interlinking", url: "/seo-tools/interlinking" },
      { title: "Export", url: "/seo-tools/export" },
    ],
  },
  {
    title: "Sync",
    url: "/sync",
    icon: RefreshCw,
  },
  {
    title: "Backups",
    url: "/backups",
    icon: Database,
  },
  {
    title: "API Integrations",
    url: "/api-integrations",
    icon: Plug,
  },
  {
    title: "Settings",
    url: "/settings",
    icon: Settings,
  },
];

export function AppSidebar() {
  const [location] = useLocation();

  const isActive = (url: string, subItems?: Array<{ title: string; url: string }>) => {
    if (url === "/") return location === "/";
    if (location === url || location.startsWith(url + "/")) return true;
    if (subItems) return subItems.some(sub => location === sub.url || location.startsWith(sub.url + "/"));
    return false;
  };

  return (
    <Sidebar>
      <SidebarHeader className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-md bg-primary">
            <Store className="w-5 h-5 text-primary-foreground" />
          </div>
          <div className="flex flex-col">
            <span className="font-semibold text-sidebar-foreground">Product Manager</span>
            <span className="text-xs text-muted-foreground">Shopify App</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(item.url, item.subItems)}
                    data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    <Link href={item.subItems ? item.subItems[0].url : item.url}>
                      <item.icon className="w-4 h-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                  {item.subItems && (
                    <SidebarMenuSub>
                      {item.subItems.map((subItem) => (
                        <SidebarMenuSubItem key={subItem.url}>
                          <SidebarMenuSubButton
                            asChild
                            isActive={location === subItem.url}
                            data-testid={`nav-sub-${subItem.title.toLowerCase().replace(/\s+/g, '-')}`}
                          >
                            <Link href={subItem.url}>
                              <span>{subItem.title}</span>
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  )}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-4 border-t border-sidebar-border">
        <div className="text-xs text-muted-foreground">
          Version 1.0.0
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
