import { Product } from "@shared/schema";
import { getAiClient, generateCompletion, setAiSettings } from "../ai-seo";
import { AiProviderSettings } from "@shared/settings-defaults";
import { ScoreIssue, ScoreMetrics } from "./scoring";
import { SEO_RULES, stripHtml, getWords, getContentWords } from "./rules";

export interface SeoWriterInput {
  product: Product;
  issues: ScoreIssue[];
  metrics: ScoreMetrics;
  currentScore: number;
  attemptNumber: number;
}

export interface SeoWriterOutput {
  title: string;
  description: string;
  handle: string;
  imageAlt?: string;
  productType?: string;
}

export async function generateSeoFields(
  input: SeoWriterInput,
  aiSettings?: AiProviderSettings
): Promise<SeoWriterOutput> {
  if (aiSettings) setAiSettings(aiSettings);
  const client = getAiClient(aiSettings);

  const { product, issues, metrics } = input;
  const currentDesc = stripHtml(product.description || "");
  const currentTitle = product.title || "";

  const issueList = issues
    .map((i) => `- [${i.severity}] ${i.code}: ${i.message} (field: ${i.field}, current: ${i.current}, expected: ${i.expected})`)
    .join("\n");

  const needsImageAlt = issues.some(i => i.code === "MISSING_IMAGE_ALT");
  const needsProductType = issues.some(i => i.code === "MISSING_PRODUCT_TYPE");
  const needsTitleFix = issues.some(i => i.code === "TITLE_TOO_LONG" || i.code === "TITLE_TOO_SHORT" || i.code === "TITLE_TOO_MANY_WORDS");

  const extraKeys = [];
  if (needsImageAlt) extraKeys.push('"imageAlt": "descriptive alt text for the product image (30-80 chars)"');
  if (needsProductType) extraKeys.push('"productType": "specific product category (e.g. Wireless Speaker, Digital Watch)"');

  const systemPrompt = `You are an SEO optimization engine. You MUST output ONLY valid JSON with these keys: title, description, handle${needsImageAlt ? ', imageAlt' : ''}${needsProductType ? ', productType' : ''}.

RULES:
- Output JSON only, no markdown, no explanation, no extra keys
- Use the issue list below as your ONLY to-do list
- Keep claims factual and generic (no medical claims, no guarantees)
- Do not stuff keywords - each keyword should appear naturally
- Title MUST be ${SEO_RULES.TITLE_MIN}-${SEO_RULES.TITLE_MAX} characters and max 10 words
- Description MUST be HTML-formatted with <h2>, <h3>, <p>, <ul><li> tags
- Description MUST be ${SEO_RULES.MIN_WORDS}-${SEO_RULES.MAX_WORDS} words
- Handle MUST be lowercase, hyphenated, max ${SEO_RULES.HANDLE_MAX} chars, only [a-z0-9-]
- The top 5 most frequent content keywords from the description MUST ALL appear in the title
- No single keyword should exceed ${SEO_RULES.KEYWORD_STUFFING_THRESHOLD}% density in description
- At least 50% of title content words must appear in the description${needsImageAlt ? '\n- imageAlt MUST be 30-80 chars, descriptive of what the product image shows' : ''}${needsProductType ? '\n- productType should be a specific category name (not "Unknown" or empty)' : ''}`;

  const userPrompt = `PRODUCT:
Title: "${currentTitle}"
Type: ${product.productType || "Unknown"}
Vendor: ${product.vendor || "Unknown"}
Current handle: "${product.handle || ""}"
Current description (first 800 chars): ${currentDesc.substring(0, 800)}
${product.imageUrl ? `Image URL: ${product.imageUrl}` : ''}

CURRENT SCORE: ${input.currentScore}/100
ATTEMPT: ${input.attemptNumber} of ${SEO_RULES.MAX_ATTEMPTS}

ISSUES TO FIX:
${issueList || "No specific issues - optimize for score 100"}

METRICS:
- Title length: ${metrics.titleLength} chars
- Word count: ${metrics.wordCount}
- Top keywords: ${metrics.topKeywords.join(", ")}
- Missing from title: ${metrics.missingTitleKeywords.join(", ") || "none"}
- Stuffing keywords: ${metrics.stuffingKeywords.join(", ") || "none"}
- Title/desc overlap: ${Math.round(metrics.titleDescOverlapRatio * 100)}%

CRITICAL REQUIREMENTS:
1. The title MUST contain ALL of these top keywords: ${metrics.topKeywords.join(", ")}
2. Title must be ${SEO_RULES.TITLE_MIN}-${SEO_RULES.TITLE_MAX} chars AND max 10 words
3. Description must have ${SEO_RULES.MIN_WORDS}+ words with no keyword over ${SEO_RULES.KEYWORD_STUFFING_THRESHOLD}% density
4. At least 50% of title keywords must appear in the description
${needsTitleFix ? '5. SHORTEN the title to fit within 30-60 chars and max 10 words - remove unnecessary words like brand variants, model suffixes, or location info' : ''}

Output JSON: {"title": "...", "description": "<html>...</html>", "handle": "..."${needsImageAlt ? ', "imageAlt": "..."' : ''}${needsProductType ? ', "productType": "..."' : ''}}`;

  const raw = await generateCompletion(client, systemPrompt, userPrompt, 2000);

  let parsed: any;
  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found");
    parsed = JSON.parse(jsonMatch[0]);
  } catch {
    return {
      title: currentTitle,
      description: product.description || "",
      handle: product.handle || "",
    };
  }

  let title = (parsed.title || currentTitle).replace(/^["']|["']$/g, "").trim();
  let description = (parsed.description || product.description || "")
    .replace(/^```html\n?/i, "")
    .replace(/\n?```$/i, "");
  let handle = (parsed.handle || product.handle || "")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  title = postProcessTitle(title, product, metrics);
  handle = postProcessHandle(handle, product);
  description = postProcessDescription(description, title, metrics);

  const result: SeoWriterOutput = { title, description, handle };

  if (parsed.imageAlt && typeof parsed.imageAlt === "string") {
    result.imageAlt = parsed.imageAlt.trim().substring(0, 125);
  }

  if (parsed.productType && typeof parsed.productType === "string") {
    const pt = parsed.productType.trim();
    if (pt && pt.toLowerCase() !== "unknown" && pt.toLowerCase() !== "none") {
      result.productType = pt;
    }
  }

  return result;
}

function postProcessTitle(
  title: string,
  product: Product,
  metrics: ScoreMetrics
): string {
  if (title.length > SEO_RULES.TITLE_MAX) {
    const truncated = title.substring(0, SEO_RULES.TITLE_MAX - 3).replace(/\s+\S*$/, "");
    title = truncated.length >= SEO_RULES.TITLE_MIN ? truncated : title.substring(0, SEO_RULES.TITLE_MAX);
  }

  if (title.length < SEO_RULES.TITLE_MIN) {
    const vendor = product.vendor || "";
    const productType = product.productType || "";
    if (vendor && !title.toLowerCase().includes(vendor.toLowerCase())) {
      title = `${title} - ${vendor}`;
    }
    if (title.length < SEO_RULES.TITLE_MIN && productType && !title.toLowerCase().includes(productType.toLowerCase())) {
      title = `${title} | ${productType}`;
    }
  }

  const titleWords = getContentWords(title);
  const topKws = metrics.topKeywords;
  const missing = topKws.filter((kw) => !titleWords.includes(kw.toLowerCase()));

  for (const kw of missing) {
    const cap = kw.charAt(0).toUpperCase() + kw.slice(1);
    if (title.length + 1 + cap.length <= SEO_RULES.TITLE_MAX) {
      title = `${title} ${cap}`;
    } else if (title.length > SEO_RULES.TITLE_MIN + 5) {
      const words = title.split(/\s+/);
      const removable = words.filter(
        (w, idx) =>
          idx > 0 &&
          !topKws.some((tk) => w.toLowerCase().replace(/[^a-z0-9]/g, "") === tk.toLowerCase())
      );
      if (removable.length > 0) {
        const removeWord = removable[removable.length - 1];
        const removeIdx = words.lastIndexOf(removeWord);
        words.splice(removeIdx, 1);
        const shortened = words.join(" ");
        if (shortened.length + 1 + cap.length <= SEO_RULES.TITLE_MAX && shortened.length >= SEO_RULES.TITLE_MIN - 10) {
          title = `${shortened} ${cap}`;
        }
      }
    }
  }

  if (title.length > SEO_RULES.TITLE_MAX) {
    title = title.substring(0, SEO_RULES.TITLE_MAX);
  }

  return title;
}

function postProcessHandle(handle: string, product: Product): string {
  handle = handle
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .substring(0, SEO_RULES.HANDLE_MAX);

  const handleWords = handle.split("-").filter((w) => w.length > 0);
  const hasRandomChars = /[0-9]{5,}|[a-f0-9]{8,}/i.test(handle);

  if (!handle || /^\d+$/.test(handle) || handleWords.length > 5 || hasRandomChars) {
    const titleHandle = (product.title || "product")
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
    const titleWords = titleHandle.split("-").filter((w) => w.length > 0);
    return titleWords.slice(0, 5).join("-").substring(0, SEO_RULES.HANDLE_MAX) || "product";
  }

  return handle;
}

function postProcessDescription(
  description: string,
  title: string,
  metrics: ScoreMetrics
): string {
  const plainText = stripHtml(description);
  const words = getWords(plainText);

  if (words.length < SEO_RULES.MIN_WORDS && description.length > 20) {
    return description;
  }

  const contentWords = words.filter((w) => w.length > 2 && !new Set(["the", "and", "for", "with", "this", "that", "from", "are", "was"]).has(w));
  const wordFreq = new Map<string, number>();
  for (const w of contentWords) {
    wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  }

  let hasStuffing = false;
  wordFreq.forEach((count, word) => {
    const density = (count / words.length) * 100;
    if (density > SEO_RULES.KEYWORD_STUFFING_THRESHOLD) {
      hasStuffing = true;
    }
  });

  if (hasStuffing) {
    return description;
  }

  return description;
}
