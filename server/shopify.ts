import "@shopify/shopify-api/adapters/node";
import { shopifyApi, Session, ApiVersion } from "@shopify/shopify-api";
import crypto from "crypto";

let shopify: ReturnType<typeof shopifyApi> | null = null;

if (process.env.SHOPIFY_API_KEY && process.env.SHOPIFY_API_SECRET) {
  shopify = shopifyApi({
    apiKey: process.env.SHOPIFY_API_KEY,
    apiSecretKey: process.env.SHOPIFY_API_SECRET,
    scopes: ["read_products", "write_products", "write_inventory", "read_inventory", "read_locations", "read_content", "write_content"],
    hostName: process.env.REPLIT_DEV_DOMAIN?.replace("https://", "") || "localhost",
    apiVersion: ApiVersion.January25,
    isEmbeddedApp: false,
  });
} else {
  console.warn("Shopify API keys not configured. Shopify features will be unavailable until SHOPIFY_API_KEY and SHOPIFY_API_SECRET are set.");
}

function getShopify() {
  if (!shopify) {
    throw new Error("Shopify API is not configured. Please set SHOPIFY_API_KEY and SHOPIFY_API_SECRET environment variables.");
  }
  return shopify;
}

function createRestClient(session: InstanceType<typeof Session>) {
  const api = getShopify();
  return new api.clients.Rest({ session });
}

function createGraphqlClient(session: InstanceType<typeof Session>) {
  const api = getShopify();
  return new api.clients.Graphql({ session });
}

export { shopify, Session };

export interface ShopifyVariant {
  id: number;
  product_id: number;
  title: string;
  price: string;
  compare_at_price: string | null;
  sku: string | null;
  barcode: string | null;
  inventory_quantity: number;
  inventory_item_id: number;
}

export interface ShopifyProduct {
  id: number;
  title: string;
  body_html: string | null;
  vendor: string | null;
  product_type: string | null;
  handle: string;
  status: string;
  images: Array<{ id: number; src: string; alt: string | null }>;
  variants: ShopifyVariant[];
}

// Store for OAuth state tokens
const oauthStates = new Map<string, { shop: string; createdAt: number }>();

export function generateOAuthState(shop: string): string {
  const state = crypto.randomBytes(16).toString("hex");
  oauthStates.set(state, { shop, createdAt: Date.now() });
  // Clean up old states (older than 10 minutes)
  const tenMinutesAgo = Date.now() - 10 * 60 * 1000;
  const entries = Array.from(oauthStates.entries());
  for (const [key, value] of entries) {
    if (value.createdAt < tenMinutesAgo) {
      oauthStates.delete(key);
    }
  }
  return state;
}

export function validateOAuthState(state: string, shop: string): boolean {
  const stored = oauthStates.get(state);
  if (!stored) return false;
  if (stored.shop !== shop) return false;
  // State is valid, delete it (one-time use)
  oauthStates.delete(state);
  return true;
}

export function verifyHmac(query: Record<string, string | string[] | undefined>): boolean {
  const hmac = query.hmac as string;
  if (!hmac) return false;

  const secret = process.env.SHOPIFY_API_SECRET;
  if (!secret) return false;

  // Build the message by sorting query params (excluding hmac)
  const params: string[] = [];
  for (const [key, value] of Object.entries(query)) {
    if (key !== "hmac" && value !== undefined) {
      const val = Array.isArray(value) ? value.join(",") : value;
      params.push(`${key}=${val}`);
    }
  }
  params.sort();
  const message = params.join("&");

  const calculatedHmac = crypto
    .createHmac("sha256", secret)
    .update(message)
    .digest("hex");

  return crypto.timingSafeEqual(
    Buffer.from(hmac, "utf8"),
    Buffer.from(calculatedHmac, "utf8")
  );
}

