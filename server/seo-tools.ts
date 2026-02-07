import { Product } from "@shared/schema";

export interface ProductSeoScore {
  productId: string;
  shopifyProductId: string;
  title: string;
  imageUrl: string | null;
  overallScore: number;
  grade: "A" | "B" | "C" | "D" | "F";
  breakdown: {
    titleScore: number;
    descriptionScore: number;
    imageScore: number;
    handleScore: number;
    contentQuality: number;
  };
  issues: string[];
  strengths: string[];
}

export interface KeywordAnalysis {
  productId: string;
  title: string;
  handle: string | null;
  keywords: Array<{
    word: string;
    count: number;
    density: number;
    inTitle: boolean;
    inDescription: boolean;
    inHandle: boolean;
  }>;
  titleKeywords: string[];
  topKeywords: string[];
  missingFromTitle: string[];
  keywordStuffing: string[];
  wordCount: number;
  suggestedTitle: string | null;
  keywordScore: number;
}

export interface DuplicateContentResult {
  groups: Array<{
    similarity: number;
    products: Array<{
      productId: string;
      title: string;
      descriptionPreview: string;
    }>;
  }>;
  thinContent: Array<{
    productId: string;
    title: string;
    wordCount: number;
    reason: string;
  }>;
  supplierUrls: Array<{
    productId: string;
    title: string;
    urls: string[];
  }>;
}

export interface StructuredDataResult {
  productId: string;
  title: string;
  jsonLd: object;
  missingFields: string[];
  score: number;
}

export interface ImageAuditResult {
  productId: string;
  title: string;
  imageUrl: string | null;
  altText: string | null;
  score: number;
  issues: string[];
  recommendations: string[];
  hasImage: boolean;
  altTextLength: number;
  filenameOptimized: boolean;
  suggestedAltText: string | null;
  suggestedFilename: string | null;
}

export interface StaleContentResult {
  staleProducts: Array<{
    productId: string;
    title: string;
    lastSyncedAt: string | null;
    daysSinceUpdate: number;
    severity: "critical" | "warning" | "info";
  }>;
  freshCount: number;
  staleCount: number;
  averageAge: number;
}

export interface LinkAuditResult {
  productId: string;
  title: string;
  externalLinks: Array<{
    url: string;
    hasNofollow: boolean;
    hasSponsored: boolean;
    isSupplierUrl: boolean;
    domain: string;
  }>;
  issues: string[];
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function getWords(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9\s-]/g, "").split(/\s+/).filter(w => w.length > 0);
}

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

const SUPPLIER_DOMAINS = [
  "aliexpress.com", "alibaba.com", "dhgate.com", "wish.com", "banggood.com",
  "gearbest.com", "lightinthebox.com", "miniinthebox.com", "dx.com",
  "temu.com", "shein.com", "1688.com", "taobao.com", "made-in-china.com",
  "cjdropshipping.com", "spocket.co", "salehoo.com", "oberlo.com",
];

export function calculateProductSeoScores(products: Product[]): ProductSeoScore[] {
  return products.map(product => {
    const issues: string[] = [];
    const strengths: string[] = [];

    const titleScore = scoreTitleSeo(product, issues, strengths);
    const descriptionScore = scoreDescriptionSeo(product, issues, strengths);
    const imageScore = scoreImageSeo(product, issues, strengths);
    const handleScore = scoreHandleSeo(product, issues, strengths);
    const contentQuality = scoreContentQuality(product, issues, strengths);

    const overallScore = Math.round(
      titleScore * 0.25 +
      descriptionScore * 0.25 +
      imageScore * 0.20 +
      handleScore * 0.15 +
      contentQuality * 0.15
    );

    let grade: ProductSeoScore["grade"];
    if (overallScore >= 90) grade = "A";
    else if (overallScore >= 75) grade = "B";
    else if (overallScore >= 60) grade = "C";
    else if (overallScore >= 40) grade = "D";
    else grade = "F";

    return {
      productId: product.id,
      shopifyProductId: product.shopifyProductId,
      title: product.title,
      imageUrl: product.imageUrl,
      overallScore,
      grade,
      breakdown: { titleScore, descriptionScore, imageScore, handleScore, contentQuality },
      issues,
      strengths,
    };
  });
}

