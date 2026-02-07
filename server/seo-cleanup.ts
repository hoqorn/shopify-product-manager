import { Product } from "@shared/schema";
import { generateDescriptionFix, generateFieldFix, setAiSettings, getAiProviderName, getAiClient, generateCompletion as aiGenerateCompletion } from "./ai-seo";
import { analyzeInterlinking } from "./seo-tools";

const STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with",
  "by", "from", "is", "it", "this", "that", "are", "was", "were", "be", "been",
  "being", "have", "has", "had", "do", "does", "did", "will", "would", "could",
  "should", "may", "might", "can", "shall", "not", "no", "so", "if", "as", "its",
  "our", "your", "their", "my", "me", "we", "you", "he", "she", "they", "them",
  "his", "her", "him", "us", "who", "what", "which", "when", "where", "how", "all",
  "each", "every", "both", "few", "more", "most", "other", "some", "such", "than",
  "too", "very", "just", "also", "about", "up", "out", "into", "over", "after",
  "before", "between", "under", "during", "without", "through", "these", "those",
]);

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

function getContentWords(text: string): string[] {
  return getWords(text).filter((w) => !STOP_WORDS.has(w) && w.length > 2);
}

function generateCompletion(
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number = 100
): Promise<string> {
  const client = getAiClient();
  return aiGenerateCompletion(client, systemPrompt, userPrompt, maxTokens);
}

export interface ProductIssues {
  needsTitleShortening: boolean;
  needsKeywordsInTitle: boolean;
  hasKeywordStuffing: boolean;
  needsHandleFix: boolean;
  needsDescriptionRewrite: boolean;
  needsMetaDescription: boolean;
  needsProductType: boolean;
  needsAltText: boolean;
  needsImageFilename: boolean;
  needsContentRefresh: boolean;
  needsInternalLinks: boolean;
  relatedProducts: Array<{ title: string; handle: string }>;
}

export interface ProductCleanupPlan {
  productId: string;
  shopifyProductId: string;
  currentTitle: string;
  issues: string[];
  fixes: {
    title?: string;
    description?: string;
    handle?: string;
    productType?: string;
    metaDescription?: string;
    imageAlt?: string;
    imageFilename?: string;
    internalLinksAdded?: number;
  };
}

export interface CleanupProgress {
  status: "idle" | "analyzing" | "generating" | "applying" | "complete" | "error" | "stopped";
  phase: string;
  current: number;
  total: number;
  batch: number;
  totalBatches: number;
  analyzed: number;
  fixesGenerated: number;
  fixesApplied: number;
  errors: number;
  logs: Array<{ message: string; level: string; timestamp: number }>;
  report: CleanupReport | null;
  startedAt: number | null;
}

export interface CleanupReport {
  totalProducts: number;
  productsAnalyzed: number;
  productsFixed: number;
  productsSkipped: number;
  errors: number;
  changes: {
    titlesShortened: number;
    keywordsAdded: number;
    stuffingRemoved: number;
    handlesFixed: number;
    descriptionsRewritten: number;
    metaDescriptionsAdded: number;
    productTypesSet: number;
    altTextAdded: number;
    imageFilenamesFixed: number;
    contentRefreshed: number;
    internalLinksAdded: number;
  };
  manualAttentionNeeded: Array<{
    productId: string;
    title: string;
    reason: string;
  }>;
  sampleChanges: Array<{
    productId: string;
    title: string;
    field: string;
    before: string;
    after: string;
  }>;
}

export let cleanupProgress: CleanupProgress = {
  status: "idle",
  phase: "",
  current: 0,
  total: 0,
  batch: 0,
  totalBatches: 0,
  analyzed: 0,
  fixesGenerated: 0,
  fixesApplied: 0,
  errors: 0,
  logs: [],
  report: null,
  startedAt: null,
};

export function resetCleanupProgress(): void {
  cleanupProgress.status = "idle";
  cleanupProgress.phase = "";
  cleanupProgress.current = 0;
  cleanupProgress.total = 0;
  cleanupProgress.batch = 0;
  cleanupProgress.totalBatches = 0;
  cleanupProgress.analyzed = 0;
  cleanupProgress.fixesGenerated = 0;
  cleanupProgress.fixesApplied = 0;
  cleanupProgress.errors = 0;
  cleanupProgress.logs = [];
  cleanupProgress.report = null;
  cleanupProgress.startedAt = null;
}