export async function fetchShopifyProducts(shopDomain: string, accessToken: string): Promise<ShopifyProduct[]> {
  try {
    const session = new Session({
      id: shopDomain,
      shop: shopDomain,
      state: "",
      isOnline: false,
      accessToken,
    });

    const client = createRestClient(session);
    const allProducts: ShopifyProduct[] = [];
    let pageInfo: string | undefined = undefined;

    // Handle pagination
    do {
      const apiResponse = await client.get({
        path: "products",
        query: pageInfo ? { limit: "250", page_info: pageInfo } : { limit: "250" },
      });

      const fetchedProducts = (apiResponse.body as any).products || [];
      allProducts.push(...fetchedProducts);

      // Check for next page
      const headers = apiResponse.headers as Record<string, string> | undefined;
      const headerLink: string | undefined = headers?.["link"];
      if (headerLink && headerLink.includes('rel="next"')) {
        const matchResult = headerLink.match(/page_info=([^>]+)>; rel="next"/);
        pageInfo = matchResult?.[1];
      } else {
        pageInfo = undefined;
      }
    } while (pageInfo);

    return allProducts;
  } catch (error) {
    console.error("Error fetching Shopify products:", error);
    throw error;
  }
}

export async function fetchShopifyLocations(shopDomain: string, accessToken: string): Promise<{ id: number; name: string }[]> {
  try {
    const session = new Session({
      id: shopDomain,
      shop: shopDomain,
      state: "",
      isOnline: false,
      accessToken,
    });

    const client = createRestClient(session);
    const response = await client.get({ path: "locations" });
    return (response.body as any).locations || [];
  } catch (error) {
    console.error("Error fetching Shopify locations:", error);
    throw error;
  }
}

export async function updateShopifyInventory(
  shopDomain: string,
  accessToken: string,
  inventoryItemId: string,
  locationId: string,
  quantity: number
): Promise<void> {
  try {
    const session = new Session({
      id: shopDomain,
      shop: shopDomain,
      state: "",
      isOnline: false,
      accessToken,
    });

    const client = createRestClient(session);

    await client.post({
      path: "inventory_levels/set",
      data: {
        location_id: parseInt(locationId, 10),
        inventory_item_id: parseInt(inventoryItemId, 10),
        available: quantity,
      },
    });
  } catch (error) {
    console.error("Error updating Shopify inventory:", error);
    throw error;
  }
}

export interface ShopifyProductUpdate {
  title?: string;
  body_html?: string;
  handle?: string;
  product_type?: string;
  metafields_global_description_tag?: string;
  images?: Array<{ id: number; alt: string }>;
}

export async function updateShopifyProduct(
  shopDomain: string,
  accessToken: string,
  productId: string,
  updates: ShopifyProductUpdate
): Promise<ShopifyProduct> {
  try {
    const session = new Session({
      id: shopDomain,
      shop: shopDomain,
      state: "",
      isOnline: false,
      accessToken,
    });

    const client = createRestClient(session);

    const response = await client.put({
      path: `products/${productId}`,
      data: {
        product: updates,
      },
    });

    return (response.body as any).product;
  } catch (error) {
    console.error("Error updating Shopify product:", error);
    throw error;
  }
}

export function getAuthUrl(shop: string, redirectUri: string, state: string): string {
  const scopes = "read_products,write_products,write_inventory,read_inventory,read_locations,read_content,write_content";
  const apiKey = process.env.SHOPIFY_API_KEY;
  
  return `https://${shop}/admin/oauth/authorize?client_id=${apiKey}&scope=${scopes}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`;
}

export async function exchangeCodeForToken(shop: string, code: string): Promise<string> {
  const response = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: process.env.SHOPIFY_API_KEY,
      client_secret: process.env.SHOPIFY_API_SECRET,
      code,
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to exchange code for token");
  }

  const data = await response.json();
  return data.access_token;
}

// Generate SEO-friendly filename from title
export function generateSeoFilename(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single
    .replace(/^-|-$/g, '') // Remove leading/trailing hyphens
    .substring(0, 100); // Limit length
}

