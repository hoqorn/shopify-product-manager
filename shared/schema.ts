import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean, decimal } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const shops = pgTable("shops", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shopDomain: text("shop_domain").notNull().unique(),
  accessToken: text("access_token"),
  scopes: text("scopes"),
  locationId: text("location_id"),
  isActive: boolean("is_active").default(true),
  installedAt: timestamp("installed_at").defaultNow(),
});

export const products = pgTable("products", {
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

export const productImages = pgTable("product_images", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  productId: varchar("product_id").notNull().references(() => products.id),
  shopifyImageId: text("shopify_image_id").notNull(),
  src: text("src").notNull(),
  alt: text("alt"),
  position: integer("position").default(1),
  width: integer("width"),
  height: integer("height"),
});

export const syncLogs = pgTable("sync_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shopId: varchar("shop_id").notNull().references(() => shops.id),
  syncType: text("sync_type").notNull(),
  status: text("status").notNull(),
  productsAffected: integer("products_affected").default(0),
  message: text("message"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const seoIssues = pgTable("seo_issues", {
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

export const seoAudits = pgTable("seo_audits", {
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

export const insertShopSchema = createInsertSchema(shops).omit({ id: true, installedAt: true });
export const insertProductSchema = createInsertSchema(products).omit({ id: true, lastSyncedAt: true });
export const insertProductImageSchema = createInsertSchema(productImages).omit({ id: true });
export const insertSyncLogSchema = createInsertSchema(syncLogs).omit({ id: true, createdAt: true });
export const insertSeoIssueSchema = createInsertSchema(seoIssues).omit({ id: true, createdAt: true, updatedAt: true });
export const insertSeoAuditSchema = createInsertSchema(seoAudits).omit({ id: true, createdAt: true });

export type InsertShop = z.infer<typeof insertShopSchema>;
export type Shop = typeof shops.$inferSelect;

export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof products.$inferSelect;

export type InsertProductImage = z.infer<typeof insertProductImageSchema>;
export type ProductImage = typeof productImages.$inferSelect;

export type InsertSyncLog = z.infer<typeof insertSyncLogSchema>;
export type SyncLog = typeof syncLogs.$inferSelect;

export type InsertSeoIssue = z.infer<typeof insertSeoIssueSchema>;
export type SeoIssue = typeof seoIssues.$inferSelect;

export type InsertSeoAudit = z.infer<typeof insertSeoAuditSchema>;
export type SeoAudit = typeof seoAudits.$inferSelect;

export const shopSettings = pgTable("shop_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shopId: varchar("shop_id").notNull().references(() => shops.id).unique(),
  settingsJson: text("settings_json").notNull().default("{}"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const productBackups = pgTable("product_backups", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shopId: varchar("shop_id").notNull().references(() => shops.id),
  name: text("name").notNull(),
  description: text("description"),
  productCount: integer("product_count").default(0),
  variantCount: integer("variant_count").default(0),
  dataJson: text("data_json").notNull(),
  syncType: text("sync_type"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertProductBackupSchema = createInsertSchema(productBackups).omit({ id: true, createdAt: true });
export type InsertProductBackup = z.infer<typeof insertProductBackupSchema>;
export type ProductBackup = typeof productBackups.$inferSelect;

export const insertShopSettingsSchema = createInsertSchema(shopSettings).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertShopSettings = z.infer<typeof insertShopSettingsSchema>;
export type ShopSettings = typeof shopSettings.$inferSelect;

export const backgroundJobs = pgTable("background_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  jobType: text("job_type").notNull(),
  status: text("status").notNull().default("idle"),
  progress: text("progress").notNull().default("{}"),
  logs: text("logs").notNull().default("[]"),
  result: text("result"),
  error: text("error"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertBackgroundJobSchema = createInsertSchema(backgroundJobs).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertBackgroundJob = z.infer<typeof insertBackgroundJobSchema>;
export type BackgroundJob = typeof backgroundJobs.$inferSelect;

export const urlRedirects = pgTable("url_redirects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shopId: varchar("shop_id").notNull().references(() => shops.id),
  productId: varchar("product_id").references(() => products.id),
  oldPath: text("old_path").notNull(),
  newPath: text("new_path").notNull(),
  shopifyRedirectId: text("shopify_redirect_id"),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUrlRedirectSchema = createInsertSchema(urlRedirects).omit({ id: true, createdAt: true });
export type InsertUrlRedirect = z.infer<typeof insertUrlRedirectSchema>;
export type UrlRedirect = typeof urlRedirects.$inferSelect;

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
