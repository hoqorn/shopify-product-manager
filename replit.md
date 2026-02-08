# Shopify Product Manager

## Overview

A full-stack web application for managing and synchronizing Shopify store products and inventory. The app connects to Shopify stores via OAuth, imports product catalogs, and allows users to view, filter, and update inventory levels directly from a custom dashboard.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: TanStack React Query for server state caching and synchronization
- **UI Components**: IBM Carbon Design System (@carbon/react) with Carbon icons (@carbon/icons-react)
- **Styling**: Carbon SCSS design tokens + custom carbon.scss utility classes
- **Fonts**: IBM Plex Sans and IBM Plex Mono via Google Fonts CDN
- **Build Tool**: Vite with SCSS modern-compiler API for Carbon compatibility

The frontend follows a page-based structure with reusable components. Pages include Dashboard, Products, Sync, Settings (20 sub-pages), SEO Tools (12 tabs), Categories, Backups, and API Integrations. Components are organized into feature-specific components with Carbon UI Shell for navigation layout.

### SEO Tools Architecture (Modular)
- **Main page**: `client/src/pages/seo/index.tsx` - Tab routing with wouter, QuickTest/Refresh context providers
- **12 tab files**: `client/src/pages/seo/[tab]-tab.tsx` (cleanup, ai-agent, audit, scores, keywords, content, schema, images, freshness, links, interlinking, export)
- **Shared hooks**: `client/src/hooks/use-seo-context.ts` (QuickTestContext, RefreshContext, useQuickTestQuery), `client/src/hooks/use-sse-job.ts` (SSE connection with auto-reconnection)
- **Shared components**: `client/src/components/seo/shared.tsx` (GradeBadge, ScoreBar, ErrorState, StrengthBar, utility functions), `client/src/components/seo/BulkFixButton.tsx`, `client/src/components/seo/AiFixButton.tsx`
- CleanupTab uses custom inline SSE handling (not useSSEJob) due to cleanup-specific progress fields

### Carbon Design System Notes
- Carbon Dropdown requires both `titleText` and `label` props
- Carbon ProgressBar requires `label` prop (use `hideLabel` to hide visually)
- Toast notifications use a custom global state system (use-toast.ts)
- Navigation uses Carbon UIShell (Header, SideNav, SideNavItems)
- Vite config uses `css.preprocessorOptions.scss.api: 'modern-compiler'` for Carbon SCSS

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Server**: Node.js HTTP server
- **API Design**: RESTful endpoints under `/api/` prefix
- **Development**: Hot module replacement via Vite middleware in development mode

The server handles Shopify OAuth flow, product synchronization, and inventory management. Routes are registered in `server/routes.ts` with business logic for Shopify API interactions in `server/shopify.ts`.

### Data Storage
- **Database**: PostgreSQL
- **ORM**: Drizzle ORM with type-safe schema definitions
- **Schema Location**: `shared/schema.ts` contains all table definitions
- **Migrations**: Drizzle Kit for schema migrations (`drizzle-kit push`)

Database tables:
- `shops`: Connected Shopify store credentials and configuration
- `products`: Synchronized product data including inventory levels
- `url_redirects`: URL redirect tracking (old path, new path, Shopify redirect ID, status)
- `syncLogs`: History of sync operations
- `productBackups`: Product data backups with timestamps and metadata
- `shopSettings`: SEO settings stored as JSON per shop
- `seoIssues`: SEO audit issues found in products
- `seoAudits`: SEO audit history and statistics
- `background_jobs`: Persistent background job tracking (bulk_fix, cleanup) with progress/logs/result as JSON strings

### Background Job System
- **Job helpers**: `server/jobs.ts` contains createJob, updateJobProgress, addJobLog, completeJob, getActiveJob, stopJob etc.
- **SSE streaming**: GET `/api/jobs/:id/stream` provides real-time updates via Server-Sent Events
- **Job API**: GET `/api/jobs/active?type=<type>` finds active jobs, GET `/api/jobs/:id` gets job details, POST `/api/jobs/:id/stop` stops a job
- **Frontend**: BulkFixButton and CleanupTab use EventSource to stream job updates instead of polling
- **Job types**: "bulk_fix" (AI SEO bulk fix), "cleanup" (full SEO cleanup)
- **Job statuses**: running, analyzing, generating, applying, complete, error, stopped