// Fetch product's primary image ID from Shopify
export async function fetchProductImageId(
  shopDomain: string,
  accessToken: string,
  productId: string
): Promise<{ imageId: string; imageUrl: string; imageAlt: string | null } | null> {
  try {
    const session = new Session({
      id: shopDomain,
      shop: shopDomain,
      state: "",
      isOnline: false,
      accessToken,
    });

    const client = createRestClient(session);
    const response = await client.get({
      path: `products/${productId}`,
      query: { fields: "images" },
    });

    const product = (response.body as any).product;
    if (product?.images?.length > 0) {
      const firstImage = product.images[0];
      return {
        imageId: firstImage.id.toString(),
        imageUrl: firstImage.src,
        imageAlt: firstImage.alt || null,
      };
    }
    return null;
  } catch (error) {
    console.error("Error fetching product image ID:", error);
    return null;
  }
}

// Helper function to delay for rate limiting
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Fetch existing collections from Shopify using GraphQL for accurate product counts
export async function fetchShopifyCollections(shopDomain: string, accessToken: string): Promise<Array<{ id: string; title: string; handle: string; productsCount: number }>> {
  const session = new Session({
    id: shopDomain,
    shop: shopDomain,
    state: "",
    isOnline: false,
    accessToken,
  });

  const client = createGraphqlClient(session);
  const collections: Array<{ id: string; title: string; handle: string; productsCount: number }> = [];

  let hasNextPage = true;
  let cursor: string | null = null;

  while (hasNextPage) {
    const afterClause = cursor ? `, after: "${cursor}"` : '';
    const gqlQuery: string = `{
      collections(first: 250${afterClause}) {
        edges {
          node {
            id
            title
            handle
            productsCount {
              count
            }
          }
          cursor
        }
        pageInfo {
          hasNextPage
        }
      }
    }`;

    const gqlResponse: any = await client.request(gqlQuery);
    const responseData: any = gqlResponse?.data;
    const edges: any[] = responseData?.collections?.edges || [];

    for (const edge of edges) {
      const node: any = edge.node;
      const numericId = node.id.replace('gid://shopify/Collection/', '');
      collections.push({
        id: numericId,
        title: node.title,
        handle: node.handle,
        productsCount: node.productsCount?.count || 0,
      });
      cursor = edge.cursor;
    }

    hasNextPage = responseData?.collections?.pageInfo?.hasNextPage || false;

    if (hasNextPage) {
      await delay(500);
    }
  }

  return collections;
}

// Create a new custom collection in Shopify
export async function createShopifyCollection(
  shopDomain: string,
  accessToken: string,
  title: string,
  productIds: string[]
): Promise<{ id: string; title: string; handle: string; productsAdded: number; productsFailed: number } | null> {
  try {
    const session = new Session({
      id: shopDomain,
      shop: shopDomain,
      state: "",
      isOnline: false,
      accessToken,
    });

    const client = createRestClient(session);

    // Create the custom collection
    const response = await client.post({
      path: "custom_collections",
      data: {
        custom_collection: {
          title,
        },
      },
    });

    const collection = (response.body as any).custom_collection;
    const collectionId = collection.id.toString();

    // Add products to the collection using collects with rate limiting
    let productsAdded = 0;
    let productsFailed = 0;
    
    for (const productId of productIds) {
      // Validate productId is numeric
      const numericId = parseInt(productId, 10);
      if (isNaN(numericId)) {
        console.error(`Invalid product ID (not numeric): ${productId}`);
        productsFailed++;
        continue;
      }
      
      try {
        await delay(500); // Rate limit protection between products
        await client.post({
          path: "collects",
          data: {
            collect: {
              product_id: numericId,
              collection_id: parseInt(collectionId, 10),
            },
          },
        });
        productsAdded++;
      } catch (err: any) {
        // Handle rate limiting with retry
        if (err?.response?.code === 429) {
          const retryAfter = err?.response?.retryAfter || 2;
          await delay(retryAfter * 1000);
          try {
            await client.post({
              path: "collects",
              data: {
                collect: {
                  product_id: numericId,
                  collection_id: parseInt(collectionId, 10),
                },
              },
            });
            productsAdded++;
            continue;
          } catch (retryErr) {
            console.error(`Failed to add product ${productId} after retry:`, retryErr);
          }
        }
        console.error(`Failed to add product ${productId} to collection:`, err);
        productsFailed++;
      }
    }

    return {
      id: collectionId,
      title: collection.title,
      handle: collection.handle,
      productsAdded,
      productsFailed,
    };
  } catch (error) {
    console.error("Error creating collection:", error);
    return null;
  }
}

