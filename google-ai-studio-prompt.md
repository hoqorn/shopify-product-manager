# Shopify Product Manager - Full Software Prompt

You are an expert full-stack developer working on a **Shopify Product Manager** application. This is a complete web application for managing and synchronizing Shopify store products with AI-powered SEO optimization tools.

---

## TECH STACK

### Frontend
- **React 18** with **TypeScript**
- **Wouter** for routing (lightweight React router)
- **TanStack React Query** for server state management
- **IBM Carbon Design System** (`@carbon/react`) for UI components
- **Carbon SCSS** design tokens + custom utility classes (carbon.scss with 370+ classes)
- **IBM Plex Sans / IBM Plex Mono** fonts via Google Fonts CDN
- **Vite** with SCSS `modern-compiler` API for Carbon compatibility
- **Lucide React** icons alongside `@carbon/icons-react`

### Backend
- **Express.js** with **TypeScript** (Express v5)
- **Node.js** HTTP server
- **RESTful API** under `/api/` prefix
- **tsx** for TypeScript execution in development

### Database
- **PostgreSQL** via `pg` driver
- **Drizzle ORM** with type-safe schema definitions
- Schema in `shared/schema.ts`, migrations via `drizzle-kit push`

### AI Integration
- **OpenAI** (default), **Google Gemini** (`@google/genai`), **Grok via OpenRouter** - configurable
- Used for SEO content generation, product categorization, FAQ generation

### Shopify Integration
- `@shopify/shopify-api` v12.3.0
- OAuth 2.0 with HMAC verification
- API Version: January 2025
- Scopes: `read_products, write_products, write_inventory, read_inventory, read_locations, read_content, write_content`

---

## PROJECT STRUCTURE

```
├── client/src/
│   ├── pages/
│   │   ├── dashboard.tsx              # Main dashboard
│   │   ├── products.tsx               # Product listing
│   │   ├── product-detail.tsx         # Single product view with AI fix
│   │   ├── sync.tsx                   # Shopify sync management
│   │   ├── categories.tsx             # AI product categorization
│   │   ├── category-seo.tsx           # Category SEO
│   │   ├── backups.tsx                # Product backup management
│   │   ├── redirects.tsx              # URL redirect management
│   │   ├── api-integrations.tsx       # API settings
│   │   ├── seo/                       # SEO Tools (12 tabs)
│   │   │   ├── index.tsx              # Tab routing + context providers
│   │   │   ├── audit-tab.tsx          # SEO audit results
│   │   │   ├── scores-tab.tsx         # Score overview
│   │   │   ├── keywords-tab.tsx       # Keyword analysis + AI Fix buttons
│   │   │   ├── content-tab.tsx        # Content quality
│   │   │   ├── schema-tab.tsx         # JSON-LD structured data
│   │   │   ├── images-tab.tsx         # Image SEO audit
│   │   │   ├── freshness-tab.tsx      # Content freshness
│   │   │   ├── links-tab.tsx          # External link audit
│   │   │   ├── interlinking-tab.tsx   # Internal link suggestions
│   │   │   ├── cleanup-tab.tsx        # Full AI cleanup
│   │   │   ├── ai-agent-tab.tsx       # AI SEO analysis agent
│   │   │   └── export-tab.tsx         # Data export
│   │   └── settings/                  # 20 settings sub-pages
│   │       ├── index.tsx
│   │       ├── meta-title.tsx
│   │       ├── meta-description.tsx
│   │       ├── images.tsx
│   │       ├── structured-data.tsx
│   │       ├── internal-linking.tsx
│   │       └── ... (16 more)
│   ├── components/
│   │   ├── seo/
│   │   │   ├── AiFixButton.tsx        # Single product AI fix
│   │   │   ├── BulkFixButton.tsx      # Bulk AI fix with progress
│   │   │   └── shared.tsx             # GradeBadge, ScoreBar, etc.
│   │   ├── connect-shop.tsx           # Shopify OAuth connect
│   │   ├── product-table.tsx          # Reusable product table
│   │   ├── stats-card.tsx             # Dashboard stat cards
│   │   └── sync-history.tsx           # Sync log display
│   ├── hooks/
│   │   ├── use-toast.ts               # Custom toast notification system
│   │   ├── use-seo-context.ts         # QuickTest + Refresh contexts
│   │   └── use-sse-job.ts             # SSE job tracking hook
│   └── App.tsx                        # Root app with routing
├── server/
│   ├── index.ts                       # HTTP server entry
│   ├── routes.ts                      # All API routes (~2500 lines)
│   ├── storage.ts                     # Database operations (Drizzle)
│   ├── shopify.ts                     # Shopify API helpers
│   ├── ai-seo.ts                      # AI client setup + completion helpers
│   ├── jobs.ts                        # Background job system
│   ├── seo-audit.ts                   # SEO audit engine
│   ├── seo-cleanup.ts                 # Full cleanup engine
│   ├── seo-tools.ts                   # SEO analysis utilities
│   ├── seo/                           # One-Go SEO Fixer Pipeline
│   │   ├── rules.ts                   # Constants + text utilities
│   │   ├── scoring.ts                 # Deterministic score calculator
│   │   ├── seoWriter.ts              # LLM prompt + post-processing
│   │   └── oneGoFixer.ts             # Pipeline orchestrator
│   ├── vite.ts                        # Vite dev middleware
│   └── static.ts                      # Static file serving
├── shared/
│   ├── schema.ts                      # Drizzle DB schema (all tables)
│   └── settings-defaults.ts           # Default settings + types
└── package.json
```