### Authentication & Authorization
- **Shopify OAuth**: Standard OAuth 2.0 flow with HMAC verification
- **State Management**: Server-side state token generation for OAuth security (one-time use with TTL)
- **HMAC Validation**: Cryptographic verification of all OAuth callbacks
- **Timestamp Validation**: 5-minute window for OAuth request freshness
- **Scopes**: `read_products`, `write_products`, `write_inventory`, `read_inventory`, `read_locations`, `read_content`, `write_content`

### Key Features
- **Product Import**: Sync products from Shopify with full pagination support
- **Variant Support**: All product variants are imported and managed individually
- **Two-Way Inventory Sync**: Push inventory changes back to Shopify
- **Sync History**: Track all sync operations with status and affected counts
- **SEO Audit**: Automated SEO analysis with deterministic rules
- **AI Bulk Fix**: AI-powered SEO suggestion generator
- **Product Categories**: AI-powered product categorization with Shopify integration
- **Product Backups**: Automatic and manual backup system
- **Product Interlinking**: Internal link suggestion engine
- **SEO Settings**: Comprehensive settings management (20 setting categories)
- **Full SEO Cleanup**: Comprehensive AI-powered cleanup that analyzes all products, generates fixes for titles, descriptions, handles, product types, meta descriptions, alt text, image filenames, and internal links, then pushes all changes to Shopify
- **URL Redirects**: Automatic URL redirect creation when product handles change, synced to Shopify
- **Quick Test Mode**: Toggle to limit SEO analysis to 2 products for fast verification

### Build & Deployment
- **Development**: `npm run dev` runs Vite dev server with HMR
- **Production Build**: `npm run build` bundles client with Vite and server with esbuild
- **Output**: Client assets to `dist/public/`, server bundle to `dist/index.cjs`

## External Dependencies

### Shopify Integration
- **Package**: `@shopify/shopify-api` v12.3.0
- **API Version**: January 2025
- **Purpose**: Product fetching, inventory management, location data

### Database
- **PostgreSQL**: Primary data store via `pg` driver
- **Connection**: `DATABASE_URL` environment variable required
- **Session Storage**: `connect-pg-simple` for session persistence

### Environment Variables Required
- `DATABASE_URL`: PostgreSQL connection string (auto-configured)
- `SHOPIFY_API_KEY`: Shopify app API key (optional - app runs without it)
- `SHOPIFY_API_SECRET`: Shopify app secret key (optional - app runs without it)
- `REPLIT_DEV_DOMAIN`: Host domain for OAuth callbacks (auto-set in Replit)

### Background Job System
- **Job helpers**: `server/jobs.ts` contains createJob, updateJobProgress, addJobLog, completeJob, getActiveJob, stopJob etc.
- **SSE streaming**: GET `/api/jobs/:id/stream` provides real-time updates via Server-Sent Events
- **Job API**: GET `/api/jobs/active?type=<type>` finds active jobs, GET `/api/jobs/:id` gets job details, POST `/api/jobs/:id/stop` stops a job
- **Frontend**: BulkFixButton and CleanupTab use EventSource to stream job updates instead of polling
- **Job types**: "bulk_fix" (AI SEO bulk fix), "cleanup" (full SEO cleanup)
- **Job statuses**: running, analyzing, generating, applying, complete, error, stopped

### One-Go SEO Fixer Pipeline
- **Module**: `server/seo/` directory with 4 files:
  - `rules.ts` - Configuration constants (TARGET_SCORE=100, MAX_ATTEMPTS=4, thresholds)
  - `scoring.ts` - Deterministic keyword score calculator (100 = 20+15+20+25+20)
  - `seoWriter.ts` - LLM-powered SEO content generator (structured JSON output)
  - `oneGoFixer.ts` - Pipeline orchestrator: iterates up to 4 attempts, generates title/description/handle via LLM, validates score, keeps best result
- **Score formula**: 20 (has description) + 15 (50+ words) + 20 (no keyword stuffing) + 25 (ALL top 5 keywords in title) + 20 (title/description keyword overlap >= 50%)
- **Pipeline flow**: Compute initial score -> if < 100, generate SEO fields via LLM -> validate -> if still < 100, retry with issues feedback -> return best result
- **Dry Run**: BulkFixButton has toggle to preview fixes without saving to Shopify
- **Debug endpoints**: GET `/api/seo/debug-score/:id` (score calculation), POST `/api/seo/debug-fix/:id` (run pipeline without saving)