// Replace product image with new filename and alt text
export async function replaceProductImage(
  shopDomain: string,
  accessToken: string,
  productId: string,
  currentImageId: string,
  currentImageUrl: string,
  newFilename: string,
  newAlt: string
): Promise<{ id: number; src: string; alt: string } | null> {
  try {
    const session = new Session({
      id: shopDomain,
      shop: shopDomain,
      state: "",
      isOnline: false,
      accessToken,
    });

    const client = createRestClient(session);

    // Step 1: Create new image with the new filename (using src URL - Shopify will download it)
    const createResponse = await client.post({
      path: `products/${productId}/images`,
      data: {
        image: {
          src: currentImageUrl,
          alt: newAlt,
          filename: newFilename + '.jpg', // Add extension
        },
      },
    });

    const newImage = (createResponse.body as any).image;

    // Step 2: Delete the old image
    try {
      await client.delete({
        path: `products/${productId}/images/${currentImageId}`,
      });
    } catch (deleteError) {
      console.error("Failed to delete old image, but new image was created:", deleteError);
    }

    return {
      id: newImage.id,
      src: newImage.src,
      alt: newImage.alt || newAlt,
    };
  } catch (error) {
    console.error("Error replacing product image:", error);
    throw error;
  }
}

// Fetch collections with full details including descriptions (with pagination) using GraphQL
export async function fetchShopifyCollectionsWithDetails(
  shopDomain: string,
  accessToken: string
): Promise<Array<{ id: string; title: string; handle: string; bodyHtml: string; productsCount: number; collectionType: 'custom' | 'smart' }>> {
  const session = new Session({
    id: shopDomain,
    shop: shopDomain,
    state: "",
    isOnline: false,
    accessToken,
  });

  const client = createGraphqlClient(session);
  const collections: Array<{ id: string; title: string; handle: string; bodyHtml: string; productsCount: number; collectionType: 'custom' | 'smart' }> = [];

  let hasNextPage = true;
  let cursor: string | null = null;

  while (hasNextPage) {
    const afterClause = cursor ? `, after: "${cursor}"` : '';
    const gqlQuery: string = `{
      collections(first: 250${afterClause}) {
        edges {
          node {
            id
            title
            handle
            descriptionHtml
            productsCount {
              count
            }
            ruleSet {
              rules {
                column
              }
            }
          }
          cursor
        }
        pageInfo {
          hasNextPage
        }
      }
    }`;

    const gqlResponse: any = await client.request(gqlQuery);
    const responseData: any = gqlResponse?.data;
    const edges: any[] = responseData?.collections?.edges || [];

    for (const edge of edges) {
      const node: any = edge.node;
      const numericId = node.id.replace('gid://shopify/Collection/', '');
      const isSmart = node.ruleSet !== null && node.ruleSet !== undefined;
      collections.push({
        id: numericId,
        title: node.title,
        handle: node.handle,
        bodyHtml: node.descriptionHtml || "",
        productsCount: node.productsCount?.count || 0,
        collectionType: isSmart ? 'smart' : 'custom',
      });
      cursor = edge.cursor;
    }

    hasNextPage = responseData?.collections?.pageInfo?.hasNextPage || false;

    if (hasNextPage) {
      await delay(500);
    }
  }

  return collections;
}