---

## DATABASE SCHEMA

### `shops` - Connected Shopify stores
```typescript
shops = pgTable("shops", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shopDomain: text("shop_domain").notNull().unique(),
  accessToken: text("access_token"),
  scopes: text("scopes"),
  locationId: text("location_id"),
  isActive: boolean("is_active").default(true),
  installedAt: timestamp("installed_at").defaultNow(),
});
```

### `products` - Synchronized product data
```typescript
products = pgTable("products", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shopId: varchar("shop_id").notNull().references(() => shops.id),
  shopifyProductId: text("shopify_product_id").notNull(),
  shopifyVariantId: text("shopify_variant_id"),
  inventoryItemId: text("inventory_item_id"),
  title: text("title").notNull(),
  description: text("description"),
  vendor: text("vendor"),
  productType: text("product_type"),
  handle: text("handle"),
  status: text("status").default("active"),
  imageUrl: text("image_url"),
  imageAlt: text("image_alt"),
  imageId: text("image_id"),
  inventoryQuantity: integer("inventory_quantity").default(0),
  price: decimal("price", { precision: 10, scale: 2 }),
  compareAtPrice: decimal("compare_at_price", { precision: 10, scale: 2 }),
  sku: text("sku"),
  barcode: text("barcode"),
  lastSyncedAt: timestamp("last_synced_at").defaultNow(),
});
```

### `productImages` - Product image data
```typescript
productImages = pgTable("product_images", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  productId: varchar("product_id").notNull().references(() => products.id),
  shopifyImageId: text("shopify_image_id").notNull(),
  src: text("src").notNull(),
  alt: text("alt"),
  position: integer("position").default(1),
  width: integer("width"),
  height: integer("height"),
});
```

### `seoIssues` - SEO audit issues
```typescript
seoIssues = pgTable("seo_issues", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shopId: varchar("shop_id").notNull().references(() => shops.id),
  productId: varchar("product_id").references(() => products.id),
  resourceType: text("resource_type").notNull(),
  resourceId: text("resource_id").notNull(),
  resourceTitle: text("resource_title"),
  issueType: text("issue_type").notNull(),
  severity: text("severity").notNull(),
  message: text("message").notNull(),
  currentValue: text("current_value"),
  recommendation: text("recommendation"),
  isResolved: boolean("is_resolved").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
```