## Recent Changes
- 2026-02-08: One-Go SEO Fixer Pipeline - Replaced old multi-phase bulk fix with iterative pipeline (max 4 attempts) that generates SEO content via LLM, validates against deterministic scoring rules, and revises until achieving score of 100. New server/seo/ module with rules.ts, scoring.ts, seoWriter.ts, oneGoFixer.ts. Both single-product AI fix and bulk fix use the pipeline. AiFixButton shows attempt progress and score breakdown. BulkFixButton has dry run toggle. Keywords tab displays score formula breakdown.
- 2026-02-08: URL Redirects feature - Automatic URL redirect creation when product handles change during SEO fixes (single fix, bulk fix). Redirects synced to Shopify via Redirect API. New Redirects page with Carbon UI for viewing/managing/deleting redirects. Added `url_redirects` table, Shopify redirect API functions (create/list/delete), updated OAuth scopes with `read_content, write_content`. Frontend at `client/src/pages/redirects.tsx`.
- 2026-02-07: Modularized SEO Tools page - Split monolithic 3,112-line seo-tools.tsx into 12 individual tab files under client/src/pages/seo/, shared hooks (use-seo-context.ts, use-sse-job.ts), and shared components (shared.tsx, BulkFixButton.tsx, AiFixButton.tsx). Main page at client/src/pages/seo/index.tsx with tab routing. Old seo-tools.tsx and seo.tsx removed. All backend APIs unchanged.
- 2026-02-07: SSE resilience for mobile - Added auto-reconnection with exponential backoff (max 5 retries) for both CleanupTab and BulkFixButton SSE connections. Added 10-second health check polling as SSE fallback. Added stale job detection: jobs inactive for 5+ minutes auto-marked as error to prevent orphaned jobs blocking new runs. Fixed race condition where reconnect could fire after job completion.
- 2026-02-07: Fixed SEO audit/fix cycle - Fixes now actually stick. Root causes: 1) Description audit was using meta description char rules on body HTML (fixed to 50-word minimum matching cleanup threshold), 2) AI title generation had no hard min/max enforcement (now enforces 30-60 chars with fallback padding using vendor/product type), 3) AI handle generation didn't validate against cleanup rules (now checks word count <=5, random chars, max 80), 4) Local DB was updated with AI-generated values instead of Shopify's actual response (now uses Shopify response data).
- 2026-02-07: Persistent background job system - Replaced in-memory progress tracking with database-persisted jobs table. Added SSE (Server-Sent Events) for real-time progress streaming. Jobs survive tab/window close - auto-reconnects on page reload. Removed old polling endpoints.
- 2026-02-07: Full SEO Cleanup feature - New "Full Cleanup" tab in SEO Tools that analyzes all products for 11 issue types and generates AI fixes. Successfully ran on 152 products: 63 titles shortened, 146 handles fixed, 152 product types set, 152 meta descriptions added, 87 image filenames fixed, 149 internal links added. Engine in server/seo-cleanup.ts, endpoints in routes.ts.
- 2026-02-07: Quick Test mode - Toggle button in SEO Tools limits all tab analyses to 2 products for rapid verification. Uses React Context for global state, query key changes trigger react-query refetches.
- 2026-02-07: SEO tools audit & fix - Fixed Freshness tab to analyze content quality (word count, HTML structure, key sections) instead of just sync age. Fixed Image Audit to resolve variant images via parent product lookup. Improved Link Audit with total/without-links/empty-description counts. Updated all frontend labels and empty states.
- 2026-02-07: Added AI SEO Agent tab - ChatGPT-powered comprehensive SEO analysis across all categories (scores, keywords, content, images, freshness, links, interlinking). Streams structured JSON report with overall grade, per-category findings, prioritized recommendations, and quick wins.
- 2026-02-07: Consolidated BulkFixButton component - removed duplicate bulk fix implementation from AuditTab, now all tabs use the shared BulkFixButton. Fixed backend to accept explicit productIds without requiring seoIssues database entries.
- 2026-02-07: Complete UI redesign - migrated from shadcn/ui + Tailwind CSS to IBM Carbon Design System. All 31 pages and 5 core components converted. Custom carbon.scss with 370+ utility classes. IBM Plex fonts loaded via Google Fonts CDN.
- 2026-02-06: Initial project setup from zip file. Made Shopify API initialization conditional so app can start without API keys configured.
