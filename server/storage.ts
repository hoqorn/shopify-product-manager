import {
  type Shop, type InsertShop,
  type Product, type InsertProduct,
  type ProductImage, type InsertProductImage,
  type SyncLog, type InsertSyncLog,
  type SeoIssue, type InsertSeoIssue,
  type SeoAudit, type InsertSeoAudit,
  type ShopSettings,
  type ProductBackup, type InsertProductBackup,
  type UrlRedirect, type InsertUrlRedirect,
  shops, products, productImages, syncLogs, seoIssues, seoAudits, shopSettings, productBackups, urlRedirects
} from "@shared/schema";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq, desc, and, inArray } from "drizzle-orm";
import pg from "pg";
import { type SeoSettings, type SettingsSection, defaultSettings, getDefaultsForSection } from "@shared/settings-defaults";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

export const db = drizzle(pool);

export interface IStorage {
  // Shop operations
  getShop(id: string): Promise<Shop | undefined>;
  getShopByDomain(domain: string): Promise<Shop | undefined>;
  getActiveShop(): Promise<Shop | undefined>;
  createShop(shop: InsertShop): Promise<Shop>;
  updateShop(id: string, updates: Partial<InsertShop>): Promise<Shop | undefined>;
  deleteShop(id: string): Promise<void>;

  // Product operations
  getProducts(shopId: string): Promise<Product[]>;
  getProduct(id: string): Promise<Product | undefined>;
  getProductByShopifyId(shopId: string, shopifyProductId: string): Promise<Product | undefined>;
  createProduct(product: InsertProduct): Promise<Product>;
  updateProduct(id: string, updates: Partial<InsertProduct>): Promise<Product | undefined>;
  upsertProduct(product: InsertProduct): Promise<Product>;
  deleteProductsByShop(shopId: string): Promise<void>;
  clearAllProductData(shopId: string): Promise<void>;

  // Product image operations
  getProductImages(productId: string): Promise<ProductImage[]>;
  saveProductImages(productId: string, images: InsertProductImage[]): Promise<void>;
  deleteProductImages(productId: string): Promise<void>;

  // Sync log operations
  getSyncLogs(shopId: string): Promise<SyncLog[]>;
  createSyncLog(log: InsertSyncLog): Promise<SyncLog>;

  // SEO operations
  getSeoIssues(shopId: string): Promise<SeoIssue[]>;
  getSeoIssuesByProduct(productId: string): Promise<SeoIssue[]>;
  createSeoIssue(issue: InsertSeoIssue): Promise<SeoIssue>;
  clearSeoIssues(shopId: string): Promise<void>;
  clearUnresolvedSeoIssues(shopId: string): Promise<void>;
  getResolvedSeoIssueKeys(shopId: string): Promise<Set<string>>;
  resolveSeoIssue(id: string): Promise<void>;
  getSeoAudits(shopId: string): Promise<SeoAudit[]>;
  getLatestSeoAudit(shopId: string): Promise<SeoAudit | undefined>;
  createSeoAudit(audit: InsertSeoAudit): Promise<SeoAudit>;
  updateSeoAudit(id: string, updates: Partial<InsertSeoAudit>): Promise<SeoAudit | undefined>;

  // Settings operations
  getSettings(shopId: string): Promise<SeoSettings>;
  saveSettings(shopId: string, settings: Partial<SeoSettings>): Promise<SeoSettings>;
  saveSection<K extends SettingsSection>(shopId: string, section: K, data: SeoSettings[K]): Promise<SeoSettings>;
  resetSection(shopId: string, section: SettingsSection): Promise<SeoSettings>;

  // Backup operations
  getBackups(shopId: string): Promise<ProductBackup[]>;
  getBackup(id: string): Promise<ProductBackup | undefined>;
  createBackup(backup: InsertProductBackup): Promise<ProductBackup>;
  deleteBackup(id: string): Promise<void>;
  restoreBackup(id: string): Promise<{ restoredCount: number }>;