export async function createShopifyRedirect(
  shopDomain: string,
  accessToken: string,
  oldPath: string,
  newPath: string
): Promise<{ id: number; path: string; target: string } | null> {
  try {
    const session = new Session({
      id: shopDomain,
      shop: shopDomain,
      state: "",
      isOnline: false,
      accessToken,
    });

    const client = createRestClient(session);
    const response = await client.post({
      path: "redirects",
      data: {
        redirect: {
          path: oldPath,
          target: newPath,
        },
      },
    });

    const redirect = (response.body as any).redirect;
    return {
      id: redirect.id,
      path: redirect.path,
      target: redirect.target,
    };
  } catch (error: any) {
    if (error?.response?.code === 422 || error?.code === 422) {
      console.warn(`Redirect may already exist: ${oldPath} -> ${newPath}. Checking Shopify...`);
      try {
        const existingRedirects = await fetchShopifyRedirects(shopDomain, accessToken);
        const match = existingRedirects.find(r => r.path === oldPath);
        if (match) {
          console.log(`Found existing Shopify redirect #${match.id} for ${oldPath}`);
          return { id: match.id, path: match.path, target: match.target };
        }
      } catch (fetchErr) {
        console.warn("Could not fetch existing redirects:", fetchErr);
      }
      return null;
    }
    console.error("Error creating Shopify redirect:", error);
    return null;
  }
}

export async function fetchShopifyRedirects(
  shopDomain: string,
  accessToken: string
): Promise<Array<{ id: number; path: string; target: string }>> {
  try {
    const session = new Session({
      id: shopDomain,
      shop: shopDomain,
      state: "",
      isOnline: false,
      accessToken,
    });

    const client = createRestClient(session);
    const allRedirects: Array<{ id: number; path: string; target: string }> = [];
    let pageInfo: string | undefined = undefined;

    do {
      const apiResponse = await client.get({
        path: "redirects",
        query: pageInfo ? { limit: "250", page_info: pageInfo } : { limit: "250" },
      });

      const redirects = (apiResponse.body as any).redirects || [];
      allRedirects.push(...redirects.map((r: any) => ({ id: r.id, path: r.path, target: r.target })));

      const headers = apiResponse.headers as Record<string, string> | undefined;
      const headerLink: string | undefined = headers?.["link"];
      if (headerLink && headerLink.includes('rel="next"')) {
        const matchResult = headerLink.match(/page_info=([^>]+)>; rel="next"/);
        pageInfo = matchResult?.[1];
      } else {
        pageInfo = undefined;
      }
    } while (pageInfo);

    return allRedirects;
  } catch (error) {
    console.error("Error fetching Shopify redirects:", error);
    return [];
  }
}

export async function deleteShopifyRedirect(
  shopDomain: string,
  accessToken: string,
  redirectId: string
): Promise<boolean> {
  try {
    const session = new Session({
      id: shopDomain,
      shop: shopDomain,
      state: "",
      isOnline: false,
      accessToken,
    });

    const client = createRestClient(session);
    await client.delete({ path: `redirects/${redirectId}` });
    return true;
  } catch (error) {
    console.error("Error deleting Shopify redirect:", error);
    return false;
  }
}

// Update a collection's description in Shopify
export async function updateShopifyCollectionDescription(
  shopDomain: string,
  accessToken: string,
  collectionId: string,
  bodyHtml: string,
  collectionType: 'custom' | 'smart'
): Promise<boolean> {
  const session = new Session({
    id: shopDomain,
    shop: shopDomain,
    state: "",
    isOnline: false,
    accessToken,
  });

  const client = new getShopify().clients.Rest({ session });
  const path = collectionType === 'custom' ? 'custom_collections' : 'smart_collections';
  const bodyKey = collectionType === 'custom' ? 'custom_collection' : 'smart_collection';

  await client.put({
    path: `${path}/${collectionId}`,
    data: {
      [bodyKey]: {
        id: parseInt(collectionId, 10),
        body_html: bodyHtml,
      },
    },
  });

  return true;
}
