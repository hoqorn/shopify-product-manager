import {
  type Shop, type InsertShop,
  type Product, type InsertProduct,
  type SyncLog, type InsertSyncLog,
  shops, products, syncLogs
} from "@shared/schema";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq, desc } from "drizzle-orm";
import pg from "pg";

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

  // Sync log operations
  getSyncLogs(shopId: string): Promise<SyncLog[]>;
  createSyncLog(log: InsertSyncLog): Promise<SyncLog>;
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

  // Sync log operations
  async getSyncLogs(shopId: string): Promise<SyncLog[]> {
    return db.select().from(syncLogs).where(eq(syncLogs.shopId, shopId)).orderBy(desc(syncLogs.createdAt));
  }

  async createSyncLog(log: InsertSyncLog): Promise<SyncLog> {
    const [newLog] = await db.insert(syncLogs).values(log).returning();
    return newLog;
  }
}

export const storage = new DatabaseStorage();
