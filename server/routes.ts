import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import {
  fetchShopifyProducts,
  fetchShopifyLocations,
  getAuthUrl,
  exchangeCodeForToken,
  generateOAuthState,
  validateOAuthState,
  verifyHmac,
  updateShopifyInventory,
  updateShopifyProduct,
  replaceProductImage,
  fetchProductImageId,
  createShopifyRedirect,
  fetchShopifyRedirects,
  deleteShopifyRedirect,
} from "./shopify";
import { runSeoAudit } from "./seo-audit";
import { calculateProductSeoScores, analyzeKeywordDensity, detectDuplicateContent, generateStructuredData, auditImages, detectStaleContent, auditLinks, generateCsvExport, analyzeInterlinking } from "./seo-tools";
import { generateBulkFixes, generateFixForIssue, generateFieldFix, generateDestuffedDescription, SeoFix, generateProductFAQs, setAiSettings, getAiProviderName, categorizeProducts, generateCollectionDescriptions } from "./ai-seo";
import { type SettingsSection, defaultSettings } from "@shared/settings-defaults";
import { fetchShopifyCollections, createShopifyCollection, fetchShopifyCollectionsWithDetails, updateShopifyCollectionDescription } from "./shopify";
import { analyzeProductIssues, buildInterlinkMap, getIssuesList, generateProductTypeFix, generateInternalLinks, generateMetaDescription, type CleanupReport } from "./seo-cleanup";
import { createJob, updateJobProgress, addJobLog, completeJob, getActiveJob, getJob, getJobRaw, getJobStatus, stopJob, updateJobStatus, markStaleJobsAsError } from "./jobs";