  // URL Redirect operations
  getRedirects(shopId: string): Promise<UrlRedirect[]>;
  createRedirect(redirect: InsertUrlRedirect): Promise<UrlRedirect>;
  updateRedirect(id: string, updates: Partial<{ newPath: string; shopifyRedirectId: string | null; status: string }>): Promise<UrlRedirect>;
  deleteRedirect(id: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // Shop operations
  async getShop(id: string): Promise<Shop | undefined> {
    const [shop] = await db.select().from(shops).where(eq(shops.id, id));
    return shop;
  }

  async getShopByDomain(domain: string): Promise<Shop | undefined> {
    const [shop] = await db.select().from(shops).where(eq(shops.shopDomain, domain));
    return shop;
  }

  async getActiveShop(): Promise<Shop | undefined> {
    const [shop] = await db.select().from(shops).where(eq(shops.isActive, true)).limit(1);
    return shop;
  }

  async createShop(shop: InsertShop): Promise<Shop> {
    const [newShop] = await db.insert(shops).values(shop).returning();
    return newShop;
  }

  async updateShop(id: string, updates: Partial<InsertShop>): Promise<Shop | undefined> {
    const [updatedShop] = await db.update(shops).set(updates).where(eq(shops.id, id)).returning();
    return updatedShop;
  }

  async deleteShop(id: string): Promise<void> {
    await db.delete(products).where(eq(products.shopId, id));
    await db.delete(syncLogs).where(eq(syncLogs.shopId, id));
    await db.delete(shops).where(eq(shops.id, id));
  }

  // Product operations
  async getProducts(shopId: string): Promise<Product[]> {
    return db.select().from(products).where(eq(products.shopId, shopId));
  }

  async getProduct(id: string): Promise<Product | undefined> {
    const [product] = await db.select().from(products).where(eq(products.id, id));
    return product;
  }

  async getProductByShopifyId(shopId: string, shopifyProductId: string): Promise<Product | undefined> {
    const allProducts = await db.select().from(products).where(eq(products.shopId, shopId));
    return allProducts.find(p => p.shopifyProductId === shopifyProductId);
  }

  async createProduct(product: InsertProduct): Promise<Product> {
    const [newProduct] = await db.insert(products).values(product).returning();
    return newProduct;
  }

  async updateProduct(id: string, updates: Partial<InsertProduct>): Promise<Product | undefined> {
    const [updatedProduct] = await db
      .update(products)
      .set({ ...updates, lastSyncedAt: new Date() })
      .where(eq(products.id, id))
      .returning();
    return updatedProduct;
  }

  async upsertProduct(product: InsertProduct): Promise<Product> {
    const existing = await this.getProductByShopifyId(product.shopId, product.shopifyProductId);
    if (existing) {
      const updated = await this.updateProduct(existing.id, product);
      return updated!;
    }
    return this.createProduct(product);
  }

  async deleteProductsByShop(shopId: string): Promise<void> {
    await db.delete(products).where(eq(products.shopId, shopId));
  }

  async clearAllProductData(shopId: string): Promise<void> {
    await db.delete(seoIssues).where(eq(seoIssues.shopId, shopId));
    await db.delete(seoAudits).where(eq(seoAudits.shopId, shopId));
    await db.delete(syncLogs).where(eq(syncLogs.shopId, shopId));
    await db.delete(productBackups).where(eq(productBackups.shopId, shopId));
    const shopProducts = await db.select({ id: products.id }).from(products).where(eq(products.shopId, shopId));
    const productIdList = shopProducts.map(p => p.id);
    if (productIdList.length > 0) {
      for (let i = 0; i < productIdList.length; i += 100) {
        const batch = productIdList.slice(i, i + 100);
        await db.delete(productImages).where(inArray(productImages.productId, batch));
      }
    }
    await db.delete(products).where(eq(products.shopId, shopId));
  }

  // Product image operations
  async getProductImages(productId: string): Promise<ProductImage[]> {
    return db.select().from(productImages).where(eq(productImages.productId, productId)).orderBy(productImages.position);
  }

  async saveProductImages(productId: string, images: InsertProductImage[]): Promise<void> {
    await db.delete(productImages).where(eq(productImages.productId, productId));
    if (images.length > 0) {
      await db.insert(productImages).values(images);
    }
  }

  async deleteProductImages(productId: string): Promise<void> {
    await db.delete(productImages).where(eq(productImages.productId, productId));
  }

  // Sync log operations
  async getSyncLogs(shopId: string): Promise<SyncLog[]> {
    return db.select().from(syncLogs).where(eq(syncLogs.shopId, shopId)).orderBy(desc(syncLogs.createdAt));
  }

  async createSyncLog(log: InsertSyncLog): Promise<SyncLog> {
    const [newLog] = await db.insert(syncLogs).values(log).returning();
    return newLog;
  }

  // SEO operations
  async getSeoIssues(shopId: string): Promise<SeoIssue[]> {
    return db.select().from(seoIssues).where(eq(seoIssues.shopId, shopId)).orderBy(desc(seoIssues.createdAt));
  }

  async getSeoIssuesByProduct(productId: string): Promise<SeoIssue[]> {
    return db.select().from(seoIssues).where(eq(seoIssues.productId, productId));
  }

  async createSeoIssue(issue: InsertSeoIssue): Promise<SeoIssue> {
    const [newIssue] = await db.insert(seoIssues).values(issue).returning();
    return newIssue;
  }

  async clearSeoIssues(shopId: string): Promise<void> {
    await db.delete(seoIssues).where(eq(seoIssues.shopId, shopId));
  }

  async clearUnresolvedSeoIssues(shopId: string): Promise<void> {
    await db.delete(seoIssues).where(and(eq(seoIssues.shopId, shopId), eq(seoIssues.isResolved, false)));
  }

  async getResolvedSeoIssueKeys(shopId: string): Promise<Set<string>> {
    const resolved = await db.select({ productId: seoIssues.productId, issueType: seoIssues.issueType })
      .from(seoIssues)
      .where(and(eq(seoIssues.shopId, shopId), eq(seoIssues.isResolved, true)));
    return new Set(resolved.map(r => `${r.productId}::${r.issueType}`));
  }

  async resolveSeoIssue(id: string): Promise<void> {
    await db.update(seoIssues).set({ isResolved: true, updatedAt: new Date() }).where(eq(seoIssues.id, id));
  }

  async getSeoAudits(shopId: string): Promise<SeoAudit[]> {
    return db.select().from(seoAudits).where(eq(seoAudits.shopId, shopId)).orderBy(desc(seoAudits.createdAt));
  }

  async getLatestSeoAudit(shopId: string): Promise<SeoAudit | undefined> {
    const [audit] = await db.select().from(seoAudits).where(eq(seoAudits.shopId, shopId)).orderBy(desc(seoAudits.createdAt)).limit(1);
    return audit;
  }

  async createSeoAudit(audit: InsertSeoAudit): Promise<SeoAudit> {
    const [newAudit] = await db.insert(seoAudits).values(audit).returning();
    return newAudit;
  }

  async updateSeoAudit(id: string, updates: Partial<InsertSeoAudit>): Promise<SeoAudit | undefined> {
    const [updatedAudit] = await db.update(seoAudits).set(updates).where(eq(seoAudits.id, id)).returning();
    return updatedAudit;
  }

  // Settings operations
  async getSettings(shopId: string): Promise<SeoSettings> {
    const [record] = await db.select().from(shopSettings).where(eq(shopSettings.shopId, shopId));
    if (!record) {
      return { ...defaultSettings };
    }
    try {
      const parsed = JSON.parse(record.settingsJson);
      return { ...defaultSettings, ...parsed };
    } catch {
      return { ...defaultSettings };
    }
  }

  async saveSettings(shopId: string, settings: Partial<SeoSettings>): Promise<SeoSettings> {
    const current = await this.getSettings(shopId);
    const merged = { ...current, ...settings };
    const settingsJson = JSON.stringify(merged);

    const [existing] = await db.select().from(shopSettings).where(eq(shopSettings.shopId, shopId));
    if (existing) {
      await db.update(shopSettings)
        .set({ settingsJson, updatedAt: new Date() })
        .where(eq(shopSettings.shopId, shopId));
    } else {
      await db.insert(shopSettings).values({ shopId, settingsJson });
    }
    return merged;
  }

  async saveSection<K extends SettingsSection>(shopId: string, section: K, data: SeoSettings[K]): Promise<SeoSettings> {
    const current = await this.getSettings(shopId);
    (current as unknown as Record<string, unknown>)[section] = data;
    return this.saveSettings(shopId, current);
  }

  async resetSection(shopId: string, section: SettingsSection): Promise<SeoSettings> {
    const current = await this.getSettings(shopId);
    (current as unknown as Record<string, unknown>)[section] = getDefaultsForSection(section);
    return this.saveSettings(shopId, current);
  }

  // Backup operations
  async getBackups(shopId: string): Promise<ProductBackup[]> {
    return db.select().from(productBackups).where(eq(productBackups.shopId, shopId)).orderBy(desc(productBackups.createdAt));
  }

  async getBackup(id: string): Promise<ProductBackup | undefined> {
    const [backup] = await db.select().from(productBackups).where(eq(productBackups.id, id));
    return backup;
  }

  async createBackup(backup: InsertProductBackup): Promise<ProductBackup> {
    const [newBackup] = await db.insert(productBackups).values(backup).returning();
    return newBackup;
  }

  async deleteBackup(id: string): Promise<void> {
    await db.delete(productBackups).where(eq(productBackups.id, id));
  }

  async restoreBackup(id: string): Promise<{ restoredCount: number }> {
    const backup = await this.getBackup(id);
    if (!backup) {
      throw new Error("Backup not found");
    }

    let productsData: Product[];
    try {
      productsData = JSON.parse(backup.dataJson) as Product[];
      if (!Array.isArray(productsData)) {
        throw new Error("Invalid backup data format");
      }
    } catch (parseError) {
      throw new Error("Backup data is corrupted or invalid");
    }
    
    // Clear existing products for this shop
    await this.deleteProductsByShop(backup.shopId);

    // Restore products from backup
    let restoredCount = 0;
    for (const product of productsData) {
      const { id: _id, lastSyncedAt: _lastSyncedAt, ...productData } = product;
      await this.createProduct(productData as InsertProduct);
      restoredCount++;
    }

    return { restoredCount };
  }

  // URL Redirect operations
  async getRedirects(shopId: string): Promise<UrlRedirect[]> {
    return db.select().from(urlRedirects).where(eq(urlRedirects.shopId, shopId)).orderBy(desc(urlRedirects.createdAt));
  }

  async createRedirect(redirect: InsertUrlRedirect): Promise<UrlRedirect> {
    const [newRedirect] = await db.insert(urlRedirects).values(redirect).returning();
    return newRedirect;
  }

  async updateRedirect(id: string, updates: Partial<{ newPath: string; shopifyRedirectId: string | null; status: string }>): Promise<UrlRedirect> {
    const updateData: Record<string, any> = {};
    if (updates.newPath !== undefined) updateData.newPath = updates.newPath;
    if (updates.shopifyRedirectId !== undefined) updateData.shopifyRedirectId = updates.shopifyRedirectId;
    if (updates.status !== undefined) updateData.status = updates.status;
    const [updated] = await db.update(urlRedirects).set(updateData).where(eq(urlRedirects.id, id)).returning();
    return updated;
  }

  async deleteRedirect(id: string): Promise<void> {
    await db.delete(urlRedirects).where(eq(urlRedirects.id, id));
  }
}

export const storage = new DatabaseStorage();