### `seoAudits` - Audit history
```typescript
seoAudits = pgTable("seo_audits", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shopId: varchar("shop_id").notNull().references(() => shops.id),
  status: text("status").notNull(),
  totalProducts: integer("total_products").default(0),
  issuesFound: integer("issues_found").default(0),
  criticalCount: integer("critical_count").default(0),
  warningCount: integer("warning_count").default(0),
  infoCount: integer("info_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});
```

### `backgroundJobs` - Persistent job tracking
```typescript
backgroundJobs = pgTable("background_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  jobType: text("job_type").notNull(),
  status: text("status").notNull().default("idle"),
  progress: text("progress").notNull().default("{}"),  // JSON string
  logs: text("logs").notNull().default("[]"),           // JSON string
  result: text("result"),
  error: text("error"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
```

### `urlRedirects` - URL redirect tracking
```typescript
urlRedirects = pgTable("url_redirects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shopId: varchar("shop_id").notNull().references(() => shops.id),
  productId: varchar("product_id").references(() => products.id),
  oldPath: text("old_path").notNull(),
  newPath: text("new_path").notNull(),
  shopifyRedirectId: text("shopify_redirect_id"),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow(),
});
```

### `shopSettings` - Per-shop settings as JSON
### `productBackups` - Product data snapshots
### `syncLogs` - Sync operation history

---

## ONE-GO SEO FIXER PIPELINE (Core Feature)

This is the AI-powered SEO optimization engine. It iteratively generates and improves product titles, descriptions, and handles until achieving a perfect keyword score of 100.

### Score Formula (100 points max)
```
Score = hasDescription(20) + wordCount(15) + noStuffing(20) + titleKeywords(25) + titleDescOverlap(20)
```

| Component | Points | Criteria |
|-----------|--------|----------|
| hasDescription | +20 | Product has any description |
| wordCount | +15 | Description has 50+ words |
| noStuffing | +20 | No keyword exceeds 3% density |
| titleKeywords | +25 | ALL top 5 description keywords appear in title |
| titleDescOverlap | +20 | 50%+ of title content words appear in description |

### Pipeline Flow
```
1. Compute initial keyword score
2. If score >= 100, return (no changes needed)
3. For attempt 1 to MAX_ATTEMPTS (4):
   a. Send product data + issues + metrics to LLM
   b. LLM returns JSON: { title, description, handle }
   c. Post-process title (enforce 30-60 chars, inject missing keywords)
   d. Post-process handle (enforce lowercase, max 60 chars, max 5 words)
   e. Post-process description (validate word count, check stuffing)
   f. Compute new score with proposed fields
   g. If score >= 100, return success
   h. If score > bestScore, save as best result
   i. Feed issues back to LLM for next attempt
4. Return best result (may be < 100, marked needsReview)
```

### Rules (server/seo/rules.ts)
```typescript
SEO_RULES = {
  TITLE_MIN: 30,        // Min title length in chars
  TITLE_MAX: 60,        // Max title length in chars
  META_MIN: 140,        // Min meta description
  META_MAX: 160,        // Max meta description
  HANDLE_MAX: 60,       // Max handle length
  MIN_WORDS: 50,        // Min description words
  MAX_WORDS: 350,       // Max description words
  KEYWORD_DENSITY_MAX: 3.0,           // Max keyword density %
  KEYWORD_STUFFING_THRESHOLD: 3.0,    // Stuffing detection %
  TITLE_KEYWORD_OVERLAP_MIN: 0.5,     // 50% overlap required
  TOP_KEYWORDS_COUNT: 5,              // Top N keywords to check
  MAX_ATTEMPTS: 4,                    // Max LLM retries
  TARGET_SCORE: 100,                  // Target score
}
```

