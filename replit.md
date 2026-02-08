# Shopify Product Manager

## Overview

A full-stack web application designed for comprehensive management and synchronization of Shopify store products and inventory. It offers a custom dashboard for users to connect their Shopify stores, import product catalogs, and efficiently view, filter, and update inventory levels. The application aims to streamline e-commerce operations, enhance product data quality through advanced SEO tools, and provide robust backup and categorization features.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter
- **State Management**: TanStack React Query
- **UI Components**: IBM Carbon Design System
- **Styling**: Carbon SCSS design tokens and custom utilities
- **Build Tool**: Vite
- **Structure**: Page-based with reusable components, Carbon UI Shell for navigation. Pages include Dashboard, Products, Sync, Settings (20 sub-pages), SEO Tools (12 tabs), Categories, Backups, and API Integrations.

### Backend
- **Framework**: Express.js with TypeScript
- **Server**: Node.js
- **API Design**: RESTful endpoints under `/api/`
- **Functionality**: Handles Shopify OAuth, product synchronization, inventory management, and business logic for Shopify API interactions.

### Data Storage
- **Database**: PostgreSQL
- **ORM**: Drizzle ORM
- **Schema**: Type-safe definitions in `shared/schema.ts`
- **Migrations**: Drizzle Kit
- **Key Tables**: `shops`, `products`, `url_redirects`, `syncLogs`, `productBackups`, `shopSettings`, `seoIssues`, `seoAudits`, `background_jobs`.

### Background Job System
- **Persistence**: Database-persisted jobs table for tracking progress.
- **Real-time Updates**: Server-Sent Events (SSE) for job progress streaming.
- **Resilience**: Auto-reconnection with exponential backoff for SSE, stale job detection.
- **Job Types**: "bulk_fix" (AI SEO bulk fix), "cleanup" (full SEO cleanup).

### Authentication & Authorization
- **Method**: Shopify OAuth 2.0 with HMAC verification.
- **Security**: Server-side state token generation, timestamp validation.
- **Scopes**: `read_products`, `write_products`, `write_inventory`, `read_inventory`, `read_locations`, `read_content`, `write_content`.

### Key Features
- **Product Management**: Full product import, variant support, two-way inventory sync, sync history.
- **SEO Tools**: Automated SEO analysis, AI-powered bulk fix, AI product categorization, product interlinking, comprehensive SEO settings, full SEO cleanup.
- **URL Redirects**: Automatic creation and synchronization of redirects with Shopify for handle changes.
- **Product Backups**: Automatic and manual backup system.
- **Quick Test Mode**: Limits SEO analysis to 2 products for rapid verification.
- **AI Product Identifier**: Image Recognition (OpenAI Vision), Duplicate Finder, Text/URL Lookup, Auto-Categorize.
- **One-Go SEO Fixer Pipeline**: Iterative, LLM-powered SEO content generation, validation, and revision based on deterministic scoring rules.

### Build & Deployment
- **Development**: Vite dev server with HMR.
- **Production**: Client bundled with Vite, server with esbuild.

## External Dependencies

### Shopify Integration
- **Package**: `@shopify/shopify-api`
- **API Version**: January 2025
- **Purpose**: Product fetching, inventory management, location data, Redirect API.

### Database
- **PostgreSQL**: Primary data store.
- **Driver**: `pg`
- **Session Storage**: `connect-pg-simple`.

### Environment Variables
- `DATABASE_URL`: PostgreSQL connection string.
- `SHOPIFY_API_KEY`: Shopify app API key.
- `SHOPIFY_API_SECRET`: Shopify app secret key.
- `REPLIT_DEV_DOMAIN`: Host domain for OAuth callbacks.

### AI/LLM Services
- **OpenAI Vision (gpt-4o-mini)**: For image recognition in AI Product Identifier.