export function addCleanupLog(message: string, level: string): void {
  cleanupProgress.logs.push({ message, level, timestamp: Date.now() });
}

export function analyzeProductIssues(
  product: Product,
  allProducts: Product[],
  interlinkMap?: Map<string, Array<{ title: string; handle: string }>>
): ProductIssues {
  const title = product.title || "";
  const description = product.description || "";
  const plainDesc = stripHtml(description);
  const descWords = getWords(plainDesc);
  const descContentWords = getContentWords(plainDesc);
  const titleWords = getWords(title);
  const titleContentWords = getContentWords(title);

  const needsTitleShortening = title.length > 60;

  const wordFreq = new Map<string, number>();
  for (const w of descContentWords) {
    wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  }
  const topDescKeywords = Array.from(wordFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word]) => word);
  const titleContentSet = new Set(titleContentWords);
  const missingKeywords = topDescKeywords
    .slice(0, 5)
    .filter((k) => !titleContentSet.has(k));
  const needsKeywordsInTitle = missingKeywords.length >= 2;

  const titleWordFreq = new Map<string, number>();
  for (const w of titleWords) {
    titleWordFreq.set(w, (titleWordFreq.get(w) || 0) + 1);
  }
  const hasKeywordStuffing = Array.from(titleWordFreq.values()).some(
    (count) => count >= 3
  );

  const handleWords = (product.handle || "").split("-").filter((w) => w.length > 0);
  const handleHasRandomChars = /[0-9]{5,}|[a-f0-9]{8,}/i.test(product.handle || "");
  const needsHandleFix = handleWords.length > 5 || handleHasRandomChars || !product.handle;

  let needsDescriptionRewrite = false;
  if (descWords.length < 50 || descWords.length > 500) {
    needsDescriptionRewrite = true;
  }
  if (!needsDescriptionRewrite && descContentWords.length > 10) {
    const descContentSet = new Set(descContentWords);
    for (const other of allProducts) {
      if (other.id === product.id) continue;
      const otherPlain = stripHtml(other.description || "");
      const otherContentWords = getContentWords(otherPlain);
      if (otherContentWords.length < 10) continue;
      const otherSet = new Set(otherContentWords);
      const overlap = Array.from(descContentSet).filter((w) => otherSet.has(w)).length;
      const overlapRatio = overlap / Math.min(descContentSet.size, otherSet.size);
      if (overlapRatio > 0.7) {
        needsDescriptionRewrite = true;
        break;
      }
    }
  }

  const needsMetaDescription = !product.description || stripHtml(product.description).length < 140;

  const needsProductType = !product.productType || product.productType.trim() === "";

  const needsAltText =
    !!product.imageUrl && (!product.imageAlt || product.imageAlt.trim() === "");

  let needsImageFilename = false;
  if (product.imageUrl) {
    try {
      const urlPath = new URL(product.imageUrl).pathname;
      const filename = urlPath.split("/").pop() || "";
      const nameWithoutExt = filename.replace(/\.[^.]+$/, "");
      needsImageFilename =
        /[0-9]{5,}/.test(nameWithoutExt) ||
        /[a-f0-9]{8,}/i.test(nameWithoutExt) ||
        /^[0-9_]+$/.test(nameWithoutExt) ||
        nameWithoutExt.length < 3;
    } catch {
      needsImageFilename = false;
    }
  }

  const hasHtmlStructure = /<(h[1-6]|ul|ol|p|div|strong|em)\b/i.test(description);
  const hasHeadings = /<h[1-6]\b/i.test(description);
  const needsContentRefresh =
    descWords.length < 50 || (!hasHtmlStructure && !hasHeadings);

  const hasInternalLinks = /<a\s[^>]*href/i.test(description);
  const needsInternalLinks = !hasInternalLinks;

  let relatedProducts: Array<{ title: string; handle: string }> = [];
  if (interlinkMap) {
    relatedProducts = interlinkMap.get(product.id) || [];
  }

  return {
    needsTitleShortening,
    needsKeywordsInTitle,
    hasKeywordStuffing,
    needsHandleFix,
    needsDescriptionRewrite,
    needsMetaDescription,
    needsProductType,
    needsAltText,
    needsImageFilename,
    needsContentRefresh,
    needsInternalLinks,
    relatedProducts,
  };
}