### Scoring Engine (server/seo/scoring.ts)
```typescript
// Main function: computeKeywordScore(title, description, handle) -> ScoringResult
interface ScoringResult {
  score: number;                    // 0-100
  breakdown: ScoreBreakdown;        // Points per component
  issues: ScoreIssue[];             // What's wrong
  metrics: ScoreMetrics;            // Detailed measurements
}

interface ScoreBreakdown {
  hasDescription: number;           // 0 or 20
  wordCount: number;                // 0 or 15
  noStuffing: number;               // 0 or 20
  titleKeywords: number;            // 0 or 25
  titleDescOverlap: number;         // 0 or 20
}

interface ScoreIssue {
  code: string;                     // e.g., "MISSING_TITLE_KEYWORDS"
  message: string;
  severity: "critical" | "warning" | "info";
  field: string;
  current: string | number;
  expected: string | number;
}

interface ScoreMetrics {
  titleLength: number;
  wordCount: number;
  topKeywords: string[];
  missingTitleKeywords: string[];
  stuffingKeywords: string[];
  keywordDensityMap: Record<string, number>;
  titleDescOverlapRatio: number;
}
```

### SEO Writer (server/seo/seoWriter.ts)
- Takes product data, issues, metrics, current score, attempt number
- Constructs system prompt with SEO rules and user prompt with product details
- Calls LLM for structured JSON output: { title, description, handle }
- Post-processes each field:
  - **Title**: Enforces 30-60 chars, injects missing top keywords, pads with vendor/type if too short
  - **Handle**: Enforces lowercase, a-z0-9 hyphens only, max 60 chars, max 5 words, regenerates from title if random chars detected
  - **Description**: Validates word count and keyword density

### Pipeline Orchestrator (server/seo/oneGoFixer.ts)
```typescript
interface FixerReport {
  productId: string;
  productTitle: string;
  scoreBefore: number;
  scoreAfter: number;
  breakdownBefore: ScoreBreakdown;
  breakdownAfter: ScoreBreakdown;
  issuesBefore: ScoreIssue[];
  issuesAfter: ScoreIssue[];
  attemptsUsed: number;
  finalFields: { title?: string; description?: string; handle?: string };
  needsReview: boolean;
  noChangesNeeded: boolean;
}
```

---

## KEY API ENDPOINTS

### Products
- `GET /api/products` - List all products
- `GET /api/products/:id` - Get single product
- `POST /api/products/:id/ai-fix` - Run AI fix pipeline (returns JSON with FixerReport)
- `POST /api/products/:id/ai-fix-field` - Fix single field
- `POST /api/products/:id/ai-fix/apply` - Apply pending fixes to Shopify

### SEO
- `POST /api/seo/bulk-fix` - Start bulk AI fix job (background, returns jobId)
- `GET /api/seo-tools/audit` - Run SEO audit
- `GET /api/seo-tools/keywords` - Keyword analysis
- `GET /api/seo-tools/schema` - JSON-LD analysis
- `GET /api/seo-tools/image-audit` - Image SEO audit
- `GET /api/seo-tools/stale-content` - Content freshness
- `GET /api/seo-tools/link-audit` - External link audit
- `GET /api/seo-tools/interlinking` - Internal link suggestions
- `GET /api/seo/debug-score/:id` - Debug score calculation
- `POST /api/seo/debug-fix/:id` - Debug fix pipeline

### Jobs
- `GET /api/jobs/active?type=<type>` - Get active job by type
- `GET /api/jobs/:id` - Get job details (progress, logs, status)
- `GET /api/jobs/:id/stream` - SSE stream for real-time updates
- `POST /api/jobs/:id/stop` - Stop a running job

### Shopify
- `GET /api/shopify/connect` - Start OAuth flow
- `GET /api/shopify/callback` - OAuth callback
- `POST /api/sync/products` - Sync products from Shopify
- `POST /api/products/:id/inventory` - Update inventory

### Settings
- `GET /api/settings` - Get all settings
- `POST /api/settings` - Save settings
- `GET /api/redirects` - List URL redirects
- `DELETE /api/redirects/:id` - Delete redirect

---

## BACKGROUND JOB SYSTEM