function scoreTitleSeo(product: Product, issues: string[], strengths: string[]): number {
  const title = product.title || "";
  let score = 0;

  if (!title) { issues.push("Title is missing"); return 0; }

  if (title.length >= 30 && title.length <= 60) {
    score += 40;
    strengths.push("Title length is optimal (30-60 chars)");
  } else if (title.length > 60) {
    score += 20;
    issues.push(`Title too long (${title.length} chars, max 60)`);
  } else {
    score += 15;
    issues.push(`Title too short (${title.length} chars, min 30)`);
  }

  const words = getWords(title);
  if (words.length >= 3 && words.length <= 10) {
    score += 20;
    strengths.push("Good number of keywords in title");
  } else if (words.length > 10) {
    score += 10;
    issues.push("Title has too many words");
  } else {
    score += 5;
    issues.push("Title needs more descriptive keywords");
  }

  if (/[A-Z]/.test(title[0]) && !/^[A-Z\s]+$/.test(title)) {
    score += 15;
  } else if (/^[A-Z\s]+$/.test(title)) {
    score += 5;
    issues.push("Title is ALL CAPS - use proper case");
  }

  const hasNumbers = /\d/.test(title);
  const hasBrand = product.vendor && title.toLowerCase().includes((product.vendor || "").toLowerCase());
  if (hasNumbers) score += 10;
  if (hasBrand) { score += 15; strengths.push("Brand name included in title"); }
  else score += 5;

  return Math.min(100, score);
}

function scoreDescriptionSeo(product: Product, issues: string[], strengths: string[]): number {
  const desc = product.description || "";
  const plainText = stripHtml(desc);
  let score = 0;

  if (!plainText) { issues.push("Description is missing"); return 0; }

  const wordCount = getWords(plainText).length;
  if (wordCount >= 50 && wordCount <= 300) {
    score += 35;
    strengths.push(`Good description length (${wordCount} words)`);
  } else if (wordCount > 300) {
    score += 25;
    strengths.push("Detailed description provided");
  } else if (wordCount >= 20) {
    score += 15;
    issues.push(`Description is short (${wordCount} words, aim for 50+)`);
  } else {
    score += 5;
    issues.push(`Description is very thin (${wordCount} words)`);
  }

  const hasHtml = /<(p|h[1-6]|ul|ol|li|strong|em|br)/i.test(desc);
  if (hasHtml) {
    score += 15;
    strengths.push("Description uses HTML formatting");
  } else {
    score += 5;
    issues.push("No HTML formatting in description");
  }

  const sentences = plainText.split(/[.!?]+/).filter(s => s.trim().length > 10);
  if (sentences.length >= 3) {
    score += 15;
  } else {
    score += 5;
    issues.push("Description needs more sentences");
  }

  const titleWords = getWords(product.title || "").filter(w => !STOP_WORDS.has(w) && w.length > 3);
  const descWords = new Set(getWords(plainText));
  const matchCount = titleWords.filter(w => descWords.has(w)).length;
  if (titleWords.length > 0 && matchCount / titleWords.length >= 0.5) {
    score += 20;
    strengths.push("Title keywords appear in description");
  } else {
    score += 5;
    issues.push("Title keywords missing from description");
  }

  const uniqueWords = new Set(getWords(plainText).filter(w => !STOP_WORDS.has(w)));
  const uniqueRatio = uniqueWords.size / Math.max(wordCount, 1);
  if (uniqueRatio > 0.4) {
    score += 15;
  } else {
    score += 5;
    issues.push("Description may have repetitive content");
  }

  return Math.min(100, score);
}