async function autoCreateRedirect(
  shopDomain: string,
  accessToken: string,
  shopId: string,
  productId: string,
  oldHandle: string | null,
  newHandle: string
): Promise<void> {
  if (!oldHandle || oldHandle === newHandle) return;
  const oldPath = `/products/${oldHandle}`;
  const newPath = `/products/${newHandle}`;
  try {
    const shopifyRedirect = await createShopifyRedirect(shopDomain, accessToken, oldPath, newPath);
    await storage.createRedirect({
      shopId,
      productId,
      oldPath,
      newPath,
      shopifyRedirectId: shopifyRedirect?.id?.toString() || null,
      status: shopifyRedirect ? "active" : "local_only",
    });
    console.log(`URL redirect created: ${oldPath} -> ${newPath}`);
  } catch (err) {
    console.error(`Failed to create redirect ${oldPath} -> ${newPath}:`, err);
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Get active shop
  app.get("/api/shop", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      res.json(shop || null);
    } catch (error) {
      console.error("Error getting shop:", error);
      res.status(500).json({ error: "Failed to get shop" });
    }
  });

  // Check integration status (API keys configured)
  app.get("/api/integrations/status", (req, res) => {
    res.json({
      openai: !!process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
      gemini: !!process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
      openrouter: !!process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY,
    });
  });

  // Shopify OAuth initiation
  app.get("/api/auth/shopify", (req, res) => {
    const shop = req.query.shop as string;
    if (!shop) {
      return res.status(400).json({ error: "Shop domain required" });
    }

    // Validate shop domain format
    const shopDomain = shop.includes(".myshopify.com") ? shop : `${shop}.myshopify.com`;
    if (!/^[a-zA-Z0-9][a-zA-Z0-9-]*\.myshopify\.com$/.test(shopDomain)) {
      return res.status(400).json({ error: "Invalid shop domain format" });
    }

    const host = req.get("host") || "localhost:5000";
    const protocol = req.get("x-forwarded-proto") || req.protocol || "https";
    const redirectUri = `${protocol}://${host}/api/auth/shopify/callback`;
    
    // Generate secure state token
    const state = generateOAuthState(shopDomain);
    const authUrl = getAuthUrl(shopDomain, redirectUri, state);
    res.redirect(authUrl);
  });

  // Shopify OAuth callback
  app.get("/api/auth/shopify/callback", async (req, res) => {
    const { code, shop, state, hmac, timestamp } = req.query;

    if (!code || !shop || !state) {
      return res.status(400).send("Missing required parameters");
    }

    // Validate HMAC signature
    const queryParams = req.query as Record<string, string | string[] | undefined>;
    if (!verifyHmac(queryParams)) {
      console.error("HMAC verification failed");
      return res.status(401).send("Invalid HMAC signature");
    }

    // Validate state token
    if (!validateOAuthState(state as string, shop as string)) {
      console.error("State validation failed");
      return res.status(401).send("Invalid state token");
    }

    // Validate timestamp (within 5 minutes)
    if (timestamp) {
      const ts = parseInt(timestamp as string, 10);
      const now = Math.floor(Date.now() / 1000);
      if (Math.abs(now - ts) > 300) {
        return res.status(401).send("Request expired");
      }
    }

    try {
      const accessToken = await exchangeCodeForToken(shop as string, code as string);

      // Fetch locations to store the primary location (optional - may require additional approval)
      let primaryLocationId: string | null = null;
      try {
        const locations = await fetchShopifyLocations(shop as string, accessToken);
        primaryLocationId = locations[0]?.id?.toString() || null;
      } catch (locationError) {
        console.log("Could not fetch locations (may require merchant approval):", locationError);
        // Continue without location - inventory updates won't work but product sync will
      }

      // Check if shop exists
      let existingShop = await storage.getShopByDomain(shop as string);
      
      if (existingShop) {
        await storage.updateShop(existingShop.id, {
          accessToken,
          isActive: true,
          scopes: "read_products,write_products,write_inventory,read_inventory,read_locations",
          locationId: primaryLocationId,
        });
      } else {
        await storage.createShop({
          shopDomain: shop as string,
          accessToken,
          isActive: true,
          scopes: "read_products,write_products,write_inventory,read_inventory,read_locations",
          locationId: primaryLocationId,
        });
      }

      // Send HTML that closes the popup and refreshes the parent
      res.send(`
        <!DOCTYPE html>
        <html>
          <head><title>Connected</title></head>
          <body>
            <script>
              if (window.opener) {
                window.opener.location.reload();
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
            <p>Store connected successfully! This window will close automatically.</p>
          </body>
        </html>
      `);
    } catch (error) {
      console.error("OAuth callback error:", error);
      res.status(500).send("Authentication failed");
    }
  });

  // Disconnect shop
  app.delete("/api/shop", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (shop) {
        await storage.deleteShop(shop.id);
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Error disconnecting shop:", error);
      res.status(500).json({ error: "Failed to disconnect shop" });
    }
  });

  app.delete("/api/products/all", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.status(404).json({ error: "No active shop found" });
      }
      await storage.clearAllProductData(shop.id);
      res.json({ success: true, message: "All product data cleared" });
    } catch (error) {
      console.error("Error clearing product data:", error);
      res.status(500).json({ error: "Failed to clear product data" });
    }
  });

  // Get products
  app.get("/api/products", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.json([]);
      }
      const products = await storage.getProducts(shop.id);
      res.json(products);
    } catch (error) {
      console.error("Error getting products:", error);
      res.status(500).json({ error: "Failed to get products" });
    }
  });

  // Update product inventory (local and push to Shopify)
  app.patch("/api/products/:id/inventory", async (req, res) => {
    try {
      const { id } = req.params;
      const { quantity } = req.body;

      if (typeof quantity !== "number" || quantity < 0) {
        return res.status(400).json({ error: "Quantity must be a non-negative number" });
      }

      const product = await storage.getProduct(id);
      if (!product) {
        return res.status(404).json({ error: "Product not found" });
      }

      const shop = await storage.getActiveShop();
      if (!shop || !shop.accessToken) {
        return res.status(400).json({ error: "No connected shop" });
      }

      // Update in Shopify if we have the necessary IDs
      if (product.inventoryItemId && shop.locationId) {
        try {
          await updateShopifyInventory(
            shop.shopDomain,
            shop.accessToken,
            product.inventoryItemId,
            shop.locationId,
            quantity
          );
        } catch (shopifyError) {
          console.error("Failed to update Shopify inventory:", shopifyError);
          // Continue to update local even if Shopify fails
        }
      }

      // Update local database
      const updatedProduct = await storage.updateProduct(id, { inventoryQuantity: quantity });
      res.json(updatedProduct);
    } catch (error) {
      console.error("Error updating inventory:", error);
      res.status(500).json({ error: "Failed to update inventory" });
    }
  });

  // Get single product by ID
  app.get("/api/products/:id", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.status(400).json({ error: "No shop connected" });
      }

      const product = await storage.getProduct(req.params.id);
      if (!product) {
        return res.status(404).json({ error: "Product not found" });
      }

      // Verify shop ownership
      if (product.shopId !== shop.id) {
        return res.status(403).json({ error: "Not authorized" });
      }

      res.json(product);
    } catch (error) {
      console.error("Error getting product:", error);
      res.status(500).json({ error: "Failed to get product" });
    }
  });

  // Get SEO issues for a specific product
  app.get("/api/products/:id/seo-issues", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.json([]);
      }

      const product = await storage.getProduct(req.params.id);
      if (!product || product.shopId !== shop.id) {
        return res.json([]);
      }

      const issues = await storage.getSeoIssuesByProduct(req.params.id);
      res.json(issues);
    } catch (error) {
      console.error("Error getting product SEO issues:", error);
      res.status(500).json({ error: "Failed to get SEO issues" });
    }
  });

  // Get product images
  app.get("/api/products/:id/images", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.json([]);
      }

      const product = await storage.getProduct(req.params.id);
      if (!product || product.shopId !== shop.id) {
        return res.json([]);
      }

      const images = await storage.getProductImages(req.params.id);
      res.json(images);
    } catch (error) {
      console.error("Error getting product images:", error);
      res.status(500).json({ error: "Failed to get images" });
    }
  });

  // Generate AI FAQs for a product
  app.get("/api/products/:id/faqs", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.json([]);
      }

      // Load and set AI provider settings
      const allSettings = await storage.getSettings(shop.id);
      const aiSettings = allSettings?.aiProvider || defaultSettings.aiProvider;
      setAiSettings(aiSettings);

      // Check for appropriate API key based on provider
      const provider = aiSettings.provider || "default";
      if (provider === "gemini" && !process.env.AI_INTEGRATIONS_GEMINI_API_KEY) {
        return res.json([]);
      } else if (provider === "grok" && !process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY) {
        return res.json([]);
      } else if ((provider === "openai" || provider === "default") && !process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
        return res.json([]);
      }

      const product = await storage.getProduct(req.params.id);
      if (!product || product.shopId !== shop.id) {
        return res.json([]);
      }

      const faqs = await generateProductFAQs(product);
      res.json(faqs);
    } catch (error) {
      console.error("Error generating FAQs:", error);
      res.json([]);
    }
  });

  // AI fix for a specific product - SSE stream
  app.post("/api/products/:id/ai-fix", async (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        res.write(`data: ${JSON.stringify({ type: "error", error: "No shop connected" })}\n\n`);
        res.end();
        return;
      }

      // Load and set AI provider settings
      const allSettings = await storage.getSettings(shop.id);
      const aiSettings = allSettings?.aiProvider || defaultSettings.aiProvider;
      setAiSettings(aiSettings);

      // Check for appropriate API key based on provider
      const provider = aiSettings.provider || "default";
      if (provider === "gemini" && !process.env.AI_INTEGRATIONS_GEMINI_API_KEY) {
        res.write(`data: ${JSON.stringify({ type: "error", error: "Gemini API is not configured. Please set up AI Integrations." })}\n\n`);
        res.end();
        return;
      } else if (provider === "grok" && !process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY) {
        res.write(`data: ${JSON.stringify({ type: "error", error: "OpenRouter API is not configured for Grok. Please set up AI Integrations." })}\n\n`);
        res.end();
        return;
      } else if ((provider === "openai" || provider === "default") && !process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
        res.write(`data: ${JSON.stringify({ type: "error", error: "OpenAI API is not configured. Please set up AI Integrations." })}\n\n`);
        res.end();
        return;
      }

      const product = await storage.getProduct(req.params.id);
      if (!product || product.shopId !== shop.id) {
        res.write(`data: ${JSON.stringify({ type: "error", error: "Product not found" })}\n\n`);
        res.end();
        return;
      }

      // Auto-fix ALL fields (title, description, handle, imageAlt, imageFilename)
      const allFields: Array<"title" | "description" | "handle" | "imageAlt" | "imageFilename"> = [
        "title", "description", "handle", "imageAlt"
      ];
      // Only add imageFilename if product has an image
      if (product.imageUrl) {
        allFields.push("imageFilename");
      }

      res.write(`data: ${JSON.stringify({ type: "start", total: allFields.length })}\n\n`);

      const fixes: SeoFix[] = [];

      for (let i = 0; i < allFields.length; i++) {
        const field = allFields[i];
        try {
          const suggestion = await generateFieldFix(product, field, field === "description");
          
          let currentValue = "";
          if (field === "title") currentValue = product.title || "";
          else if (field === "description") currentValue = product.description || "";
          else if (field === "handle") currentValue = product.handle || "";
          else if (field === "imageAlt") currentValue = product.imageAlt || "";
          else if (field === "imageFilename") {
            const url = product.imageUrl || "";
            const match = url.match(/\/([^\/\?]+)(\?|$)/);
            currentValue = match ? match[1] : "unknown";
          }

          const fix: SeoFix = {
            issueId: `auto-${field}`,
            issueType: `${field}_optimization`,
            productId: product.id,
            productTitle: product.title,
            suggestion,
            field,
          };
          fixes.push(fix);
          res.write(`data: ${JSON.stringify({ type: "fix", fix, current: i + 1, total: allFields.length })}\n\n`);
        } catch (error) {
          console.error(`Error generating fix for ${field}:`, error);
        }
        await new Promise((resolve) => setTimeout(resolve, 200));
      }

      res.write(`data: ${JSON.stringify({ type: "complete", fixes, total: fixes.length })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error generating product AI fix:", error);
      res.write(`data: ${JSON.stringify({ type: "error", error: "Failed to generate fixes" })}\n\n`);
      res.end();
    }
  });

  // Generate AI fix for a single field
  app.post("/api/products/:id/ai-fix-field", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.status(400).json({ error: "No shop connected" });
      }

      // Load and set AI provider settings
      const allSettings = await storage.getSettings(shop.id);
      const aiSettings = allSettings?.aiProvider || defaultSettings.aiProvider;
      setAiSettings(aiSettings);

      // Check for appropriate API key based on provider
      const provider = aiSettings.provider || "default";
      if (provider === "gemini" && !process.env.AI_INTEGRATIONS_GEMINI_API_KEY) {
        return res.status(400).json({ error: "Gemini API is not configured. Please set up AI Integrations." });
      } else if (provider === "grok" && !process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY) {
        return res.status(400).json({ error: "OpenRouter API is not configured for Grok. Please set up AI Integrations." });
      } else if ((provider === "openai" || provider === "default") && !process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
        return res.status(400).json({ error: "OpenAI API is not configured. Please set up AI Integrations." });
      }

      const product = await storage.getProduct(req.params.id);
      if (!product || product.shopId !== shop.id) {
        return res.status(404).json({ error: "Product not found" });
      }

      const { field, optimizeKeywords } = req.body;
      if (!field || !["title", "description", "handle", "imageAlt", "imageFilename"].includes(field)) {
        return res.status(400).json({ error: "Invalid field. Must be title, description, handle, imageAlt, or imageFilename" });
      }

      let titleKeywords: string[] | undefined;
      if (field === "title") {
        const kwAnalysis = analyzeKeywordDensity([product]);
        if (kwAnalysis.length > 0 && kwAnalysis[0].missingFromTitle.length > 0) {
          titleKeywords = kwAnalysis[0].missingFromTitle;
        }
      }

      const suggestion = await generateFieldFix(product, field, optimizeKeywords === true, titleKeywords);

      let currentValue = "";
      if (field === "title") currentValue = product.title || "";
      else if (field === "description") currentValue = product.description || "";
      else if (field === "handle") currentValue = product.handle || "";
      else if (field === "imageAlt") currentValue = product.imageAlt || "";
      else if (field === "imageFilename") {
        // Extract current filename from URL
        const url = product.imageUrl || "";
        const match = url.match(/\/([^\/\?]+)(\?|$)/);
        currentValue = match ? match[1] : "unknown";
      }

      res.json({
        field,
        before: currentValue,
        after: suggestion,
        optimizeKeywords: optimizeKeywords === true,
      });
    } catch (error) {
      console.error("Error generating field fix:", error);
      res.status(500).json({ error: "Failed to generate AI fix" });
    }
  });

  // Apply SEO changes to a product
  app.patch("/api/products/:id/seo", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.status(400).json({ error: "No shop connected" });
      }

      const product = await storage.getProduct(req.params.id);
      if (!product || product.shopId !== shop.id) {
        return res.status(404).json({ error: "Product not found" });
      }

      const { title, description, handle, imageAlt } = req.body;
      const updates: Partial<{ title: string; description: string; handle: string; imageAlt: string }> = {};

      if (title !== undefined) updates.title = title;
      if (description !== undefined) updates.description = description;
      if (handle !== undefined) updates.handle = handle;
      if (imageAlt !== undefined) updates.imageAlt = imageAlt;

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: "No valid updates provided" });
      }

      // Push updates to Shopify first
      if (!shop.accessToken) {
        return res.status(400).json({ error: "Shop access token missing. Please reconnect your store." });
      }

      const shopifyUpdates: { title?: string; body_html?: string; handle?: string; images?: Array<{ id: number; alt: string }> } = {};
      if (updates.title) shopifyUpdates.title = updates.title;
      if (updates.description) shopifyUpdates.body_html = updates.description;
      if (updates.handle) shopifyUpdates.handle = updates.handle;
      if (updates.imageAlt && product.imageId) {
        shopifyUpdates.images = [{ id: parseInt(product.imageId), alt: updates.imageAlt }];
      }

      const shopifyResponse = await updateShopifyProduct(
        shop.shopDomain,
        shop.accessToken,
        product.shopifyProductId,
        shopifyUpdates
      );

      const actualHandle = shopifyResponse?.handle || updates.handle;
      if (actualHandle && actualHandle !== product.handle && product.handle) {
        await autoCreateRedirect(shop.shopDomain, shop.accessToken, shop.id, product.id, product.handle, actualHandle);
      }
      if (actualHandle && updates.handle) {
        updates.handle = actualHandle;
      }

      // Update local database
      const updatedProduct = await storage.updateProduct(req.params.id, updates);

      // Mark related issues as resolved
      const issues = await storage.getSeoIssuesByProduct(req.params.id);
      for (const issue of issues) {
        if (!issue.isResolved) {
          const fieldMatch = (
            (issue.issueType.includes("title") && updates.title) ||
            (issue.issueType.includes("description") && updates.description) ||
            (issue.issueType.includes("handle") && updates.handle) ||
            (issue.issueType.includes("image_alt") && updates.imageAlt)
          );
          if (fieldMatch) {
            await storage.resolveSeoIssue(issue.id);
          }
        }
      }

      res.json(updatedProduct);
    } catch (error) {
      console.error("Error updating product SEO:", error);
      res.status(500).json({ error: "Failed to update product SEO" });
    }
  });

  app.post("/api/products/:id/ai-fix/apply", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop || !shop.accessToken) {
        return res.status(400).json({ error: "No shop connected or access token missing" });
      }

      const product = await storage.getProduct(req.params.id);
      if (!product || product.shopId !== shop.id) {
        return res.status(404).json({ error: "Product not found" });
      }

      const { fixes } = req.body;
      if (!fixes || typeof fixes !== "object") {
        return res.status(400).json({ error: "No fixes provided" });
      }

      const updates: Partial<{ title: string; description: string; handle: string; imageAlt: string }> = {};
      if (fixes.title) updates.title = fixes.title;
      if (fixes.description) updates.description = fixes.description;
      if (fixes.handle) updates.handle = fixes.handle;
      if (fixes.imageAlt) updates.imageAlt = fixes.imageAlt;

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: "No valid updates to apply" });
      }

      const shopifyUpdates: { title?: string; body_html?: string; handle?: string; images?: Array<{ id: number; alt: string }> } = {};
      if (updates.title) shopifyUpdates.title = updates.title;
      if (updates.description) shopifyUpdates.body_html = updates.description;
      if (updates.handle) shopifyUpdates.handle = updates.handle;
      if (updates.imageAlt && product.imageId) {
        shopifyUpdates.images = [{ id: parseInt(product.imageId), alt: updates.imageAlt }];
      }

      await updateShopifyProduct(shop.shopDomain, shop.accessToken, product.shopifyProductId, shopifyUpdates);
      const updatedProduct = await storage.updateProduct(req.params.id, updates);

      const issues = await storage.getSeoIssuesByProduct(req.params.id);
      for (const issue of issues) {
        if (!issue.isResolved) {
          const fieldMatch = (
            (issue.issueType.includes("title") && updates.title) ||
            (issue.issueType.includes("description") && updates.description) ||
            (issue.issueType.includes("handle") && updates.handle) ||
            (issue.issueType.includes("image_alt") && updates.imageAlt)
          );
          if (fieldMatch) {
            await storage.resolveSeoIssue(issue.id);
          }
        }
      }

      res.json({ success: true, product: updatedProduct });
    } catch (error) {
      console.error("Error applying AI fix:", error);
      res.status(500).json({ error: "Failed to apply AI fix" });
    }
  });

  // Replace product image with new filename and alt text
  app.post("/api/products/:id/replace-image", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.status(400).json({ error: "No shop connected" });
      }

      const product = await storage.getProduct(req.params.id);
      if (!product || product.shopId !== shop.id) {
        return res.status(404).json({ error: "Product not found" });
      }

      if (!shop.accessToken) {
        return res.status(400).json({ error: "Shop access token missing. Please reconnect your store." });
      }

      // If product doesn't have imageId, try to fetch it from Shopify
      let imageId = product.imageId;
      let imageUrl = product.imageUrl;
      if (!imageId && product.imageUrl) {
        const { fetchProductImageId } = await import("./shopify");
        const imageData = await fetchProductImageId(
          shop.shopDomain,
          shop.accessToken,
          product.shopifyProductId
        );
        if (imageData) {
          imageId = imageData.imageId;
          imageUrl = imageData.imageUrl;
          // Update product with fetched imageId
          await storage.updateProduct(req.params.id, { 
            imageId: imageData.imageId,
            imageUrl: imageData.imageUrl,
            imageAlt: imageData.imageAlt 
          });
        }
      }

      if (!imageUrl || !imageId) {
        return res.status(400).json({ error: "Product has no image to replace" });
      }

      const { filename, alt } = req.body;
      if (!filename) {
        return res.status(400).json({ error: "Filename is required" });
      }

      // Replace the image in Shopify
      const newImage = await replaceProductImage(
        shop.shopDomain,
        shop.accessToken,
        product.shopifyProductId,
        imageId,
        imageUrl,
        filename,
        alt || product.imageAlt || product.title
      );

      if (!newImage) {
        return res.status(500).json({ error: "Failed to replace image" });
      }

      // Update local database
      const updatedProduct = await storage.updateProduct(req.params.id, {
        imageUrl: newImage.src,
        imageId: newImage.id.toString(),
        imageAlt: newImage.alt,
      });

      res.json(updatedProduct);
    } catch (error) {
      console.error("Error replacing product image:", error);
      res.status(500).json({ error: "Failed to replace product image" });
    }
  });

  // Get sync logs
  app.get("/api/sync-logs", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.json([]);
      }
      const logs = await storage.getSyncLogs(shop.id);
      res.json(logs);
    } catch (error) {
      console.error("Error getting sync logs:", error);
      res.status(500).json({ error: "Failed to get sync logs" });
    }
  });

  // Sync products
  app.post("/api/sync", async (req, res) => {
    try {
      const { type } = req.body;
      const shop = await storage.getActiveShop();

      if (!shop || !shop.accessToken) {
        return res.status(400).json({ error: "No connected shop" });
      }

      let productsAffected = 0;
      let status = "success";
      let message = "";

      try {
        if (type === "import" || type === "full") {
          const shopifyProducts = await fetchShopifyProducts(shop.shopDomain, shop.accessToken);
          
          for (const product of shopifyProducts) {
            // Handle all variants
            for (const variant of product.variants) {
              const savedProduct = await storage.upsertProduct({
                shopId: shop.id,
                shopifyProductId: String(product.id),
                shopifyVariantId: String(variant.id),
                inventoryItemId: String(variant.inventory_item_id),
                title: product.variants.length > 1 
                  ? `${product.title} - ${variant.title}`
                  : product.title,
                description: product.body_html,
                vendor: product.vendor,
                productType: product.product_type,
                handle: product.handle,
                status: product.status,
                imageUrl: product.images[0]?.src || null,
                imageAlt: product.images[0]?.alt || null,
                imageId: product.images[0]?.id?.toString() || null,
                inventoryQuantity: variant.inventory_quantity || 0,
                price: variant.price || null,
                compareAtPrice: variant.compare_at_price,
                sku: variant.sku,
                barcode: variant.barcode,
              });
              
              // Save all product images
              if (product.images && product.images.length > 0) {
                const productImages = product.images.map((img: any, idx: number) => ({
                  productId: savedProduct.id,
                  shopifyImageId: String(img.id),
                  src: img.src,
                  alt: img.alt || null,
                  position: img.position || idx + 1,
                  width: img.width || null,
                  height: img.height || null,
                }));
                await storage.saveProductImages(savedProduct.id, productImages);
              }
              
              productsAffected++;
            }
          }
          message = `Imported ${productsAffected} product variants from Shopify`;
          
          // Auto-run SEO audit after import
          try {
            await runSeoAudit(shop.id);
          } catch (auditError) {
            console.error("SEO audit after import failed:", auditError);
          }
        }

        if (type === "export" || type === "full") {
          // Push inventory updates to Shopify (requires location)
          if (!shop.locationId) {
            if (type === "export") {
              throw new Error("No location configured. Inventory export requires merchant approval for location access.");
            }
            // For "full" sync, just skip export if no location
            console.log("Skipping inventory export: no location configured");
          } else {
            const products = await storage.getProducts(shop.id);
            let exportCount = 0;

            for (const product of products) {
              if (product.inventoryItemId) {
                try {
                  await updateShopifyInventory(
                    shop.shopDomain,
                    shop.accessToken,
                    product.inventoryItemId,
                    shop.locationId,
                    product.inventoryQuantity || 0
                  );
                  exportCount++;
                } catch (e) {
                  console.error(`Failed to update inventory for product ${product.id}:`, e);
                }
              }
            }

            if (type === "export") {
              productsAffected = exportCount;
              message = `Pushed inventory for ${exportCount} products to Shopify`;
            } else {
              message = `Full sync completed: ${productsAffected} imported, ${exportCount} exported`;
            }
          }
        }
      } catch (syncError) {
        status = "failed";
        message = "Sync failed: " + (syncError instanceof Error ? syncError.message : "Unknown error");
      }

      // Create sync log
      await storage.createSyncLog({
        shopId: shop.id,
        syncType: type,
        status,
        productsAffected,
        message,
      });

      // Create automatic backup after successful sync
      if (status === "success" && productsAffected > 0) {
        try {
          const allProducts = await storage.getProducts(shop.id);
          const uniqueProductIds = new Set(allProducts.map(p => p.shopifyProductId));
          
          const syncTypeLabels: Record<string, string> = {
            import: "Import",
            export: "Export",
            full: "Full Sync"
          };
          
          await storage.createBackup({
            shopId: shop.id,
            name: `Auto Backup - ${syncTypeLabels[type] || type}`,
            description: `Automatic backup after ${syncTypeLabels[type] || type}: ${allProducts.length} variants from ${uniqueProductIds.size} products`,
            productCount: uniqueProductIds.size,
            variantCount: allProducts.length,
            dataJson: JSON.stringify(allProducts),
            syncType: type,
          });
        } catch (backupError) {
          console.error("Failed to create automatic backup:", backupError);
          // Don't fail the sync if backup fails
        }
      }

      res.json({ success: status === "success", message, productsAffected });
    } catch (error) {
      console.error("Error syncing:", error);
      res.status(500).json({ error: "Sync failed" });
    }
  });

  // SEO Audit endpoints
  app.get("/api/seo/issues", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.json([]);
      }
      const issues = await storage.getSeoIssues(shop.id);
      res.json(issues);
    } catch (error) {
      console.error("Error getting SEO issues:", error);
      res.status(500).json({ error: "Failed to get SEO issues" });
    }
  });

  app.get("/api/seo/audit", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.json(null);
      }
      const audit = await storage.getLatestSeoAudit(shop.id);
      res.json(audit || null);
    } catch (error) {
      console.error("Error getting SEO audit:", error);
      res.status(500).json({ error: "Failed to get SEO audit" });
    }
  });

  app.post("/api/seo/audit", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.status(400).json({ error: "No shop connected" });
      }
      const result = await runSeoAudit(shop.id);
      res.json(result);
    } catch (error) {
      console.error("Error running SEO audit:", error);
      res.status(500).json({ error: "Failed to run SEO audit" });
    }
  });

  app.post("/api/seo/issues/:id/resolve", async (req, res) => {
    try {
      await storage.resolveSeoIssue(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error resolving SEO issue:", error);
      res.status(500).json({ error: "Failed to resolve issue" });
    }
  });

  // ========== Job System Endpoints ==========

  app.get("/api/jobs/active", async (req, res) => {
    try {
      const jobType = req.query.type as string;
      if (!jobType) return res.status(400).json({ error: "type parameter required" });
      await markStaleJobsAsError(jobType);
      const job = await getActiveJob(jobType);
      res.json(job);
    } catch (error) {
      console.error("Error getting active job:", error);
      res.status(500).json({ error: "Failed to get active job" });
    }
  });

  app.get("/api/jobs/:id", async (req, res) => {
    try {
      const job = await getJob(req.params.id);
      if (!job) return res.status(404).json({ error: "Job not found" });
      res.json(job);
    } catch (error) {
      console.error("Error getting job:", error);
      res.status(500).json({ error: "Failed to get job" });
    }
  });

  app.get("/api/jobs/:id/stream", async (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    let lastLogIndex = 0;
    let lastProgressJson = "";
    const jobId = req.params.id;

    const interval = setInterval(async () => {
      try {
        const job = await getJobRaw(jobId);
        if (!job) {
          res.write(`data: ${JSON.stringify({ type: "error", error: "Job not found" })}\n\n`);
          clearInterval(interval);
          res.end();
          return;
        }

        const logs = JSON.parse(job.logs);
        const progress = JSON.parse(job.progress);
        const newLogs = logs.slice(lastLogIndex);
        const progressJson = job.progress;
        const hasProgressChange = progressJson !== lastProgressJson;
        const hasNewLogs = newLogs.length > 0;

        if (hasProgressChange || hasNewLogs) {
          const payload: any = {
            type: "update",
            status: job.status,
            progress,
            logs: newLogs,
            lastLogIndex: logs.length,
          };

          if (job.result) {
            payload.result = JSON.parse(job.result);
          }
          if (job.error) {
            payload.error = job.error;
          }

          res.write(`data: ${JSON.stringify(payload)}\n\n`);
          lastLogIndex = logs.length;
          lastProgressJson = progressJson;
        }

        if (job.status === "complete" || job.status === "error" || job.status === "stopped") {
          res.write(`data: ${JSON.stringify({ type: "done", status: job.status })}\n\n`);
          clearInterval(interval);
          res.end();
        }
      } catch (err) {
        console.error("SSE stream error:", err);
      }
    }, 500);

    req.on("close", () => {
      clearInterval(interval);
    });
  });

  app.post("/api/jobs/:id/stop", async (req, res) => {
    try {
      const success = await stopJob(req.params.id);
      res.json({ success, message: success ? "Stop signal sent" : "Job is not currently running" });
    } catch (error) {
      console.error("Error stopping job:", error);
      res.status(500).json({ error: "Failed to stop job" });
    }
  });

  // AI Bulk Fix - Generate AND APPLY SEO fixes for all products with issues
  app.post("/api/seo/bulk-fix", async (req, res) => {
    await markStaleJobsAsError("bulk_fix");
    const existing = await getActiveJob("bulk_fix");
    if (existing) {
      return res.status(409).json({ error: "Bulk fix is already running", jobId: existing.id });
    }

    const selectedProductIds: string[] | undefined = req.body?.productIds;

    const jobId = await createJob("bulk_fix");
    await addJobLog(jobId, "Starting AI Bulk Fix...", "info");

    res.json({ success: true, jobId });

    (async () => {
      try {
        const shop = await storage.getActiveShop();
        if (!shop || !shop.accessToken) {
          await addJobLog(jobId, "Error: No shop connected", "error");
          await completeJob(jobId, undefined, "No shop connected or access token missing");
          return;
        }

        const settings = await storage.getSettings(shop.id);
        const aiSettings = settings?.aiProvider || defaultSettings.aiProvider;
        setAiSettings(aiSettings);
        
        const provider = aiSettings.provider || "default";
        if (provider === "gemini" && !process.env.AI_INTEGRATIONS_GEMINI_API_KEY) {
          await addJobLog(jobId, "Error: Gemini API is not configured", "error");
          await completeJob(jobId, undefined, "Gemini API is not configured");
          return;
        } else if (provider === "grok" && !process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY) {
          await addJobLog(jobId, "Error: OpenRouter API is not configured for Grok", "error");
          await completeJob(jobId, undefined, "OpenRouter API is not configured for Grok");
          return;
        } else if ((provider === "openai" || provider === "default") && !process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
          await addJobLog(jobId, "Error: OpenAI API is not configured", "error");
          await completeJob(jobId, undefined, "OpenAI API is not configured");
          return;
        }

        const issues = await storage.getSeoIssues(shop.id);
        const unresolvedIssues = issues.filter((i: any) => !i.isResolved);

        let productIdsWithIssues: string[];
        if (selectedProductIds && selectedProductIds.length > 0) {
          productIdsWithIssues = selectedProductIds;
          await addJobLog(jobId, `Using ${selectedProductIds.length} products selected from tab`, "info");
        } else {
          const fixableIssues = unresolvedIssues.filter((i: any) => i.issueType !== "description_very_long");
          const fixableProductIds = new Set(fixableIssues.filter((i: any) => i.productId).map((i: any) => i.productId!));
          productIdsWithIssues = Array.from(fixableProductIds);
        }
        
        if (productIdsWithIssues.length === 0) {
          await addJobLog(jobId, "No products need fixing. Run an audit first.", "info");
          await completeJob(jobId);
          return;
        }

        const products = await storage.getProducts(shop.id);
        const productMap = new Map(products.map((p) => [p.id, p]));

        const BATCH_SIZE = 50;
        const totalProducts = productIdsWithIssues.length;
        const totalBatches = Math.ceil(totalProducts / BATCH_SIZE);
        const aiProviderName = getAiProviderName();

        const appliedFixes: Array<{ product: string; fixes: any }> = [];
        await updateJobProgress(jobId, { current: 0, total: totalProducts, batch: 0, totalBatches, aiProvider: aiProviderName });
        await addJobLog(jobId, `Starting AI Bulk Fix using ${aiProviderName} for ${totalProducts} products (${totalBatches} batches)`, "info");

        // Phase 1: Fix keyword stuffing in descriptions first
        const initialKeywordAnalysis = analyzeKeywordDensity(products);
        const stuffedProducts = initialKeywordAnalysis.filter(k => 
          k.keywordStuffing.length > 0 && productIdsWithIssues.includes(k.productId)
        );
        
        const destuffedProductIds = new Set<string>();
        
        if (stuffedProducts.length > 0) {
          await addJobLog(jobId, `Phase 1: Fixing keyword stuffing in ${stuffedProducts.length} product descriptions...`, "info");
          
          for (const kwData of stuffedProducts) {
            const product = productMap.get(kwData.productId);
            if (!product) continue;
            
            await addJobLog(jobId, `Destuffing "${product.title}" (reducing: ${kwData.keywordStuffing.join(", ")})...`, "info");
            
            try {
              const newDesc = await generateDestuffedDescription(product, kwData.keywordStuffing);
              if (newDesc && newDesc.length > 50) {
                await updateShopifyProduct(shop.shopDomain, shop.accessToken, product.shopifyProductId, {
                  body_html: newDesc,
                });
                await storage.updateProduct(kwData.productId, { description: newDesc });
                product.description = newDesc;
                destuffedProductIds.add(kwData.productId);
                await addJobLog(jobId, `✓ Fixed keyword stuffing for "${product.title}"`, "success");
              }
            } catch (err: any) {
              await addJobLog(jobId, `✗ Failed to destuff "${product.title}": ${err.message}`, "error");
            }
          }
          
          await addJobLog(jobId, `Phase 1 complete. Re-analyzing keywords...`, "info");
        }
        
        // Phase 2: Re-analyze keywords after destuffing and generate all fixes
        const updatedProducts = productIdsWithIssues.map(id => productMap.get(id)).filter(Boolean) as typeof products;
        const keywordAnalysis = analyzeKeywordDensity(updatedProducts);
        const keywordMap = new Map(keywordAnalysis.map(k => [k.productId, k]));
        
        await addJobLog(jobId, `Phase 2: Generating AI fixes for ${totalProducts} products...`, "info");

        let appliedCount = 0;
        let errorCount = 0;

        for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
          const batchStart = batchIndex * BATCH_SIZE;
          const batchEnd = Math.min(batchStart + BATCH_SIZE, totalProducts);
          const batchProducts = productIdsWithIssues.slice(batchStart, batchEnd);

          await updateJobProgress(jobId, { current: batchStart, total: totalProducts, batch: batchIndex + 1, totalBatches, aiProvider: aiProviderName, appliedFixes });
          await addJobLog(jobId, `━━━ Batch ${batchIndex + 1}/${totalBatches} (products ${batchStart + 1}-${batchEnd}) ━━━`, "batch");

          for (let i = 0; i < batchProducts.length; i++) {
            const globalIndex = batchStart + i;
            const productId = batchProducts[i];
            const product = productMap.get(productId);
            if (!product) continue;

            await updateJobProgress(jobId, { current: globalIndex + 1, total: totalProducts, batch: batchIndex + 1, totalBatches, aiProvider: aiProviderName, appliedFixes });

            try {
              const kwData = keywordMap.get(productId);
              const missingKeywords = kwData?.missingFromTitle || [];
              const stuffingFixed = kwData?.keywordStuffing.length === 0;
              
              if (missingKeywords.length > 0) {
                await addJobLog(jobId, `Generating AI fixes for "${product.title}" (adding keywords: ${missingKeywords.join(", ")})...`, "info");
              } else {
                await addJobLog(jobId, `Generating AI fixes for "${product.title}"...`, "info");
              }

              let titlePromise: Promise<string>;
              if (missingKeywords.length > 0 && (product.title || "").length >= 30 && (product.title || "").length <= 60) {
                let directTitle = product.title || "";
                const directMissing = [...missingKeywords];
                for (const kw of directMissing) {
                  const cap = kw.charAt(0).toUpperCase() + kw.slice(1);
                  if (directTitle.length + 1 + cap.length <= 60) {
                    directTitle = `${directTitle} ${cap}`;
                  }
                }
                const titleWords = directTitle.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(w => w.length > 0);
                const stillMissing = missingKeywords.filter(kw => !titleWords.includes(kw.toLowerCase()));
                if (stillMissing.length === 0) {
                  titlePromise = Promise.resolve(directTitle);
                } else {
                  titlePromise = generateFieldFix(product, "title", false, missingKeywords);
                }
              } else {
                titlePromise = generateFieldFix(product, "title", false, missingKeywords);
              }

              const [title, handle, imageAlt, imageFilename] = await Promise.all([
                titlePromise,
                generateFieldFix(product, "handle"),
                generateFieldFix(product, "imageAlt"),
                generateFieldFix(product, "imageFilename"),
              ]);
              
              const description = product.description || "";

              let imageApplied = false;
              if (product.imageUrl) {
                await addJobLog(jobId, `Updating image for "${product.title}"...`, "info");

                let imageId = product.imageId;
                if (!imageId) {
                  const imageData = await fetchProductImageId(shop.shopDomain, shop.accessToken, product.shopifyProductId);
                  if (imageData) {
                    imageId = imageData.imageId;
                    await storage.updateProduct(productId, { imageId: imageData.imageId });
                  }
                }
                if (imageId) {
                  const newImage = await replaceProductImage(
                    shop.shopDomain,
                    shop.accessToken,
                    product.shopifyProductId,
                    imageId,
                    product.imageUrl,
                    imageFilename,
                    imageAlt
                  );
                  if (newImage) {
                    await storage.updateProduct(productId, {
                      imageUrl: newImage.src,
                      imageAlt: newImage.alt || imageAlt,
                      imageId: newImage.id.toString(),
                    });
                    imageApplied = true;
                  }
                }
              }

              await addJobLog(jobId, `Saving SEO changes to Shopify for "${product.title}"...`, "info");

              const seoUpdates: Record<string, any> = { 
                title, 
                body_html: description, 
                handle 
              };

              const shopifyResponse = await updateShopifyProduct(
                shop.shopDomain,
                shop.accessToken,
                product.shopifyProductId,
                seoUpdates
              );

              const finalHandle = shopifyResponse?.handle || handle;
              if (finalHandle !== product.handle && product.handle) {
                await autoCreateRedirect(shop.shopDomain, shop.accessToken, shop.id, productId, product.handle, finalHandle);
              }

              const localUpdate: Record<string, any> = {
                title: shopifyResponse?.title || title,
                description: shopifyResponse?.body_html || description,
                handle: finalHandle,
              };
              if (!imageApplied && imageAlt) {
                localUpdate.imageAlt = imageAlt;
              }

              await storage.updateProduct(productId, localUpdate);

              const productIssues = unresolvedIssues.filter(i => i.productId === productId);
              for (const issue of productIssues) {
                await storage.resolveSeoIssue(issue.id);
              }

              appliedCount++;
              appliedFixes.push({
                product: product.title,
                fixes: { title, handle, imageAlt, imageFilename: imageApplied ? imageFilename : null },
              });
              await addJobLog(jobId, `✓ Fixed "${product.title}"`, "success");

            } catch (err) {
              console.error(`Error fixing product ${productId}:`, err);
              errorCount++;
              await addJobLog(jobId, `✗ Error fixing "${product.title}"`, "error");
            }

            const currentStatus = await getJobStatus(jobId);
            if (currentStatus === "stopped") {
              await addJobLog(jobId, "Bulk fix stopped by user.", "info");
              break;
            }
          }

          const batchStatus = await getJobStatus(jobId);
          if (batchStatus === "stopped") break;

          await addJobLog(jobId, `Batch ${batchIndex + 1}/${totalBatches} complete (${appliedCount}/${totalProducts} products fixed)`, "batch");
        }

        const finalStatus = await getJobStatus(jobId);
        if (finalStatus === "stopped") {
          await addJobLog(jobId, `Stopped. Fixed ${appliedCount} of ${totalProducts} products before stopping${errorCount > 0 ? ` (${errorCount} errors)` : ''}`, "info");
          await updateJobProgress(jobId, { current: appliedCount, total: totalProducts, batch: 0, totalBatches, aiProvider: aiProviderName, appliedFixes });
        } else {
          await addJobLog(jobId, `Completed! Fixed ${appliedCount} of ${totalProducts} products${errorCount > 0 ? ` (${errorCount} errors)` : ''}`, "success");
          await completeJob(jobId, { appliedFixes });
        }

      } catch (error) {
        console.error("Error in bulk fix:", error);
        await addJobLog(jobId, "Error: Failed to complete bulk fix", "error");
        await completeJob(jobId, undefined, "Failed to complete bulk fix");
      }
    })();
  });

  // ========== Full SEO Cleanup Endpoints ==========

  app.post("/api/seo/cleanup/start", async (req, res) => {
    await markStaleJobsAsError("cleanup");
    const existing = await getActiveJob("cleanup");
    if (existing) {
      return res.status(409).json({ error: "Cleanup is already running", jobId: existing.id });
    }

    const jobId = await createJob("cleanup");
    await updateJobStatus(jobId, "analyzing");
    await addJobLog(jobId, "Starting comprehensive SEO cleanup...", "info");

    res.json({ success: true, jobId });

    (async () => {
      try {
        const shop = await storage.getActiveShop();
        if (!shop || !shop.accessToken) {
          await addJobLog(jobId, "Error: No shop connected or access token missing", "error");
          await completeJob(jobId, undefined, "No shop connected or access token missing");
          return;
        }

        if (!process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
          await addJobLog(jobId, "Error: OpenAI API key is not configured", "error");
          await completeJob(jobId, undefined, "OpenAI API key is not configured");
          return;
        }

        const settings = await storage.getSettings(shop.id);
        const aiSettings = settings?.aiProvider || defaultSettings.aiProvider;
        setAiSettings(aiSettings);

        const products = await storage.getProducts(shop.id);
        const cleanupKeywordAnalysis = analyzeKeywordDensity(products);
        const cleanupKeywordMap = new Map(cleanupKeywordAnalysis.map(k => [k.productId, k]));
        
        await updateJobProgress(jobId, { phase: "Analyzing products...", current: 0, total: products.length, batch: 0, totalBatches: 0, analyzed: 0, fixesGenerated: 0, fixesApplied: 0, errors: 0 });
        await addJobLog(jobId, `Found ${products.length} products to analyze`, "info");

        await updateJobProgress(jobId, { phase: "Building product relationship map...", current: 0, total: products.length, batch: 0, totalBatches: 0, analyzed: 0, fixesGenerated: 0, fixesApplied: 0, errors: 0 });
        await addJobLog(jobId, "Building product relationship map for internal linking...", "info");
        const interlinkMap = buildInterlinkMap(products);

        await updateJobProgress(jobId, { phase: "Analyzing products for SEO issues...", current: 0, total: products.length, batch: 0, totalBatches: 0, analyzed: 0, fixesGenerated: 0, fixesApplied: 0, errors: 0 });
        await addJobLog(jobId, "Analyzing all products for SEO issues...", "info");

        const productPlans: Array<{
          product: typeof products[0];
          issues: ReturnType<typeof analyzeProductIssues>;
          issueList: string[];
        }> = [];

        for (let i = 0; i < products.length; i++) {
          const currentStatus = await getJobStatus(jobId);
          if (currentStatus === "stopped") break;
          const product = products[i];
          const issues = analyzeProductIssues(product, products, interlinkMap);
          const issueList = getIssuesList(issues);
          await updateJobProgress(jobId, { phase: "Analyzing products for SEO issues...", current: i + 1, total: products.length, batch: 0, totalBatches: 0, analyzed: i + 1, fixesGenerated: 0, fixesApplied: 0, errors: 0 });

          if (issueList.length > 0) {
            productPlans.push({ product, issues, issueList });
          }
        }

        const statusAfterAnalysis = await getJobStatus(jobId);
        if (statusAfterAnalysis === "stopped") {
          await addJobLog(jobId, "Cleanup stopped during analysis phase.", "info");
          return;
        }

        const needsFix = productPlans.length;
        const skipped = products.length - needsFix;
        await addJobLog(jobId, `Analysis complete: ${needsFix} products need fixes, ${skipped} already optimized`, "info");

        await updateJobStatus(jobId, "generating");

        const BATCH_SIZE = 10;
        const totalBatches = Math.ceil(needsFix / BATCH_SIZE);

        let fixesGenerated = 0;
        let fixesApplied = 0;
        let errorCount = 0;
        await updateJobProgress(jobId, { phase: "Generating AI fixes and applying to Shopify...", current: 0, total: needsFix, batch: 0, totalBatches, analyzed: products.length, fixesGenerated: 0, fixesApplied: 0, errors: 0 });

        const report: CleanupReport = {
          totalProducts: products.length,
          productsAnalyzed: products.length,
          productsFixed: 0,
          productsSkipped: skipped,
          errors: 0,
          changes: {
            titlesShortened: 0,
            keywordsAdded: 0,
            stuffingRemoved: 0,
            handlesFixed: 0,
            descriptionsRewritten: 0,
            metaDescriptionsAdded: 0,
            productTypesSet: 0,
            altTextAdded: 0,
            imageFilenamesFixed: 0,
            contentRefreshed: 0,
            internalLinksAdded: 0,
          },
          manualAttentionNeeded: [],
          sampleChanges: [],
        };

        for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
          const batchCheckStatus = await getJobStatus(jobId);
          if (batchCheckStatus === "stopped") break;

          const batchStart = batchIndex * BATCH_SIZE;
          const batchEnd = Math.min(batchStart + BATCH_SIZE, needsFix);
          const batch = productPlans.slice(batchStart, batchEnd);

          await updateJobProgress(jobId, { phase: "Generating AI fixes and applying to Shopify...", current: batchStart, total: needsFix, batch: batchIndex + 1, totalBatches, analyzed: products.length, fixesGenerated, fixesApplied, errors: errorCount });
          await addJobLog(jobId, `━━━ Batch ${batchIndex + 1}/${totalBatches} (products ${batchStart + 1}-${batchEnd}) ━━━`, "batch");

          for (let i = 0; i < batch.length; i++) {
            const itemCheckStatus = await getJobStatus(jobId);
            if (itemCheckStatus === "stopped") break;
            const { product, issues, issueList } = batch[i];

            try {
              await addJobLog(jobId, `Processing "${product.title}" (${issueList.length} issues)...`, "info");

              const shopifyUpdates: Record<string, any> = {};
              const dbUpdates: Record<string, any> = {};

              if (issues.needsTitleShortening || issues.needsKeywordsInTitle || issues.hasKeywordStuffing) {
                const cleanupKwData = cleanupKeywordMap.get(product.id);
                const cleanupMissingKw = cleanupKwData?.missingFromTitle || [];
                const newTitle = await generateFieldFix(product, "title", false, cleanupMissingKw);
                shopifyUpdates.title = newTitle;
                dbUpdates.title = newTitle;

                if (report.sampleChanges.length < 20) {
                  report.sampleChanges.push({
                    productId: product.id, title: product.title,
                    field: "Title", before: product.title, after: newTitle,
                  });
                }

                if (issues.needsTitleShortening) report.changes.titlesShortened++;
                if (issues.needsKeywordsInTitle) report.changes.keywordsAdded++;
                if (issues.hasKeywordStuffing) report.changes.stuffingRemoved++;
                fixesGenerated++;
              }

              if (issues.needsHandleFix) {
                const newHandle = await generateFieldFix(product, "handle");
                shopifyUpdates.handle = newHandle;
                dbUpdates.handle = newHandle;

                if (report.sampleChanges.length < 20) {
                  report.sampleChanges.push({
                    productId: product.id, title: product.title,
                    field: "URL Handle", before: product.handle || "(none)", after: newHandle,
                  });
                }
                report.changes.handlesFixed++;
                fixesGenerated++;
              }

              if (issues.needsProductType) {
                const newType = await generateProductTypeFix(product);
                shopifyUpdates.product_type = newType;
                dbUpdates.productType = newType;

                if (report.sampleChanges.length < 20) {
                  report.sampleChanges.push({
                    productId: product.id, title: product.title,
                    field: "Product Type", before: "(none)", after: newType,
                  });
                }
                report.changes.productTypesSet++;
                fixesGenerated++;
              }

              if (issues.needsDescriptionRewrite || issues.needsContentRefresh) {
                const newDesc = await generateFieldFix(product, "description", true);
                shopifyUpdates.body_html = newDesc;
                dbUpdates.description = newDesc;

                if (issues.needsDescriptionRewrite) report.changes.descriptionsRewritten++;
                if (issues.needsContentRefresh) report.changes.contentRefreshed++;
                fixesGenerated++;
              }

              if (issues.needsInternalLinks && issues.relatedProducts.length > 0) {
                const descToLink = shopifyUpdates.body_html || product.description || "";
                const withLinks = await generateInternalLinks(
                  { ...product, description: descToLink },
                  issues.relatedProducts
                );
                shopifyUpdates.body_html = withLinks;
                dbUpdates.description = withLinks;
                report.changes.internalLinksAdded++;
                fixesGenerated++;
              }

              if (issues.needsMetaDescription) {
                const metaDesc = await generateMetaDescription(product);
                shopifyUpdates.metafields_global_description_tag = metaDesc;
                report.changes.metaDescriptionsAdded++;
                fixesGenerated++;
              }

              if (issues.needsAltText) {
                const newAlt = await generateFieldFix(product, "imageAlt");
                dbUpdates.imageAlt = newAlt;

                let imageId = product.imageId;
                if (!imageId && product.imageUrl) {
                  const imageData = await fetchProductImageId(shop.shopDomain, shop.accessToken, product.shopifyProductId);
                  if (imageData) {
                    imageId = imageData.imageId;
                    await storage.updateProduct(product.id, { imageId: imageData.imageId });
                  }
                }

                if (imageId && product.imageUrl) {
                  const newFilename = issues.needsImageFilename
                    ? await generateFieldFix(product, "imageFilename")
                    : null;
                  
                  const newImage = await replaceProductImage(
                    shop.shopDomain, shop.accessToken, product.shopifyProductId,
                    imageId, product.imageUrl,
                    newFilename || product.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                    newAlt
                  );
                  if (newImage) {
                    dbUpdates.imageUrl = newImage.src;
                    dbUpdates.imageAlt = newImage.alt || newAlt;
                    dbUpdates.imageId = newImage.id.toString();
                    if (issues.needsImageFilename) report.changes.imageFilenamesFixed++;
                  }
                }

                report.changes.altTextAdded++;
                fixesGenerated++;
              } else if (issues.needsImageFilename && product.imageUrl) {
                const newFilename = await generateFieldFix(product, "imageFilename");
                let imageId = product.imageId;
                if (!imageId) {
                  const imageData = await fetchProductImageId(shop.shopDomain, shop.accessToken, product.shopifyProductId);
                  if (imageData) {
                    imageId = imageData.imageId;
                    await storage.updateProduct(product.id, { imageId: imageData.imageId });
                  }
                }
                if (imageId) {
                  const newImage = await replaceProductImage(
                    shop.shopDomain, shop.accessToken, product.shopifyProductId,
                    imageId, product.imageUrl,
                    newFilename,
                    product.imageAlt || product.title
                  );
                  if (newImage) {
                    dbUpdates.imageUrl = newImage.src;
                    dbUpdates.imageId = newImage.id.toString();
                  }
                }
                report.changes.imageFilenamesFixed++;
                fixesGenerated++;
              }

              if (!product.imageUrl) {
                report.manualAttentionNeeded.push({
                  productId: product.id,
                  title: product.title,
                  reason: "No product image - needs a real product photo uploaded manually",
                });
              }

              if (Object.keys(shopifyUpdates).length > 0) {
                await updateJobProgress(jobId, { phase: `Pushing to Shopify: "${product.title}"`, current: batchStart + i + 1, total: needsFix, batch: batchIndex + 1, totalBatches, analyzed: products.length, fixesGenerated, fixesApplied, errors: errorCount });
                const shopifyResult = await updateShopifyProduct(
                  shop.shopDomain, shop.accessToken,
                  product.shopifyProductId, shopifyUpdates
                );
                if (shopifyResult) {
                  if (shopifyResult.title && dbUpdates.title) dbUpdates.title = shopifyResult.title;
                  if (shopifyResult.body_html && dbUpdates.description) dbUpdates.description = shopifyResult.body_html;
                  if (shopifyResult.handle && dbUpdates.handle) dbUpdates.handle = shopifyResult.handle;
                  if (shopifyResult.product_type && dbUpdates.productType) dbUpdates.productType = shopifyResult.product_type;
                }
              }

              if (Object.keys(dbUpdates).length > 0) {
                await storage.updateProduct(product.id, dbUpdates);
              }

              report.productsFixed++;
              fixesApplied++;
              await updateJobProgress(jobId, { phase: "Generating AI fixes and applying to Shopify...", current: batchStart + i + 1, total: needsFix, batch: batchIndex + 1, totalBatches, analyzed: products.length, fixesGenerated, fixesApplied, errors: errorCount });
              await addJobLog(jobId, `✓ Fixed "${product.title}" (${issueList.length} issues resolved)`, "success");

            } catch (err: any) {
              console.error(`Error fixing product ${product.id}:`, err);
              report.errors++;
              errorCount++;
              await addJobLog(jobId, `✗ Error fixing "${product.title}": ${err.message || "Unknown error"}`, "error");
              report.manualAttentionNeeded.push({
                productId: product.id,
                title: product.title,
                reason: `Error during fix: ${err.message || "Unknown error"}`,
              });
            }

            await new Promise(resolve => setTimeout(resolve, 500));
          }
        }

        const finalStatus = await getJobStatus(jobId);
        if (finalStatus === "stopped") {
          await addJobLog(jobId, `Stopped. Fixed ${report.productsFixed} of ${needsFix} products.`, "info");
          await updateJobProgress(jobId, { phase: "Stopped", current: fixesApplied, total: needsFix, batch: 0, totalBatches, analyzed: products.length, fixesGenerated, fixesApplied, errors: errorCount, report });
        } else {
          await addJobLog(jobId, `━━━ Cleanup Complete ━━━`, "batch");
          await addJobLog(jobId, `Products analyzed: ${report.productsAnalyzed}`, "info");
          await addJobLog(jobId, `Products fixed: ${report.productsFixed}`, "success");
          await addJobLog(jobId, `Products skipped (already optimized): ${report.productsSkipped}`, "info");
          if (report.errors > 0) await addJobLog(jobId, `Errors: ${report.errors}`, "error");
          await addJobLog(jobId, `Titles shortened: ${report.changes.titlesShortened}`, "info");
          await addJobLog(jobId, `Keywords added to titles: ${report.changes.keywordsAdded}`, "info");
          await addJobLog(jobId, `Keyword stuffing fixed: ${report.changes.stuffingRemoved}`, "info");
          await addJobLog(jobId, `URL handles optimized: ${report.changes.handlesFixed}`, "info");
          await addJobLog(jobId, `Descriptions rewritten: ${report.changes.descriptionsRewritten}`, "info");
          await addJobLog(jobId, `Meta descriptions added: ${report.changes.metaDescriptionsAdded}`, "info");
          await addJobLog(jobId, `Product types set: ${report.changes.productTypesSet}`, "info");
          await addJobLog(jobId, `Alt text added: ${report.changes.altTextAdded}`, "info");
          await addJobLog(jobId, `Image filenames fixed: ${report.changes.imageFilenamesFixed}`, "info");
          await addJobLog(jobId, `Content refreshed: ${report.changes.contentRefreshed}`, "info");
          await addJobLog(jobId, `Internal links added: ${report.changes.internalLinksAdded}`, "info");
          if (report.manualAttentionNeeded.length > 0) {
            await addJobLog(jobId, `${report.manualAttentionNeeded.length} products need manual attention`, "warning");
          }
          await completeJob(jobId, { report });
        }

      } catch (error: any) {
        console.error("Error in SEO cleanup:", error);
        await addJobLog(jobId, `Fatal error: ${error.message || "Unknown error"}`, "error");
        await completeJob(jobId, undefined, error.message || "Unknown error");
      }
    })();
  });

  // Product Categorization API endpoints
  
  // Get existing Shopify collections
  app.get("/api/collections", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop || !shop.accessToken) {
        return res.status(401).json({ error: "No shop connected" });
      }
      const collections = await fetchShopifyCollections(shop.shopDomain, shop.accessToken);
      res.json(collections);
    } catch (error) {
      console.error("Error fetching collections:", error);
      res.status(500).json({ error: "Failed to fetch collections" });
    }
  });

  // AI categorize products (preview only - doesn't create in Shopify)
  app.post("/api/categories/suggest", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop || !shop.accessToken) {
        return res.status(401).json({ error: "No shop connected" });
      }

      // Load AI settings
      const settings = await storage.getSettings(shop.id);
      const aiSettings = settings?.aiProvider || defaultSettings.aiProvider;
      setAiSettings(aiSettings);

      // Check AI provider
      const provider = aiSettings.provider || "default";
      if (provider === "gemini" && !process.env.AI_INTEGRATIONS_GEMINI_API_KEY) {
        return res.status(400).json({ error: "Gemini API is not configured" });
      } else if (provider === "grok" && !process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY) {
        return res.status(400).json({ error: "OpenRouter API is not configured for Grok" });
      } else if ((provider === "openai" || provider === "default") && !process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
        return res.status(400).json({ error: "OpenAI API is not configured" });
      }

      const products = await storage.getProducts(shop.id);
      if (products.length === 0) {
        return res.json({ categories: [], message: "No products to categorize" });
      }

      const categories = await categorizeProducts(products);
      res.json({ 
        categories, 
        aiProvider: getAiProviderName(),
        productCount: products.length 
      });
    } catch (error) {
      console.error("Error categorizing products:", error);
      res.status(500).json({ error: "Failed to categorize products" });
    }
  });

  // Create category in Shopify and move products
  app.post("/api/categories/create", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop || !shop.accessToken) {
        return res.status(401).json({ error: "No shop connected" });
      }

      const { name, productIds } = req.body;
      if (!name || !Array.isArray(productIds) || productIds.length === 0) {
        return res.status(400).json({ error: "Category name and product IDs are required" });
      }

      // Get Shopify product IDs from our local product IDs
      const products = await storage.getProducts(shop.id);
      const shopifyProductIds = productIds
        .map(id => products.find(p => p.id === id)?.shopifyProductId)
        .filter(Boolean) as string[];

      if (shopifyProductIds.length === 0) {
        return res.status(400).json({ error: "No valid products found for this category" });
      }

      const collection = await createShopifyCollection(
        shop.shopDomain,
        shop.accessToken,
        name,
        shopifyProductIds
      );

      if (!collection) {
        return res.status(500).json({ error: "Failed to create collection in Shopify" });
      }

      // Check if any products were actually added
      if (collection.productsAdded === 0) {
        return res.status(500).json({ 
          error: "Collection created but failed to add any products",
          collection: { id: collection.id, title: collection.title }
        });
      }

      res.json({
        success: true,
        collection: {
          id: collection.id,
          title: collection.title,
          handle: collection.handle,
        },
        productsAdded: collection.productsAdded,
        productsFailed: collection.productsFailed,
      });
    } catch (error) {
      console.error("Error creating category:", error);
      res.status(500).json({ error: "Failed to create category" });
    }
  });

  // Get collections with full details for SEO descriptions
  app.get("/api/collections/details", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop || !shop.accessToken) {
        return res.status(401).json({ error: "No shop connected" });
      }
      const collections = await fetchShopifyCollectionsWithDetails(shop.shopDomain, shop.accessToken);
      res.json(collections);
    } catch (error) {
      console.error("Error fetching collection details:", error);
      res.status(500).json({ error: "Failed to fetch collection details" });
    }
  });

  // Generate SEO descriptions for collections
  app.post("/api/collections/generate-descriptions", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop || !shop.accessToken) {
        return res.status(401).json({ error: "No shop connected" });
      }

      // Load AI settings
      const settings = await storage.getSettings(shop.id);
      const aiSettings = settings?.aiProvider || defaultSettings.aiProvider;
      setAiSettings(aiSettings);

      // Check AI provider
      const provider = aiSettings.provider || "default";
      if (provider === "gemini" && !process.env.AI_INTEGRATIONS_GEMINI_API_KEY) {
        return res.status(400).json({ error: "Gemini API is not configured" });
      } else if (provider === "grok" && !process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY) {
        return res.status(400).json({ error: "OpenRouter API is not configured for Grok" });
      } else if ((provider === "openai" || provider === "default") && !process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
        return res.status(400).json({ error: "OpenAI API is not configured" });
      }

      const { collectionIds } = req.body;
      const collections = await fetchShopifyCollectionsWithDetails(shop.shopDomain, shop.accessToken);
      
      // Filter to requested collections if specified
      const targetCollections = collectionIds && collectionIds.length > 0
        ? collections.filter(c => collectionIds.includes(c.id))
        : collections;

      if (targetCollections.length === 0) {
        return res.json({ descriptions: [], message: "No collections to process" });
      }

      const descriptions = await generateCollectionDescriptions(targetCollections);
      res.json({ 
        descriptions, 
        aiProvider: getAiProviderName(),
        count: descriptions.length 
      });
    } catch (error) {
      console.error("Error generating collection descriptions:", error);
      res.status(500).json({ error: "Failed to generate descriptions" });
    }
  });

  // Update collection description in Shopify
  app.post("/api/collections/update-description", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop || !shop.accessToken) {
        return res.status(401).json({ error: "No shop connected" });
      }

      const { collectionId, bodyHtml, collectionType } = req.body;
      if (!collectionId || !bodyHtml || !collectionType) {
        return res.status(400).json({ error: "Collection ID, body HTML, and collection type are required" });
      }

      await updateShopifyCollectionDescription(
        shop.shopDomain,
        shop.accessToken,
        collectionId,
        bodyHtml,
        collectionType
      );

      res.json({ success: true, collectionId });
    } catch (error) {
      console.error("Error updating collection description:", error);
      res.status(500).json({ error: "Failed to update collection description" });
    }
  });

  // Bulk update all collection descriptions
  app.post("/api/collections/bulk-update-descriptions", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop || !shop.accessToken) {
        return res.status(401).json({ error: "No shop connected" });
      }

      const { descriptions } = req.body;
      if (!Array.isArray(descriptions) || descriptions.length === 0) {
        return res.status(400).json({ error: "Descriptions array is required" });
      }

      let updated = 0;
      let failed = 0;

      for (const desc of descriptions) {
        try {
          await updateShopifyCollectionDescription(
            shop.shopDomain,
            shop.accessToken,
            desc.id,
            desc.generatedDescription,
            desc.collectionType
          );
          updated++;
          // Small delay to avoid rate limits
          await new Promise(resolve => setTimeout(resolve, 500));
        } catch (err) {
          console.error(`Failed to update collection ${desc.id}:`, err);
          failed++;
        }
      }

      res.json({ updated, failed, total: descriptions.length });
    } catch (error) {
      console.error("Error bulk updating descriptions:", error);
      res.status(500).json({ error: "Failed to bulk update descriptions" });
    }
  });

  // Settings API endpoints
  app.get("/api/settings", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.json(defaultSettings);
      }
      const settings = await storage.getSettings(shop.id);
      res.json(settings);
    } catch (error) {
      console.error("Error getting settings:", error);
      res.status(500).json({ error: "Failed to get settings" });
    }
  });

  app.get("/api/settings/:section", async (req, res) => {
    try {
      const section = req.params.section as SettingsSection;
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.json(defaultSettings[section] || {});
      }
      const settings = await storage.getSettings(shop.id);
      res.json(settings[section] || defaultSettings[section] || {});
    } catch (error) {
      console.error("Error getting settings section:", error);
      res.status(500).json({ error: "Failed to get settings section" });
    }
  });

  app.put("/api/settings/:section", async (req, res) => {
    try {
      const section = req.params.section as SettingsSection;
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.status(400).json({ error: "No shop connected" });
      }
      const updated = await storage.saveSection(shop.id, section, req.body);
      res.json(updated);
    } catch (error) {
      console.error("Error saving settings section:", error);
      res.status(500).json({ error: "Failed to save settings section" });
    }
  });

  app.post("/api/settings/:section/reset", async (req, res) => {
    try {
      const section = req.params.section as SettingsSection;
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.status(400).json({ error: "No shop connected" });
      }
      const updated = await storage.resetSection(shop.id, section);
      res.json(updated);
    } catch (error) {
      console.error("Error resetting settings section:", error);
      res.status(500).json({ error: "Failed to reset settings section" });
    }
  });

  app.get("/api/settings/export/all", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.json(defaultSettings);
      }
      const settings = await storage.getSettings(shop.id);
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Content-Disposition", "attachment; filename=seo-settings.json");
      res.json(settings);
    } catch (error) {
      console.error("Error exporting settings:", error);
      res.status(500).json({ error: "Failed to export settings" });
    }
  });

  app.post("/api/settings/import/all", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.status(400).json({ error: "No shop connected" });
      }
      const settings = await storage.saveSettings(shop.id, req.body);
      res.json(settings);
    } catch (error) {
      console.error("Error importing settings:", error);
      res.status(500).json({ error: "Failed to import settings" });
    }
  });

  // Product Backup endpoints
  app.get("/api/backups", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.json([]);
      }
      const backups = await storage.getBackups(shop.id);
      // Don't send full dataJson in list view for performance
      const backupList = backups.map(({ dataJson, ...rest }) => rest);
      res.json(backupList);
    } catch (error) {
      console.error("Error getting backups:", error);
      res.status(500).json({ error: "Failed to get backups" });
    }
  });

  app.post("/api/backups", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.status(400).json({ error: "No shop connected" });
      }

      const products = await storage.getProducts(shop.id);
      const uniqueProductIds = new Set(products.map(p => p.shopifyProductId));

      const backup = await storage.createBackup({
        shopId: shop.id,
        name: req.body.name || `Manual Backup`,
        description: req.body.description || `Manual backup of ${products.length} variants from ${uniqueProductIds.size} products`,
        productCount: uniqueProductIds.size,
        variantCount: products.length,
        dataJson: JSON.stringify(products),
        syncType: req.body.syncType || "manual",
      });

      const { dataJson, ...backupWithoutData } = backup;
      res.json(backupWithoutData);
    } catch (error) {
      console.error("Error creating backup:", error);
      res.status(500).json({ error: "Failed to create backup" });
    }
  });

  app.delete("/api/backups/:id", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.status(400).json({ error: "No shop connected" });
      }

      // Verify ownership before deleting
      const backup = await storage.getBackup(req.params.id);
      if (!backup) {
        return res.status(404).json({ error: "Backup not found" });
      }
      if (backup.shopId !== shop.id) {
        return res.status(403).json({ error: "Not authorized to delete this backup" });
      }

      await storage.deleteBackup(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting backup:", error);
      res.status(500).json({ error: "Failed to delete backup" });
    }
  });

  // ==================== SEO TOOLS API ====================

  app.get("/api/seo-tools/scores", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) return res.status(400).json({ error: "No shop connected" });
      const allProducts = await storage.getProducts(shop.id);
      const limit = req.query.limit ? Math.min(Math.max(1, parseInt(req.query.limit as string)), allProducts.length) : null;
      const products = limit ? allProducts.slice(0, limit) : allProducts;
      const scores = calculateProductSeoScores(products);
      const gradeDistribution = { A: 0, B: 0, C: 0, D: 0, F: 0 };
      let totalScore = 0;
      for (const s of scores) {
        gradeDistribution[s.grade]++;
        totalScore += s.overallScore;
      }
      res.json({
        scores: scores.sort((a, b) => b.overallScore - a.overallScore),
        summary: {
          totalProducts: scores.length,
          averageScore: scores.length > 0 ? Math.round(totalScore / scores.length) : 0,
          gradeDistribution,
        },
      });
    } catch (error) {
      console.error("Error calculating SEO scores:", error);
      res.status(500).json({ error: "Failed to calculate SEO scores" });
    }
  });

  app.get("/api/seo-tools/keywords", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) return res.status(400).json({ error: "No shop connected" });
      const allProducts = await storage.getProducts(shop.id);
      const limit = req.query.limit ? Math.min(Math.max(1, parseInt(req.query.limit as string)), allProducts.length) : null;
      const products = limit ? allProducts.slice(0, limit) : allProducts;
      const analysis = analyzeKeywordDensity(products);
      const avgScore = analysis.length > 0 ? Math.round(analysis.reduce((s, a) => s + a.keywordScore, 0) / analysis.length) : 0;
      res.json({
        products: analysis.sort((a, b) => a.keywordScore - b.keywordScore),
        summary: {
          totalProducts: analysis.length,
          avgKeywordScore: avgScore,
          withStuffing: analysis.filter(a => a.keywordStuffing.length > 0).length,
          missingTitleKeywords: analysis.filter(a => a.missingFromTitle.length > 0).length,
          noDescription: analysis.filter(a => a.wordCount === 0).length,
          avgWordCount: analysis.length > 0 ? Math.round(analysis.reduce((s, a) => s + a.wordCount, 0) / analysis.length) : 0,
        },
      });
    } catch (error) {
      console.error("Error analyzing keywords:", error);
      res.status(500).json({ error: "Failed to analyze keywords" });
    }
  });

  app.get("/api/seo-tools/duplicate-content", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) return res.status(400).json({ error: "No shop connected" });
      const allProducts = await storage.getProducts(shop.id);
      const limit = req.query.limit ? Math.min(Math.max(1, parseInt(req.query.limit as string)), allProducts.length) : null;
      const products = limit ? allProducts.slice(0, limit) : allProducts;
      const result = detectDuplicateContent(products);
      res.json(result);
    } catch (error) {
      console.error("Error detecting duplicate content:", error);
      res.status(500).json({ error: "Failed to detect duplicate content" });
    }
  });

  app.get("/api/seo-tools/structured-data", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) return res.status(400).json({ error: "No shop connected" });
      const allProducts = await storage.getProducts(shop.id);
      const limit = req.query.limit ? Math.min(Math.max(1, parseInt(req.query.limit as string)), allProducts.length) : null;
      const products = limit ? allProducts.slice(0, limit) : allProducts;
      const result = generateStructuredData(products, shop.shopDomain);
      res.json(result);
    } catch (error) {
      console.error("Error generating structured data:", error);
      res.status(500).json({ error: "Failed to generate structured data" });
    }
  });

  app.get("/api/seo-tools/image-audit", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) return res.status(400).json({ error: "No shop connected" });
      const allProducts = await storage.getProducts(shop.id);
      const limit = req.query.limit ? Math.min(Math.max(1, parseInt(req.query.limit as string)), allProducts.length) : null;
      const products = limit ? allProducts.slice(0, limit) : allProducts;
      const result = auditImages(products);
      const totalScore = result.reduce((sum, r) => sum + r.score, 0);
      res.json({
        results: result.sort((a, b) => a.score - b.score),
        summary: {
          totalImages: result.filter(r => r.hasImage).length,
          missingImages: result.filter(r => !r.hasImage).length,
          missingAltText: result.filter(r => r.hasImage && r.altTextLength === 0).length,
          averageScore: result.length > 0 ? Math.round(totalScore / result.length) : 0,
        },
      });
    } catch (error) {
      console.error("Error auditing images:", error);
      res.status(500).json({ error: "Failed to audit images" });
    }
  });

  app.get("/api/seo-tools/stale-content", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) return res.status(400).json({ error: "No shop connected" });
      const allProducts = await storage.getProducts(shop.id);
      const limit = req.query.limit ? Math.min(Math.max(1, parseInt(req.query.limit as string)), allProducts.length) : null;
      const products = limit ? allProducts.slice(0, limit) : allProducts;
      const result = detectStaleContent(products);
      res.json(result);
    } catch (error) {
      console.error("Error detecting stale content:", error);
      res.status(500).json({ error: "Failed to detect stale content" });
    }
  });

  app.get("/api/seo-tools/link-audit", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) return res.status(400).json({ error: "No shop connected" });
      const allProducts = await storage.getProducts(shop.id);
      const limit = req.query.limit ? Math.min(Math.max(1, parseInt(req.query.limit as string)), allProducts.length) : null;
      const products = limit ? allProducts.slice(0, limit) : allProducts;
      const { results: linkResults, productsWithoutLinks, productsWithEmptyDescriptions, totalProducts } = auditLinks(products);
      const productsWithLinks = linkResults.filter(r => r.externalLinks.length > 0);
      res.json({
        results: linkResults,
        summary: {
          totalProducts,
          productsWithLinks: productsWithLinks.length,
          productsWithoutLinks,
          productsWithEmptyDescriptions,
          totalExternalLinks: productsWithLinks.reduce((sum, r) => sum + r.externalLinks.length, 0),
          supplierLinks: productsWithLinks.reduce((sum, r) => sum + r.externalLinks.filter(l => l.isSupplierUrl).length, 0),
          missingNofollow: productsWithLinks.reduce((sum, r) => sum + r.externalLinks.filter(l => !l.hasNofollow && !l.hasSponsored).length, 0),
        },
      });
    } catch (error) {
      console.error("Error auditing links:", error);
      res.status(500).json({ error: "Failed to audit links" });
    }
  });

  app.get("/api/seo-tools/export", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) return res.status(400).json({ error: "No shop connected" });
      const allProducts = await storage.getProducts(shop.id);
      const limit = req.query.limit ? Math.min(Math.max(1, parseInt(req.query.limit as string)), allProducts.length) : null;
      const products = limit ? allProducts.slice(0, limit) : allProducts;
      const scores = calculateProductSeoScores(products);
      const csv = generateCsvExport(scores, products);
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=seo-report.csv");
      res.send(csv);
    } catch (error) {
      console.error("Error exporting SEO data:", error);
      res.status(500).json({ error: "Failed to export SEO data" });
    }
  });

  app.get("/api/seo-tools/interlinking", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) return res.status(400).json({ error: "No shop connected" });
      const allProducts = await storage.getProducts(shop.id);
      const limit = req.query.limit ? Math.min(Math.max(1, parseInt(req.query.limit as string)), allProducts.length) : null;
      const products = limit ? allProducts.slice(0, limit) : allProducts;
      const result = analyzeInterlinking(products);
      res.json(result);
    } catch (error) {
      console.error("Error analyzing interlinking:", error);
      res.status(500).json({ error: "Failed to analyze interlinking" });
    }
  });

  // AI SEO Agent - comprehensive analysis across all SEO dimensions
  app.post("/api/seo/ai-agent", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) return res.status(400).json({ error: "No shop connected" });

      const allProducts = await storage.getProducts(shop.id);
      if (allProducts.length === 0) return res.status(400).json({ error: "No products found. Sync products first." });

      const limit = req.body?.limit ? Math.min(Math.max(1, parseInt(req.body.limit)), allProducts.length) : null;
      const products = limit ? allProducts.slice(0, limit) : allProducts;

      const allSettings = await storage.getSettings(shop.id);
      const aiSettings = allSettings?.aiProvider || defaultSettings.aiProvider;
      setAiSettings(aiSettings);

      if (!process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
        return res.status(400).json({ error: "OpenAI API is not configured" });
      }

      const scores = calculateProductSeoScores(products);
      const keywords = analyzeKeywordDensity(products);
      const duplicateContent = detectDuplicateContent(products);
      const images = auditImages(products);
      const staleContent = detectStaleContent(products);
      const linkData = auditLinks(products);
      const interlinking = analyzeInterlinking(products);

      const gradeDistribution = { A: 0, B: 0, C: 0, D: 0, F: 0 };
      let totalScore = 0;
      for (const s of scores) { gradeDistribution[s.grade]++; totalScore += s.overallScore; }
      const avgScore = scores.length > 0 ? Math.round(totalScore / scores.length) : 0;

      const avgKeywordScore = keywords.length > 0 ? Math.round(keywords.reduce((s, a) => s + a.keywordScore, 0) / keywords.length) : 0;
      const stuffingCount = keywords.filter(a => a.keywordStuffing.length > 0).length;
      const missingTitleKw = keywords.filter(a => a.missingFromTitle.length > 0).length;

      const imgSummary = {
        total: images.filter(r => r.hasImage).length,
        missing: images.filter(r => !r.hasImage).length,
        missingAlt: images.filter(r => r.hasImage && r.altTextLength === 0).length,
        avgScore: images.length > 0 ? Math.round(images.reduce((s, r) => s + r.score, 0) / images.length) : 0,
      };

      const linksWithExternal = linkData.results.filter(r => r.externalLinks.length > 0);
      const linkSummary = {
        productsWithLinks: linksWithExternal.length,
        totalExternal: linksWithExternal.reduce((s, r) => s + r.externalLinks.length, 0),
        supplierLinks: linksWithExternal.reduce((s, r) => s + r.externalLinks.filter((l: any) => l.isSupplierUrl).length, 0),
        missingNofollow: linksWithExternal.reduce((s, r) => s + r.externalLinks.filter((l: any) => !l.hasNofollow && !l.hasSponsored).length, 0),
      };

      const worstProducts = scores.slice().sort((a, b) => a.overallScore - b.overallScore).slice(0, 5).map(s => ({
        title: s.title,
        score: s.overallScore,
        grade: s.grade,
        issues: s.issues.slice(0, 3).map((i: any) => i.message || i),
      }));

      const dataForAI = {
        storeName: shop.shopDomain,
        totalProducts: products.length,
        seoScores: { avgScore, gradeDistribution, worstProducts },
        keywords: { avgScore: avgKeywordScore, stuffingCount, missingTitleKeywords: missingTitleKw, noDescription: keywords.filter(a => a.wordCount === 0).length },
        content: { duplicateGroups: (duplicateContent as any).duplicateGroups?.length || (duplicateContent as any).groups?.length || 0, thinContent: (duplicateContent as any).thinContent?.length || (duplicateContent as any).thin?.length || 0 },
        images: imgSummary,
        freshness: { staleProducts: staleContent.staleProducts?.length || 0, freshCount: staleContent.freshCount || 0 },
        links: linkSummary,
        interlinking: { totalSuggestions: interlinking.suggestions?.length || 0, clusters: interlinking.summary?.clusters?.length || 0, avgConnections: interlinking.summary?.averageConnections || 0 },
      };

      const systemPrompt = `You are an expert e-commerce SEO consultant analyzing a Shopify store. You will receive comprehensive SEO data across multiple dimensions. Provide a detailed, actionable analysis.

Format your response EXACTLY as valid JSON with this structure:
{
  "overallGrade": "A" | "B" | "C" | "D" | "F",
  "overallSummary": "2-3 sentence executive summary",
  "categories": [
    {
      "name": "Category name",
      "grade": "A" | "B" | "C" | "D" | "F",
      "status": "good" | "warning" | "critical",
      "finding": "What you found (1-2 sentences)",
      "recommendations": ["Specific action 1", "Specific action 2"]
    }
  ],
  "topPriorities": [
    {
      "priority": 1,
      "action": "Specific action to take",
      "impact": "high" | "medium" | "low",
      "effort": "easy" | "medium" | "hard",
      "explanation": "Why this matters"
    }
  ],
  "quickWins": ["Easy fix 1", "Easy fix 2", "Easy fix 3"]
}

Categories to analyze: SEO Scores, Keywords, Content Quality, Images, Content Freshness, Links, Internal Linking.
Be specific with numbers and product names when available. Focus on actionable improvements, not generic advice.`;

      const userPrompt = `Analyze this Shopify store's SEO data and provide improvement recommendations:\n\n${JSON.stringify(dataForAI, null, 2)}`;

      const openai = (await import("openai")).default;
      const client = new openai({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await client.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_tokens: 3000,
        temperature: 0.3,
        stream: true,
      });

      let fullResponse = "";
      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          fullResponse += content;
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error running AI SEO agent:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "AI analysis failed" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Failed to run AI SEO analysis" });
      }
    }
  });

  // ==================== END SEO TOOLS ====================

  app.post("/api/backups/:id/restore", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.status(400).json({ error: "No shop connected" });
      }

      // Verify ownership before restoring
      const backup = await storage.getBackup(req.params.id);
      if (!backup) {
        return res.status(404).json({ error: "Backup not found" });
      }
      if (backup.shopId !== shop.id) {
        return res.status(403).json({ error: "Not authorized to restore this backup" });
      }

      const result = await storage.restoreBackup(req.params.id);
      
      // Create a sync log for the restore operation
      await storage.createSyncLog({
        shopId: shop.id,
        syncType: "restore",
        status: "success",
        productsAffected: result.restoredCount,
        message: `Restored ${result.restoredCount} products from backup`,
      });

      res.json({ success: true, ...result });
    } catch (error) {
      console.error("Error restoring backup:", error);
      res.status(500).json({ error: "Failed to restore backup" });
    }
  });

  // URL Redirects API
  app.get("/api/redirects", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop) {
        return res.status(400).json({ error: "No shop connected" });
      }
      const redirects = await storage.getRedirects(shop.id);
      res.json(redirects);
    } catch (error) {
      console.error("Error fetching redirects:", error);
      res.status(500).json({ error: "Failed to fetch redirects" });
    }
  });

  app.get("/api/redirects/sync", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop || !shop.accessToken) {
        return res.status(400).json({ error: "No shop connected" });
      }
      const shopifyRedirects = await fetchShopifyRedirects(shop.shopDomain, shop.accessToken);
      res.json({ redirects: shopifyRedirects, count: shopifyRedirects.length });
    } catch (error) {
      console.error("Error syncing redirects from Shopify:", error);
      res.status(500).json({ error: "Failed to sync redirects from Shopify" });
    }
  });

  app.post("/api/redirects", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop || !shop.accessToken) {
        return res.status(400).json({ error: "No shop connected" });
      }
      const { oldPath, newPath } = req.body;
      if (!oldPath || !newPath) {
        return res.status(400).json({ error: "Both oldPath and newPath are required" });
      }
      const shopifyRedirect = await createShopifyRedirect(shop.shopDomain, shop.accessToken, oldPath, newPath);
      const redirect = await storage.createRedirect({
        shopId: shop.id,
        productId: null,
        oldPath,
        newPath,
        shopifyRedirectId: shopifyRedirect?.id?.toString() || null,
        status: shopifyRedirect ? "active" : "failed",
      });
      res.json(redirect);
    } catch (error) {
      console.error("Error creating redirect:", error);
      res.status(500).json({ error: "Failed to create redirect" });
    }
  });

  app.delete("/api/redirects/:id", async (req, res) => {
    try {
      const shop = await storage.getActiveShop();
      if (!shop || !shop.accessToken) {
        return res.status(400).json({ error: "No shop connected" });
      }
      const redirects = await storage.getRedirects(shop.id);
      const redirect = redirects.find(r => r.id === req.params.id);
      if (!redirect) {
        return res.status(404).json({ error: "Redirect not found" });
      }
      if (redirect.shopifyRedirectId) {
        await deleteShopifyRedirect(shop.shopDomain, shop.accessToken, redirect.shopifyRedirectId);
      }
      await storage.deleteRedirect(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting redirect:", error);
      res.status(500).json({ error: "Failed to delete redirect" });
    }
  });

  return httpServer;
}