export function buildInterlinkMap(
  products: Product[]
): Map<string, Array<{ title: string; handle: string }>> {
  const result = analyzeInterlinking(products);
  const map = new Map<string, Array<{ title: string; handle: string }>>();

  for (const suggestion of result.suggestions) {
    const top3 = suggestion.relatedProducts
      .sort((a, b) => b.strength - a.strength)
      .slice(0, 3)
      .filter((r) => r.handle)
      .map((r) => ({ title: r.title, handle: r.handle! }));
    map.set(suggestion.productId, top3);
  }

  return map;
}

export function getIssuesList(issues: ProductIssues): string[] {
  const list: string[] = [];
  if (issues.needsTitleShortening) list.push("Title exceeds 60 characters");
  if (issues.needsKeywordsInTitle) list.push("Important keywords missing from title");
  if (issues.hasKeywordStuffing) list.push("Keyword stuffing detected in title");
  if (issues.needsHandleFix) list.push("URL handle is not SEO-friendly");
  if (issues.needsDescriptionRewrite) list.push("Description needs rewriting (duplicate, too short, or too long)");
  if (issues.needsMetaDescription) list.push("Meta description needs to be generated");
  if (issues.needsProductType) list.push("Product type is missing");
  if (issues.needsAltText) list.push("Image alt text is missing");
  if (issues.needsImageFilename) list.push("Image filename is not SEO-friendly");
  if (issues.needsContentRefresh) list.push("Content needs refresh (low quality, no structure)");
  if (issues.needsInternalLinks) list.push("No internal links in description");
  return list;
}

export async function generateProductTypeFix(product: Product): Promise<string> {
  const systemPrompt = `You are an e-commerce product categorization expert. Categorize the product into a concise, standard e-commerce product type.

RULES:
- Return only 1-3 words (e.g., "Power Bank", "Wireless Earbuds", "Kitchen Scale", "Phone Case", "LED Light Strip")
- Use standard e-commerce category terminology
- Be specific but not overly detailed
- Only respond with the product type, nothing else. No quotes.`;

  const userPrompt = `Product title: "${product.title}"
Vendor: ${product.vendor || "Unknown"}
Description snippet: ${stripHtml(product.description || "").substring(0, 200)}

Product type:`;

  const result = await generateCompletion(systemPrompt, userPrompt, 20);
  return result.replace(/^["']|["']$/g, "").trim() || "General";
}

export async function generateInternalLinks(
  product: Product,
  relatedProducts: Array<{ title: string; handle: string }>
): Promise<string> {
  const description = product.description || "";

  if (relatedProducts.length === 0) {
    return description;
  }

  const relatedList = relatedProducts
    .map((r) => `- "${r.title}" (handle: ${r.handle})`)
    .join("\n");

  const systemPrompt = `You are an SEO expert. Your task is to add 2-3 internal product links into an existing product description.

RULES:
- Insert links naturally at relevant points in the description
- Use the format: <a href="/products/{handle}">{anchor text}</a>
- Anchor text should be natural and relevant (not just the product title verbatim)
- Do NOT remove or significantly alter existing content
- If the description is very short (under 30 words), add a "You might also like" section at the end with the links
- Return the full modified HTML description
- Do NOT include markdown code fences. Just output the raw HTML directly.
- Keep all existing HTML structure intact`;

  const userPrompt = `Current product description (HTML):
${description}

Related products to link to:
${relatedList}

Return the modified description with internal links added:`;

  let result = await generateCompletion(systemPrompt, userPrompt, 1500);
  result = result.replace(/^```html\n?/i, "").replace(/\n?```$/i, "");
  return result || description;
}

export async function generateMetaDescription(product: Product): Promise<string> {
  return await generateDescriptionFix(product);
}