function scoreImageSeo(product: Product, issues: string[], strengths: string[]): number {
  let score = 0;

  if (!product.imageUrl) {
    issues.push("No product image");
    return 0;
  }
  score += 30;
  strengths.push("Product has an image");

  const alt = product.imageAlt || "";
  if (alt.length >= 20 && alt.length <= 125) {
    score += 35;
    strengths.push("Image alt text is well-optimized");
  } else if (alt.length > 0 && alt.length < 20) {
    score += 15;
    issues.push("Image alt text is too short");
  } else if (alt.length > 125) {
    score += 20;
    issues.push("Image alt text is too long");
  } else {
    issues.push("Image alt text is missing");
  }

  const url = product.imageUrl || "";
  const filename = url.split("/").pop()?.split("?")[0] || "";
  const hasDescriptiveName = /[a-z].*[-_].*[a-z]/i.test(filename) && !/^(img|image|photo|picture|product|DSC|IMG_)\d*/i.test(filename);
  if (hasDescriptiveName) {
    score += 20;
    strengths.push("Image has descriptive filename");
  } else {
    score += 5;
    issues.push("Image filename is not descriptive");
  }

  if (/\.(webp|avif)(\?|$)/i.test(url)) {
    score += 15;
    strengths.push("Image uses modern format (WebP/AVIF)");
  } else {
    score += 5;
  }

  return Math.min(100, score);
}

function scoreHandleSeo(product: Product, issues: string[], strengths: string[]): number {
  const handle = product.handle || "";
  let score = 0;

  if (!handle) { issues.push("URL handle is missing"); return 0; }
  score += 20;

  if (/^[a-z0-9-]+$/.test(handle)) {
    score += 25;
    strengths.push("URL handle is SEO-friendly format");
  } else {
    score += 10;
    issues.push("Handle contains non-SEO-friendly characters");
  }

  if (handle.length <= 60) {
    score += 20;
  } else {
    score += 10;
    issues.push("URL handle is too long");
  }

  const handleWords = handle.split("-").filter(w => w.length > 2 && !STOP_WORDS.has(w));
  if (handleWords.length >= 2 && handleWords.length <= 6) {
    score += 20;
    strengths.push("URL handle has good keyword structure");
  } else if (handleWords.length > 6) {
    score += 10;
    issues.push("URL handle has too many words");
  }

  const titleWords = getWords(product.title || "").filter(w => !STOP_WORDS.has(w) && w.length > 3);
  const handleWordSet = new Set(handleWords);
  const overlap = titleWords.filter(w => handleWordSet.has(w)).length;
  if (titleWords.length > 0 && overlap / titleWords.length >= 0.3) {
    score += 15;
    strengths.push("URL handle matches title keywords");
  } else {
    score += 5;
  }

  return Math.min(100, score);
}

function scoreContentQuality(product: Product, issues: string[], strengths: string[]): number {
  let score = 0;

  if (product.vendor) { score += 20; strengths.push("Vendor/brand is set"); }
  else { issues.push("No vendor/brand specified"); }

  if (product.productType) { score += 20; strengths.push("Product type is set"); }
  else { issues.push("No product type specified"); }

  if (product.price && parseFloat(product.price) > 0) { score += 15; }
  if (product.sku) { score += 15; }
  if (product.status === "active") { score += 15; }
  if (product.compareAtPrice && parseFloat(product.compareAtPrice) > 0) { score += 15; }

  return Math.min(100, score);
}

