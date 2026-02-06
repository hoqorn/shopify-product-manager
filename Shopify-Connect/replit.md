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
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming (light/dark mode support)
- **Build Tool**: Vite for development and production builds

The frontend follows a page-based structure with reusable components. Pages include Dashboard, Products, Sync, and Settings. Components are organized into UI primitives (`components/ui/`) and feature-specific components.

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
- `syncLogs`: History of sync operations
- `productBackups`: Product data backups with timestamps and metadata
- `shopSettings`: SEO settings stored as JSON per shop
- `seoIssues`: SEO audit issues found in products
- `seoAudits`: SEO audit history and statistics

### Authentication & Authorization
- **Shopify OAuth**: Standard OAuth 2.0 flow with HMAC verification
- **State Management**: Server-side state token generation for OAuth security (one-time use with TTL)
- **HMAC Validation**: Cryptographic verification of all OAuth callbacks
- **Timestamp Validation**: 5-minute window for OAuth request freshness
- **Scopes**: `read_products`, `write_inventory`, `read_inventory`, `read_locations`

### Key Features
- **Product Import**: Sync products from Shopify with full pagination support
- **Variant Support**: All product variants are imported and managed individually
- **Two-Way Inventory Sync**: Push inventory changes back to Shopify
- **Sync History**: Track all sync operations with status and affected counts
- **SEO Audit**: Automated SEO analysis with deterministic rules:
  - Title length checks (too short/long/missing)
  - Meta description checks (missing/too short)
  - Duplicate title detection across products
  - Duplicate handle detection
  - URL handle SEO-friendliness checks
  - Product image presence verification
  - Auto-runs after product imports
- **AI Bulk Fix**: AI-powered SEO suggestion generator:
  - Supports multiple AI providers: OpenAI (ChatGPT), Google Gemini, Grok (xAI via OpenRouter)
  - Generates optimized titles, descriptions, handles, image alt text, and image filenames
  - Real-time progress tracking via polling (500ms intervals) with batch processing
  - Copy-to-clipboard functionality for easy application in Shopify admin
  - Located in `server/ai-seo.ts`
- **Product Categories**: AI-powered product categorization with Shopify integration:
  - Analyzes products and suggests logical categories using AI
  - Preview categories before creating in Shopify (shows "New category" label)
  - Create individual categories or all at once with one click
  - Automatically creates Shopify custom collections and assigns products
  - View existing Shopify collections on the same page
- **API Integrations Page**: Centralized management of AI provider connections:
  - View status of configured AI integrations (OpenAI, Gemini, OpenRouter)
  - Select preferred AI provider for SEO optimization
  - Instructions for configuring new integrations via Replit Tools
- **Product Backups**: Automatic and manual backup system:
  - Automatic backups created after every successful sync
  - Manual backup creation from Backups page
  - Restore functionality to revert products to previous state
  - Delete option for managing backup storage
  - Shows timestamp, product count, variant count, and sync type
- **Product Interlinking**: Internal link suggestion engine:
  - Analyzes product relatedness via shared type, vendor, keyword overlap, price similarity
  - Suggests related products with connection strength (0-100%) and reasons
  - Product cluster visualization by type
  - Search and strength filters for suggestions
  - API endpoint: `/api/seo-tools/interlinking`
- **SEO Settings**: Comprehensive settings management (18 categories):
  - URL & Canonical, Meta Title, Meta Description, Tags
  - Short/Full Description, Specifications, Images
  - Structured Data, Indexing, Sitemaps, Redirects
  - Open Graph, Internal Linking, Audits, Bulk Tools
  - Change Logs, Integrations
  - Import/Export settings functionality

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
- `DATABASE_URL`: PostgreSQL connection string
- `SHOPIFY_API_KEY`: Shopify app API key
- `SHOPIFY_API_SECRET`: Shopify app secret key
- `REPLIT_DEV_DOMAIN`: Host domain for OAuth callbacks (auto-set in Replit)