Jobs are persisted in the `background_jobs` database table. The system supports:
- **Job types**: `bulk_fix`, `cleanup`
- **Statuses**: `running`, `analyzing`, `generating`, `applying`, `complete`, `error`, `stopped`
- **Real-time updates**: SSE streaming via `/api/jobs/:id/stream` (for cleanup tab) and polling via `/api/jobs/:id` (for bulk fix)
- **Stale detection**: Jobs inactive 5+ minutes auto-marked as error
- **Progress tracking**: JSON progress object with `current`, `total`, `batch`, `totalBatches`
- **Logs**: JSON array of `{ message, type, timestamp }` entries

---

## FRONTEND PATTERNS

### Navigation
- Carbon UIShell with Header + SideNav
- Wouter for client-side routing
- Pages lazy-loaded via route matching

### Data Fetching
- TanStack React Query `useQuery` for GET requests
- `useMutation` for POST/PUT/DELETE
- Query key patterns: `["/api/endpoint", params]`
- `queryClient.invalidateQueries` for cache busting after mutations

### SEO Tools Architecture
- Main page (`seo/index.tsx`) provides QuickTestContext and RefreshContext
- 12 tab files under `seo/` directory
- QuickTest mode limits analysis to 2 products
- Each tab fetches its own data and renders independently
- Shared components: GradeBadge, ScoreBar, ErrorState

### AiFixButton Component
- Individual product AI fix (non-streaming, JSON response)
- Shows score before/after, breakdown, attempt progression
- Calls `POST /api/products/:id/ai-fix` with `{ dryRun: false, fields: [...] }`

### BulkFixButton Component
- Bulk AI fix for multiple products
- Has "Dry Run" toggle to preview without saving
- Creates background job, then polls `/api/jobs/:id` for progress
- Shows real-time log entries and progress bar

---

## ENVIRONMENT VARIABLES

```
DATABASE_URL          - PostgreSQL connection string
SHOPIFY_API_KEY       - Shopify app API key
SHOPIFY_API_SECRET    - Shopify app secret
AI_INTEGRATIONS_OPENAI_API_KEY   - OpenAI API key (default provider)
AI_INTEGRATIONS_GEMINI_API_KEY   - Google Gemini API key (optional)
AI_INTEGRATIONS_OPENROUTER_API_KEY - OpenRouter key for Grok (optional)
REPLIT_DEV_DOMAIN     - Auto-set domain for OAuth callbacks
```

---

## BUILD & RUN

```bash
# Development (with HMR)
npm run dev          # Runs tsx server/index.ts, serves frontend via Vite middleware

# Production build
npm run build        # Vite bundles client -> dist/public/, esbuild bundles server -> dist/index.cjs

# Production run
npm start            # node dist/index.cjs

# Database
npm run db:push      # Push schema changes to PostgreSQL
```

---

## KEY DECISIONS & CONSTRAINTS

1. **AI Fix uses JSON response, NOT streaming** - Due to proxy buffering issues, the AI fix endpoint returns a complete JSON response after processing (10-15 seconds). No SSE/streaming for individual fixes.

2. **Bulk Fix uses background jobs + polling** - Bulk operations run as background jobs with progress tracked in the database. Frontend polls `/api/jobs/:id` every 2 seconds for updates.

3. **Score is deterministic** - The keyword score is computed using pure rules (no AI). AI only generates the content; scoring validates it.

4. **Post-processing enforces rules** - Even if the LLM generates bad output, post-processing in seoWriter.ts corrects title length, handle format, and keyword presence.

5. **URL redirects auto-created** - When AI changes a product handle, a 301 redirect is automatically created and synced to Shopify.

6. **Carbon Design System** - All UI uses IBM Carbon components. Custom utility classes in carbon.scss. No Tailwind for layout (though some Tailwind deps remain from migration).

7. **Quick Test mode** - Global toggle limits SEO analysis to 2 products for fast testing.

8. **Drizzle ORM** - All database operations through Drizzle with type-safe queries. No raw SQL in application code.