export function analyzeKeywordDensity(products: Product[]): KeywordAnalysis[] {
  return products.map(product => {
    const desc = stripHtml(product.description || "");
    const descWords = getWords(desc);
    const titleWords = getWords(product.title || "").filter(w => !STOP_WORDS.has(w) && w.length > 2);
    const handleWords = (product.handle || "").split("-").filter(w => w.length > 2);

    const wordCount = descWords.length;
    const wordFreq = new Map<string, number>();

    for (const word of descWords) {
      if (!STOP_WORDS.has(word) && word.length > 2) {
        wordFreq.set(word, (wordFreq.get(word) || 0) + 1);
      }
    }

    const keywords = Array.from(wordFreq.entries())
      .map(([word, count]) => ({
        word,
        count,
        density: wordCount > 0 ? Math.round((count / wordCount) * 10000) / 100 : 0,
        inTitle: titleWords.includes(word),
        inDescription: true,
        inHandle: handleWords.includes(word),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);

    const topKeywords = keywords.slice(0, 5).map(k => k.word);
    const missingFromTitle = topKeywords.filter(k => !titleWords.includes(k));
    const keywordStuffing = keywords.filter(k => k.density > 3).map(k => k.word);

    let suggestedTitle: string | null = null;
    if (missingFromTitle.length > 0 && product.title) {
      const toAdd = missingFromTitle.slice(0, 2).map(w => w.charAt(0).toUpperCase() + w.slice(1));
      suggestedTitle = `${product.title} - ${toAdd.join(" ")}`;
      if (suggestedTitle.length > 70) suggestedTitle = `${product.title} ${toAdd[0]}`;
    }

    let keywordScore = 0;
    if (wordCount > 0) keywordScore += 20;
    if (wordCount >= 50) keywordScore += 15;
    if (keywordStuffing.length === 0) keywordScore += 20;
    if (missingFromTitle.length === 0) keywordScore += 25;
    const titleInDesc = titleWords.filter(w => keywords.some(k => k.word === w)).length;
    if (titleWords.length > 0 && titleInDesc / titleWords.length >= 0.5) keywordScore += 20;

    return {
      productId: product.id,
      title: product.title,
      handle: product.handle,
      keywords,
      titleKeywords: titleWords,
      topKeywords,
      missingFromTitle,
      keywordStuffing,
      wordCount,
      suggestedTitle,
      keywordScore: Math.min(100, keywordScore),
    };
  });
}

function jaccardSimilarity(a: string[], b: string[]): number {
  const setA = new Set(a);
  const setB = new Set(b);
  const intersection = a.filter(x => setB.has(x));
  const union = new Set(a.concat(b));
  return union.size === 0 ? 0 : intersection.length / union.size;
}

export function detectDuplicateContent(products: Product[]): DuplicateContentResult {
  const thinContent: DuplicateContentResult["thinContent"] = [];
  const supplierUrls: DuplicateContentResult["supplierUrls"] = [];

  const productTexts = products.map(p => {
    const plain = stripHtml(p.description || "");
    const words = getWords(plain).filter(w => !STOP_WORDS.has(w) && w.length > 2);
    return { product: p, plain, words, wordCount: getWords(plain).length };
  });

  for (const pt of productTexts) {
    if (pt.wordCount < 15 && pt.plain.length > 0) {
      thinContent.push({
        productId: pt.product.id,
        title: pt.product.title,
        wordCount: pt.wordCount,
        reason: "Very thin content - less than 15 meaningful words",
      });
    } else if (pt.wordCount === 0) {
      thinContent.push({
        productId: pt.product.id,
        title: pt.product.title,
        wordCount: 0,
        reason: "No description content",
      });
    }

    const urlRegex = /https?:\/\/[^\s<>"]+/gi;
    const urls = (pt.product.description || "").match(urlRegex) || [];
    const supplierFound: string[] = [];
    for (const url of urls) {
      const urlLower = url.toLowerCase();
      for (const domain of SUPPLIER_DOMAINS) {
        if (urlLower.includes(domain)) {
          supplierFound.push(url);
          break;
        }
      }
    }
    if (supplierFound.length > 0) {
      supplierUrls.push({
        productId: pt.product.id,
        title: pt.product.title,
        urls: supplierFound,
      });
    }
  }

  const groups: DuplicateContentResult["groups"] = [];
  const processed = new Set<number>();

  for (let i = 0; i < productTexts.length; i++) {
    if (processed.has(i) || productTexts[i].words.length < 5) continue;

    const group: DuplicateContentResult["groups"][0] = {
      similarity: 0,
      products: [],
    };

    for (let j = i + 1; j < productTexts.length; j++) {
      if (processed.has(j) || productTexts[j].words.length < 5) continue;

      const sim = jaccardSimilarity(productTexts[i].words, productTexts[j].words);
      if (sim > 0.7) {
        if (group.products.length === 0) {
          group.products.push({
            productId: productTexts[i].product.id,
            title: productTexts[i].product.title,
            descriptionPreview: productTexts[i].plain.substring(0, 150) + "...",
          });
        }
        group.products.push({
          productId: productTexts[j].product.id,
          title: productTexts[j].product.title,
          descriptionPreview: productTexts[j].plain.substring(0, 150) + "...",
        });
        group.similarity = Math.max(group.similarity, Math.round(sim * 100));
        processed.add(j);
      }
    }

    if (group.products.length > 1) {
      processed.add(i);
      groups.push(group);
    }
  }

  return { groups, thinContent, supplierUrls };
}

export function generateStructuredData(products: Product[], shopDomain: string): StructuredDataResult[] {
  return products.map(product => {
    const missingFields: string[] = [];

    if (!product.description) missingFields.push("description");
    if (!product.imageUrl) missingFields.push("image");
    if (!product.price) missingFields.push("price");
    if (!product.sku) missingFields.push("sku");
    if (!product.vendor) missingFields.push("brand");

    const jsonLd: any = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.title,
      url: `https://${shopDomain}/products/${product.handle || ""}`,
    };

    if (product.description) {
      jsonLd.description = stripHtml(product.description).substring(0, 5000);
    }
    if (product.imageUrl) {
      jsonLd.image = product.imageUrl;
    }
    if (product.sku) {
      jsonLd.sku = product.sku;
    }
    if (product.vendor) {
      jsonLd.brand = { "@type": "Brand", name: product.vendor };
    }
    if (product.price) {
      jsonLd.offers = {
        "@type": "Offer",
        price: product.price,
        priceCurrency: "USD",
        availability: (product.inventoryQuantity || 0) > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
        url: `https://${shopDomain}/products/${product.handle || ""}`,
      };
    }

    const totalFields = 6;
    const filledFields = totalFields - missingFields.length;
    const score = Math.round((filledFields / totalFields) * 100);

    return {
      productId: product.id,
      title: product.title,
      jsonLd,
      missingFields,
      score,
    };
  });
}

export function auditImages(products: Product[]): ImageAuditResult[] {
  const imageByProductId = new Map<string, string>();
  for (const p of products) {
    if (p.imageUrl && p.shopifyProductId) {
      if (!imageByProductId.has(p.shopifyProductId)) {
        imageByProductId.set(p.shopifyProductId, p.imageUrl);
      }
    }
  }

  return products.map(product => {
    const issues: string[] = [];
    const recommendations: string[] = [];
    let score = 0;

    let effectiveImageUrl = product.imageUrl;
    if (!effectiveImageUrl && product.shopifyProductId) {
      effectiveImageUrl = imageByProductId.get(product.shopifyProductId) || null;
    }

    const hasImage = !!effectiveImageUrl;
    const alt = product.imageAlt || "";
    const url = effectiveImageUrl || "";
    const filename = url.split("/").pop()?.split("?")[0] || "";

    if (!hasImage) {
      issues.push("No product image uploaded");
      recommendations.push("Upload at least one high-quality product image");
      return {
        productId: product.id, title: product.title, imageUrl: null,
        altText: null, score: 0, issues, recommendations,
        hasImage: false, altTextLength: 0, filenameOptimized: false,
        suggestedAltText: null, suggestedFilename: null,
      };
    }
    score += 25;

    if (alt.length === 0) {
      issues.push("Alt text is missing");
      recommendations.push("Add descriptive alt text (50-125 characters)");
    } else if (alt.length < 20) {
      score += 10;
      issues.push(`Alt text too short (${alt.length} chars)`);
      recommendations.push("Expand alt text to at least 50 characters");
    } else if (alt.length <= 125) {
      score += 30;
    } else {
      score += 20;
      issues.push(`Alt text too long (${alt.length} chars)`);
      recommendations.push("Keep alt text under 125 characters");
    }

    const genericNames = /^(img|image|photo|picture|product|DSC|IMG_|screenshot)\d*/i;
    const filenameOptimized = !genericNames.test(filename) && /[a-z].*[-_].*[a-z]/i.test(filename);
    if (filenameOptimized) {
      score += 20;
    } else {
      issues.push("Image filename is not SEO-friendly");
      recommendations.push("Use descriptive, keyword-rich filenames with hyphens");
    }

    if (/\.(webp|avif)(\?|$)/i.test(url)) {
      score += 15;
    } else if (/\.(jpg|jpeg|png)(\?|$)/i.test(url)) {
      score += 10;
      recommendations.push("Consider converting to WebP format for faster loading");
    }

    const titleWords = getWords(product.title || "").filter(w => !STOP_WORDS.has(w) && w.length > 3);
    const altWords = new Set(getWords(alt));
    const keywordMatch = titleWords.filter(w => altWords.has(w)).length;
    if (titleWords.length > 0 && keywordMatch / titleWords.length >= 0.3) {
      score += 10;
    } else if (alt.length > 0) {
      recommendations.push("Include product keywords in alt text");
    }

    const vendor = product.vendor ? ` by ${product.vendor}` : "";
    const pType = product.productType ? ` ${product.productType}` : "";
    const suggestedAltText = alt.length < 20
      ? `${product.title}${pType}${vendor} - Product Image`
      : null;

    const suggestedFilename = !filenameOptimized
      ? (product.handle || product.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-+/g, "-").substring(0, 50)) + "-product-image"
      : null;

    return {
      productId: product.id, title: product.title, imageUrl: product.imageUrl,
      altText: alt || null, score: Math.min(100, score), issues, recommendations,
      hasImage, altTextLength: alt.length, filenameOptimized,
      suggestedAltText, suggestedFilename,
    };
  });
}

export function detectStaleContent(products: Product[]): StaleContentResult {
  const now = new Date();
  const staleProducts: StaleContentResult["staleProducts"] = [];
  let totalQualityScore = 0;

  const KEY_SECTIONS = /\b(features?|specifications?|specs?|benefits?|details?|dimensions?|materials?|warranty|guarantee|includes?|package|compatible)\b/i;

  for (const product of products) {
    const desc = product.description || "";
    const plainText = stripHtml(desc);
    const wordCount = getWords(plainText).length;
    const hasHtmlStructure = /<(p|h[1-6]|ul|ol|li|strong|em|br|div|span|table)/i.test(desc);
    const hasKeySections = KEY_SECTIONS.test(plainText);

    const lastSync = product.lastSyncedAt ? new Date(product.lastSyncedAt) : null;
    const daysSinceSync = lastSync ? Math.floor((now.getTime() - lastSync.getTime()) / (1000 * 60 * 60 * 24)) : 999;

    let qualityScore = 0;
    if (wordCount >= 200) qualityScore += 40;
    else if (wordCount >= 100) qualityScore += 25;
    else if (wordCount >= 50) qualityScore += 10;
    if (hasHtmlStructure) qualityScore += 30;
    if (hasKeySections) qualityScore += 30;

    totalQualityScore += qualityScore;

    let severity: "critical" | "warning" | "info";
    let isStale = false;

    if (wordCount < 50 || !plainText.trim()) {
      severity = "critical";
      isStale = true;
    } else if (wordCount < 100 || !hasHtmlStructure) {
      severity = "warning";
      isStale = true;
    } else if (wordCount < 200 || !hasKeySections) {
      severity = "info";
      isStale = true;
    } else if (daysSinceSync > 90) {
      severity = "warning";
      isStale = true;
    } else {
      severity = "info";
    }

    if (isStale) {
      staleProducts.push({
        productId: product.id,
        title: product.title,
        lastSyncedAt: lastSync?.toISOString() || null,
        daysSinceUpdate: daysSinceSync,
        severity,
      });
    }
  }

  const sortedStale = staleProducts.sort((a, b) => {
    const severityOrder = { critical: 0, warning: 1, info: 2 };
    return severityOrder[a.severity] - severityOrder[b.severity] || b.daysSinceUpdate - a.daysSinceUpdate;
  });

  const averageQuality = products.length > 0 ? Math.round(totalQualityScore / products.length) : 0;

  return {
    staleProducts: sortedStale,
    freshCount: products.length - staleProducts.length,
    staleCount: staleProducts.length,
    averageAge: averageQuality,
  };
}

export function auditLinks(products: Product[]): { results: LinkAuditResult[]; productsWithoutLinks: number; productsWithEmptyDescriptions: number; totalProducts: number } {
  const results: LinkAuditResult[] = [];
  let productsWithoutLinks = 0;
  let productsWithEmptyDescriptions = 0;

  for (const product of products) {
    const desc = product.description || "";
    const plainText = stripHtml(desc).trim();

    if (!plainText) {
      productsWithEmptyDescriptions++;
      results.push({ productId: product.id, title: product.title, externalLinks: [], issues: ["Product has no description"] });
      continue;
    }

    const linkRegex = /<a\s[^>]*href\s*=\s*["']([^"']+)["'][^>]*>(.*?)<\/a>/gi;
    const plainUrlRegex = /https?:\/\/[^\s<>"]+/gi;

    const externalLinks: LinkAuditResult["externalLinks"] = [];
    const issues: string[] = [];

    let match;
    while ((match = linkRegex.exec(desc)) !== null) {
      const url = match[1];
      const fullTag = match[0];
      try {
        const domain = new URL(url).hostname.replace("www.", "");
        const hasNofollow = /rel\s*=\s*["'][^"']*nofollow/i.test(fullTag);
        const hasSponsored = /rel\s*=\s*["'][^"']*sponsored/i.test(fullTag);
        const isSupplierUrl = SUPPLIER_DOMAINS.some(d => domain.includes(d));

        externalLinks.push({ url, hasNofollow, hasSponsored, isSupplierUrl, domain });

        if (isSupplierUrl) {
          issues.push(`Supplier URL detected: ${domain}`);
        }
        if (!hasNofollow && !hasSponsored) {
          issues.push(`External link to ${domain} missing rel="nofollow"`);
        }
      } catch {}
    }

    const plainUrls = desc.match(plainUrlRegex) || [];
    for (const url of plainUrls) {
      if (externalLinks.some(l => l.url === url)) continue;
      try {
        const domain = new URL(url).hostname.replace("www.", "");
        const isSupplierUrl = SUPPLIER_DOMAINS.some(d => domain.includes(d));
        if (isSupplierUrl) {
          externalLinks.push({ url, hasNofollow: false, hasSponsored: false, isSupplierUrl, domain });
          issues.push(`Raw supplier URL in description: ${domain}`);
        }
      } catch {}
    }

    if (externalLinks.length === 0) {
      productsWithoutLinks++;
    }

    results.push({ productId: product.id, title: product.title, externalLinks, issues });
  }

  return { results, productsWithoutLinks, productsWithEmptyDescriptions, totalProducts: products.length };
}

export interface InterlinkSuggestion {
  productId: string;
  title: string;
  imageUrl: string | null;
  productType: string | null;
  vendor: string | null;
  relatedProducts: Array<{
    productId: string;
    title: string;
    imageUrl: string | null;
    handle: string | null;
    strength: number;
    reasons: string[];
  }>;
  linkCount: number;
}

export interface InterlinkingResult {
  suggestions: InterlinkSuggestion[];
  summary: {
    totalProducts: number;
    productsWithLinks: number;
    totalSuggestions: number;
    averageConnections: number;
    clusters: Array<{
      name: string;
      count: number;
      productIds: string[];
    }>;
  };
}

export function analyzeInterlinking(products: Product[]): InterlinkingResult {
  const suggestions: InterlinkSuggestion[] = [];

  const productKeywords = products.map(p => {
    const desc = stripHtml(p.description || "");
    const titleWords = getWords(p.title || "").filter(w => !STOP_WORDS.has(w) && w.length > 2);
    const descWords = getWords(desc).filter(w => !STOP_WORDS.has(w) && w.length > 2);
    const handleWords = (p.handle || "").split("-").filter(w => w.length > 2);
    const allKeywords = new Set([...titleWords, ...descWords.slice(0, 50), ...handleWords]);
    return {
      product: p,
      titleWords,
      keywords: allKeywords,
      type: (p.productType || "").toLowerCase().trim(),
      vendor: (p.vendor || "").toLowerCase().trim(),
    };
  });

  for (let i = 0; i < productKeywords.length; i++) {
    const source = productKeywords[i];
    const related: InterlinkSuggestion["relatedProducts"] = [];

    for (let j = 0; j < productKeywords.length; j++) {
      if (i === j) continue;
      const target = productKeywords[j];

      let strength = 0;
      const reasons: string[] = [];

      if (source.type && target.type && source.type === target.type) {
        strength += 30;
        reasons.push(`Same product type: ${source.product.productType}`);
      }

      if (source.vendor && target.vendor && source.vendor === target.vendor) {
        strength += 20;
        reasons.push(`Same vendor: ${source.product.vendor}`);
      }

      const srcTitle = source.titleWords;
      const tgtTitle = target.titleWords;
      if (srcTitle.length > 0 && tgtTitle.length > 0) {
        const shared = srcTitle.filter(w => tgtTitle.includes(w));
        if (shared.length > 0) {
          const overlap = shared.length / Math.min(srcTitle.length, tgtTitle.length);
          const bonus = Math.round(overlap * 25);
          strength += bonus;
          if (shared.length >= 2) {
            reasons.push(`Shared title keywords: ${shared.slice(0, 3).join(", ")}`);
          }
        }
      }

      if (source.keywords.size > 0 && target.keywords.size > 0) {
        const srcArr = Array.from(source.keywords);
        const tgtArr = Array.from(target.keywords);
        const intersection = srcArr.filter(w => target.keywords.has(w));
        const union = new Set(srcArr.concat(tgtArr));
        const sim = union.size > 0 ? intersection.length / union.size : 0;
        if (sim > 0.1) {
          const bonus = Math.round(sim * 25);
          strength += bonus;
          if (sim > 0.2) {
            reasons.push(`${intersection.length} shared keywords (${Math.round(sim * 100)}% overlap)`);
          }
        }
      }

      const srcPrice = parseFloat(source.product.price || "0");
      const tgtPrice = parseFloat(target.product.price || "0");
      if (srcPrice > 0 && tgtPrice > 0) {
        const ratio = Math.min(srcPrice, tgtPrice) / Math.max(srcPrice, tgtPrice);
        if (ratio > 0.5 && ratio < 1) {
          strength += 5;
          reasons.push("Similar price range");
        }
      }

      if (strength >= 25 && reasons.length > 0) {
        related.push({
          productId: target.product.id,
          title: target.product.title,
          imageUrl: target.product.imageUrl,
          handle: target.product.handle,
          strength: Math.min(100, strength),
          reasons,
        });
      }
    }

    related.sort((a, b) => b.strength - a.strength);
    const topRelated = related.slice(0, 10);

    suggestions.push({
      productId: source.product.id,
      title: source.product.title,
      imageUrl: source.product.imageUrl,
      productType: source.product.productType,
      vendor: source.product.vendor,
      relatedProducts: topRelated,
      linkCount: topRelated.length,
    });
  }

  suggestions.sort((a, b) => b.linkCount - a.linkCount);

  const clusterMap = new Map<string, string[]>();
  for (const pk of productKeywords) {
    const key = pk.type || "uncategorized";
    if (!clusterMap.has(key)) clusterMap.set(key, []);
    clusterMap.get(key)!.push(pk.product.id);
  }
  const clusters = Array.from(clusterMap.entries())
    .map(([name, productIds]) => ({ name: name || "Uncategorized", count: productIds.length, productIds }))
    .filter(c => c.count > 1)
    .sort((a, b) => b.count - a.count);

  const productsWithLinks = suggestions.filter(s => s.linkCount > 0).length;
  const totalSuggestions = suggestions.reduce((sum, s) => sum + s.linkCount, 0);

  return {
    suggestions,
    summary: {
      totalProducts: products.length,
      productsWithLinks,
      totalSuggestions,
      averageConnections: products.length > 0 ? Math.round((totalSuggestions / products.length) * 10) / 10 : 0,
      clusters,
    },
  };
}

export function generateCsvExport(
  scores: ProductSeoScore[],
  products: Product[]
): string {
  const headers = [
    "Product ID", "Title", "SEO Grade", "SEO Score",
    "Title Score", "Description Score", "Image Score", "Handle Score", "Content Quality",
    "Handle", "Status", "Vendor", "Product Type", "Price",
    "Has Image", "Alt Text", "Issues Count", "Top Issues"
  ];

  const rows = scores.map(score => {
    const product = products.find(p => p.id === score.productId);
    return [
      score.shopifyProductId,
      `"${(score.title || "").replace(/"/g, '""')}"`,
      score.grade,
      score.overallScore,
      score.breakdown.titleScore,
      score.breakdown.descriptionScore,
      score.breakdown.imageScore,
      score.breakdown.handleScore,
      score.breakdown.contentQuality,
      product?.handle || "",
      product?.status || "",
      `"${(product?.vendor || "").replace(/"/g, '""')}"`,
      `"${(product?.productType || "").replace(/"/g, '""')}"`,
      product?.price || "",
      product?.imageUrl ? "Yes" : "No",
      `"${(product?.imageAlt || "").replace(/"/g, '""')}"`,
      score.issues.length,
      `"${score.issues.slice(0, 3).join("; ").replace(/"/g, '""')}"`,
    ].join(",");
  });

  return [headers.join(","), ...rows].join("\n");
}
