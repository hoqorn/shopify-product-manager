import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import { Product, SeoIssue } from "@shared/schema";
import { AiProvider, AiProviderSettings, defaultAiProvider } from "@shared/settings-defaults";

interface AiClient {
  provider: AiProvider;
  openai?: OpenAI;
  gemini?: GoogleGenAI;
  anthropic?: Anthropic;
  model: string;
}

const DEFAULT_MODELS: Record<AiProvider, string> = {
  default: "gpt-4o-mini",
  openai: "gpt-4o-mini",
  gemini: "gemini-2.5-flash",
  grok: "x-ai/grok-3-mini-beta",
  anthropic: "claude-haiku-4-5",
};


export function getAiClient(settings?: AiProviderSettings): AiClient {
  const provider = settings?.provider || defaultAiProvider.provider;
  const model = settings?.model || DEFAULT_MODELS[provider];

  switch (provider) {
    case "anthropic":
      if (!process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY) {
        throw new Error("Anthropic API key is not configured");
      }
      return {
        provider,
        anthropic: new Anthropic({
          apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
          baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
        }),
        model,
      };

    case "gemini":
      if (!process.env.AI_INTEGRATIONS_GEMINI_API_KEY) {
        throw new Error("Gemini API key is not configured");
      }
      return {
        provider,
        gemini: new GoogleGenAI({ apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY }),
        model,
      };
    
    case "grok":
      if (!process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY) {
        throw new Error("OpenRouter API key is not configured for Grok");
      }
      return {
        provider,
        openai: new OpenAI({
          apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY,
          baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL,
        }),
        model,
      };
    
    case "openai":
    case "default":
    default:
      if (!process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
        throw new Error("OpenAI API key is not configured");
      }
      return {
        provider: "openai",
        openai: new OpenAI({
          apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
          baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
        }),
        model,
      };
  }
}

export async function generateCompletion(
  client: AiClient,
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number = 100
): Promise<string> {
  if (client.anthropic) {
    const response = await client.anthropic.messages.create({
      model: client.model,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [
        { role: "user", content: userPrompt },
      ],
    });
    const content = response.content[0];
    return content.type === "text" ? content.text.trim() : "";
  } else if (client.gemini) {
    const response = await client.gemini.models.generateContent({
      model: client.model,
      contents: [{ role: "user", parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
      config: { maxOutputTokens: maxTokens, temperature: 0.7 },
    });
    return response.text?.trim() || "";
  } else if (client.openai) {
    const response = await client.openai.chat.completions.create({
      model: client.model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: maxTokens,
      temperature: 0.7,
    });
    return response.choices[0]?.message?.content?.trim() || "";
  }
  throw new Error("No AI client configured");
}

let currentAiSettings: AiProviderSettings | undefined;

export function setAiSettings(settings: AiProviderSettings) {
  currentAiSettings = settings;
}

export function getAiProviderName(): string {
  const provider = currentAiSettings?.provider || "default";
  const names: Record<AiProvider, string> = {
    default: "OpenAI (Default)",
    openai: "ChatGPT",
    gemini: "Google Gemini",
    grok: "Grok (xAI)",
    anthropic: "Claude (Anthropic)",
  };
  return names[provider];
}

export interface SeoFix {
  issueId: string;
  issueType: string;
  productId: string;
  productTitle: string;
  suggestion: string;
  field: "title" | "description" | "handle" | "imageAlt" | "imageFilename";
}

function getWords(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(w => w.length > 0);
}

function titleContainsKeyword(title: string, keyword: string): boolean {
  const titleWords = getWords(title);
  return titleWords.includes(keyword.toLowerCase());
}

export async function generateTitleFix(product: Product, requiredKeywords?: string[]): Promise<string> {
  const client = getAiClient(currentAiSettings);
  
  const hasKeywords = requiredKeywords && requiredKeywords.length > 0;
  
  const keywordInstruction = hasKeywords
    ? `\n- CRITICAL: The title MUST contain ALL of these words: ${requiredKeywords!.join(", ")}\n- Rephrase or shorten other parts of the title to make room for these keywords\n- These keywords are the most important words from the product description and MUST appear in the title`
    : "";
  
  const systemPrompt = `You are an SEO expert. Generate an optimized product title that is:
- STRICTLY between 30-60 characters (this is critical - count carefully)${keywordInstruction}
- Clear and descriptive
- Compelling for customers
- Do NOT exceed 60 characters under any circumstances
Only respond with the new title, nothing else.`;

  const keywordContext = hasKeywords
    ? `\n\nCRITICAL REQUIREMENT: The title MUST contain ALL of these words: ${requiredKeywords!.join(", ")}
You may shorten or rephrase other parts to fit them. Each word listed above must appear as a separate word in the title.`
    : "";

  const userPrompt = `Current product title: "${product.title}"
Product type: ${product.productType || "Unknown"}
Vendor: ${product.vendor || "Unknown"}
Description snippet: ${(product.description || "").replace(/<[^>]*>/g, "").substring(0, 200)}${keywordContext}

Generate an SEO-optimized title (MUST be 30-60 characters):`;

  let result = await generateCompletion(client, systemPrompt, userPrompt, 100);
  result = result.replace(/^["']|["']$/g, '').trim();
  
  if (!result) result = product.title || "";
  
  if (result.length > 60) {
    const truncated = result.substring(0, 57).replace(/\s+\S*$/, '');
    result = truncated.length >= 30 ? truncated : result.substring(0, 60);
  }
  
  if (result.length < 30) {
    const original = product.title || "";
    if (original.length >= 30 && original.length <= 60) {
      result = original;
    } else if (original.length > 60) {
      const trimmed = original.substring(0, 57).replace(/\s+\S*$/, '');
      result = trimmed.length >= 30 ? trimmed : original.substring(0, 60);
    } else {
      const vendor = product.vendor || "";
      const productType = product.productType || "";
      let padded = result;
      if (vendor && !padded.toLowerCase().includes(vendor.toLowerCase())) {
        padded = `${padded} - ${vendor}`;
      }
      if (padded.length < 30 && productType && !padded.toLowerCase().includes(productType.toLowerCase())) {
        padded = `${padded} | ${productType}`;
      }
      if (padded.length >= 30) {
        result = padded.length > 60 ? padded.substring(0, 60) : padded;
      }
    }
  }
  
  if (hasKeywords) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const stillMissing = requiredKeywords!.filter(kw => !titleContainsKeyword(result, kw));
      if (stillMissing.length === 0) break;

      if (attempt === 0) {
        for (const keyword of stillMissing) {
          if (result.length + 1 + keyword.length <= 60) {
            result = `${result} ${keyword.charAt(0).toUpperCase() + keyword.slice(1)}`;
          }
        }
      }

      const remaining = requiredKeywords!.filter(kw => !titleContainsKeyword(result, kw));
      if (remaining.length === 0) break;

      const retryPrompt = `Rewrite this product title to include ALL of these missing words: ${remaining.join(", ")}

Current title: "${result}"
Product: ${product.title}

Rules:
- The result MUST be 30-60 characters
- MUST include every one of these words: ${remaining.join(", ")}
- Remove or shorten less important words to make room
- Each required word must appear as a standalone word
- Only respond with the title, nothing else`;

      let retry = await generateCompletion(client, "You rewrite product titles to include specific required keywords. Only output the title.", retryPrompt, 100);
      retry = retry.replace(/^["']|["']$/g, '').trim();

      if (retry) {
        if (retry.length > 60) {
          retry = retry.substring(0, 57).replace(/\s+\S*$/, '') || retry.substring(0, 60);
        }
        const retryMissing = remaining.filter(kw => !titleContainsKeyword(retry, kw));
        if (retryMissing.length < remaining.length && retry.length >= 25) {
          result = retry;
        }
      }
    }

    const finalMissing = requiredKeywords!.filter(kw => !titleContainsKeyword(result, kw));
    if (finalMissing.length > 0) {
      for (const kw of finalMissing) {
        const capitalized = kw.charAt(0).toUpperCase() + kw.slice(1);
        if (result.length + 1 + capitalized.length <= 60) {
          result = `${result} ${capitalized}`;
        } else if (result.length > 30) {
          const words = result.split(/\s+/);
          const nonKeywordWords = words.filter((w, idx) => {
            const wLower = w.toLowerCase().replace(/[^a-z0-9]/g, "");
            return !requiredKeywords!.some(rk => wLower === rk.toLowerCase()) && idx > 0;
          });
          if (nonKeywordWords.length > 0) {
            const removeWord = nonKeywordWords[nonKeywordWords.length - 1];
            const removeIdx = words.lastIndexOf(removeWord);
            words.splice(removeIdx, 1);
            const shortened = words.join(" ");
            if (shortened.length + 1 + capitalized.length <= 60 && shortened.length >= 25) {
              result = `${shortened} ${capitalized}`;
            }
          }
        }
      }
    }
  }
  
  return result;
}

export async function generateDescriptionFix(product: Product): Promise<string> {
  const client = getAiClient(currentAiSettings);
  
  const systemPrompt = `You are an SEO expert. Generate an optimized meta description that is:
- Between 140-155 characters
- Includes a call to action
- Contains relevant keywords
- Compelling and informative
Only respond with the new meta description, nothing else.`;

  const userPrompt = `Product title: "${product.title}"
Product type: ${product.productType || "Unknown"}
Vendor: ${product.vendor || "Unknown"}
Current description: ${(product.description || "").replace(/<[^>]*>/g, "").substring(0, 300)}

Generate an SEO-optimized meta description:`;

  return await generateCompletion(client, systemPrompt, userPrompt, 200);
}

export async function generateKeywordOptimizedDescription(product: Product): Promise<string> {
  const client = getAiClient(currentAiSettings);
  const currentDesc = (product.description || "").replace(/<[^>]*>/g, "");
  
  const systemPrompt = `You are a professional e-commerce copywriter and SEO expert. Create a professionally formatted, keyword-optimized product description.

FORMATTING REQUIREMENTS:
- Use HTML formatting for structure
- Start with a compelling headline using <h2> tag
- Use <p> tags for paragraphs
- Include a <h3>Key Features</h3> section with <ul><li> bullet points
- Add a <h3>Why Choose This Product?</h3> section with benefits
- End with a brief <h3>Specifications</h3> if applicable

SEO REQUIREMENTS:
- Identify 3-5 primary keywords from the product title
- Achieve 1-2% keyword density naturally throughout
- Use semantic variations (synonyms, related terms)
- Include keywords in headings where natural
- Write 200-350 words total

WRITING STYLE:
- Professional yet engaging tone
- Focus on customer benefits
- Clear, scannable content
- Persuasive call-to-action phrases
- No fluff or repetitive content

Only respond with the HTML-formatted description. Do NOT include markdown code fences like \`\`\`html or \`\`\`. Just output the raw HTML directly.`;

  const userPrompt = `Product title: "${product.title}"
Product type: ${product.productType || "Unknown"}
Vendor: ${product.vendor || "Unknown"}
Current description context: ${currentDesc.substring(0, 800)}

Generate a professionally formatted, keyword-optimized product description:`;

  let result = await generateCompletion(client, systemPrompt, userPrompt, 1000);
  result = result.replace(/^```html\n?/i, '').replace(/\n?```$/i, '');
  return result || currentDesc;
}

export async function generateDestuffedDescription(
  product: Product,
  stuffedKeywords: string[]
): Promise<string> {
  const client = getAiClient(currentAiSettings);
  const currentDesc = (product.description || "").replace(/<[^>]*>/g, "");
  
  const systemPrompt = `You are a professional e-commerce copywriter and SEO expert. Rewrite a product description to fix keyword stuffing issues.

CRITICAL TASK:
These keywords appear TOO MANY times and must be REDUCED: ${stuffedKeywords.join(", ")}
- Each keyword should appear at MOST 2% density (roughly 4-5 times per 250 words)
- Replace some occurrences with synonyms, pronouns ("it", "this product"), or rephrase sentences
- Do NOT remove the keywords entirely - just reduce repetition

FORMATTING REQUIREMENTS:
- Keep the same HTML structure (h2, h3, p, ul, li tags)
- Maintain all existing sections (features, benefits, specifications)
- Keep the overall meaning and selling points intact

SEO REQUIREMENTS:
- Keep keyword density between 1-2% for all keywords
- Use natural synonyms and variations instead of repeating the same word
- Write 200-300 words total

Only respond with the HTML-formatted description. Do NOT include markdown code fences.`;

  const originalHtml = product.description || "";
  const userPrompt = `Product title: "${product.title}"
Stuffed keywords to reduce: ${stuffedKeywords.join(", ")}
Current description (HTML):
${originalHtml.substring(0, 2000)}

Rewrite this description to reduce keyword stuffing while keeping the same HTML structure and selling points:`;

  for (let attempt = 0; attempt < 3; attempt++) {
    let result = await generateCompletion(client, systemPrompt, userPrompt, 1000);
    result = result.replace(/^```html\n?/i, '').replace(/\n?```$/i, '');
    
    if (!result || result.length < 50) continue;
    
    const plainText = result.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    const words = plainText.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    const totalWords = words.length;
    
    if (totalWords < 30) continue;
    
    let stillStuffed = false;
    for (const kw of stuffedKeywords) {
      const count = words.filter(w => w === kw.toLowerCase() || w.includes(kw.toLowerCase())).length;
      const density = (count / totalWords) * 100;
      if (density > 3) {
        stillStuffed = true;
        break;
      }
    }
    
    if (!stillStuffed) return result;
  }
  
  return product.description || "";
}

export async function generateFieldFix(
  product: Product,
  field: "title" | "description" | "handle" | "imageAlt" | "imageFilename",
  optimizeKeywords: boolean = false,
  requiredTitleKeywords?: string[]
): Promise<string> {
  switch (field) {
    case "title":
      return generateTitleFix(product, requiredTitleKeywords);
    case "description":
      return optimizeKeywords 
        ? generateKeywordOptimizedDescription(product)
        : generateDescriptionFix(product);
    case "handle":
      return generateHandleFix(product);
    case "imageAlt":
      return generateImageAltFix(product);
    case "imageFilename":
      return generateImageFilenameFix(product);
    default:
      throw new Error(`Unknown field: ${field}`);
  }
}

export async function generateImageAltFix(product: Product): Promise<string> {
  const client = getAiClient(currentAiSettings);
  
  const systemPrompt = `You are an SEO expert. Generate short, keyword-focused image alt text that:
- Is SHORT: 30-50 characters maximum
- Contains 2-4 key product keywords
- Is descriptive but concise (e.g., "Black wireless bluetooth speaker" or "Women's high waist yoga pants")
- Does NOT start with "Image of" or "Picture of"
- No filler words, just essential keywords
Only respond with the alt text, nothing else. No quotes.`;

  const userPrompt = `Product title: "${product.title}"
Product type: ${product.productType || "Unknown"}
Vendor: ${product.vendor || "Unknown"}
Current alt text: "${product.imageAlt || "None"}"

Generate SEO-optimized alt text for this product's main image:`;

  const result = await generateCompletion(client, systemPrompt, userPrompt, 100);
  return result.replace(/^["']|["']$/g, '') || product.title;
}

export async function generateImageFilenameFix(product: Product): Promise<string> {
  const client = getAiClient(currentAiSettings);
  
  const systemPrompt = `You are an SEO expert. Generate an SEO-friendly image filename that:
- Uses only lowercase letters, numbers, and hyphens
- Is concise but descriptive (under 60 characters, not including extension)
- Contains relevant keywords from the product
- Describes what the image shows
- Uses hyphens to separate words (not underscores or spaces)
- Does NOT include file extension
Only respond with the filename, nothing else. No quotes, no extension.`;

  const userPrompt = `Product title: "${product.title}"
Product type: ${product.productType || "Unknown"}
Vendor: ${product.vendor || "Unknown"}

Generate an SEO-friendly image filename:`;

  const filename = await generateCompletion(client, systemPrompt, userPrompt, 50);
  return filename
    .toLowerCase()
    .replace(/\.(jpg|jpeg|png|gif|webp)$/i, '')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 60);
}

export async function generateHandleFix(product: Product): Promise<string> {
  const client = getAiClient(currentAiSettings);
  
  const systemPrompt = `You are an SEO expert. Generate an SEO-friendly URL handle/slug that:
- Uses ONLY lowercase letters, numbers, and hyphens (no other characters)
- Is concise but descriptive (under 60 characters)
- Contains relevant keywords
- Is easy to read and remember
- MUST NOT contain uppercase letters, spaces, underscores, or special characters
Only respond with the new handle, nothing else. No slashes or special characters.`;

  const userPrompt = `Product title: "${product.title}"
Current handle: "${product.handle || ""}"
Product type: ${product.productType || "Unknown"}

Generate an SEO-friendly URL handle (only lowercase, numbers, hyphens):`;

  let handle = await generateCompletion(client, systemPrompt, userPrompt, 50);
  handle = handle
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .substring(0, 80);
  
  const handleWords = handle.split("-").filter(w => w.length > 0);
  const hasRandomChars = /[0-9]{5,}|[a-f0-9]{8,}/i.test(handle);
  
  if (!handle || /^\d+$/.test(handle) || handleWords.length > 5 || hasRandomChars) {
    const titleHandle = (product.title || "product")
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
    const titleWords = titleHandle.split("-").filter(w => w.length > 0);
    const cleanHandle = titleWords.slice(0, 5).join("-").substring(0, 80);
    return cleanHandle || "product";
  }
  
  return handle;
}

export async function generateFixForIssue(
  issue: SeoIssue,
  product: Product
): Promise<SeoFix | null> {
  try {
    let suggestion = "";
    let field: "title" | "description" | "handle" | "imageAlt" | "imageFilename" = "title";

    switch (issue.issueType) {
      case "title_missing":
      case "title_too_short":
      case "title_too_long":
      case "duplicate_title":
        suggestion = await generateTitleFix(product);
        field = "title";
        break;

      case "description_missing":
      case "description_too_short":
      case "description_very_long":
        suggestion = await generateKeywordOptimizedDescription(product);
        field = "description";
        break;

      case "handle_missing":
      case "handle_not_seo_friendly":
      case "handle_too_long":
      case "handle_numeric_only":
      case "duplicate_handle":
        suggestion = await generateHandleFix(product);
        field = "handle";
        break;

      case "image_alt_missing":
      case "image_alt_too_short":
      case "image_alt_generic":
        suggestion = await generateImageAltFix(product);
        field = "imageAlt";
        break;

      default:
        return null;
    }

    return {
      issueId: issue.id,
      issueType: issue.issueType,
      productId: product.id,
      productTitle: product.title,
      suggestion,
      field,
    };
  } catch (error) {
    console.error(`Error generating fix for issue ${issue.id}:`, error);
    return null;
  }
}

export async function generateBulkFixes(
  issues: SeoIssue[],
  products: Map<string, Product>,
  onProgress?: (current: number, total: number, fix: SeoFix | null) => void
): Promise<SeoFix[]> {
  const fixes: SeoFix[] = [];
  const fixableTypes = [
    "title_missing",
    "title_too_short",
    "title_too_long",
    "duplicate_title",
    "description_missing",
    "description_too_short",
    "description_very_long",
    "handle_missing",
    "handle_not_seo_friendly",
    "handle_too_long",
    "handle_numeric_only",
    "duplicate_handle",
    "image_alt_missing",
    "image_alt_too_short",
    "image_alt_generic",
  ];

  const fixableIssues = issues.filter(
    (issue) => fixableTypes.includes(issue.issueType) && issue.productId
  );

  for (let i = 0; i < fixableIssues.length; i++) {
    const issue = fixableIssues[i];
    const product = products.get(issue.productId!);

    if (!product) {
      onProgress?.(i + 1, fixableIssues.length, null);
      continue;
    }

    const fix = await generateFixForIssue(issue, product);
    if (fix) {
      fixes.push(fix);
    }
    onProgress?.(i + 1, fixableIssues.length, fix);

    // Small delay to avoid rate limiting
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  return fixes;
}

export interface FAQ {
  question: string;
  answer: string;
}

export async function generateProductFAQs(product: Product): Promise<FAQ[]> {
  const client = getAiClient(currentAiSettings);
  const cleanDescription = (product.description || "").replace(/<[^>]*>/g, "").substring(0, 500);
  
  const systemPrompt = `You are a helpful e-commerce assistant. Generate 3 concise FAQs for a product that customers commonly ask.

RULES:
- Generate exactly 3 FAQs
- Questions should be short (under 60 characters)
- Answers should be helpful and concise (1-2 sentences, under 150 characters)
- Focus on: shipping, sizing/compatibility, care/usage, returns, or product features
- Use information from the product details provided

Return as JSON array: [{"question": "...", "answer": "..."}]
Only return the JSON array, nothing else.`;

  const userPrompt = `Product: "${product.title}"
Type: ${product.productType || "General"}
Vendor: ${product.vendor || "Unknown"}
Price: $${product.price || "N/A"}
Description: ${cleanDescription}

Generate 3 helpful FAQs:`;

  const content = await generateCompletion(client, systemPrompt, userPrompt, 500);
  try {
    const faqs = JSON.parse(content || "[]");
    return Array.isArray(faqs) ? faqs.slice(0, 4) : [];
  } catch {
    return [];
  }
}

function detectImageMimeType(url: string): string {
  const lower = url.toLowerCase().split("?")[0];
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  return "image/jpeg";
}

export async function generateVisionCompletion(
  client: AiClient,
  systemPrompt: string,
  userPrompt: string,
  imageUrl: string,
  maxTokens: number = 1000
): Promise<string> {
  if (client.gemini) {
    const mimeType = detectImageMimeType(imageUrl);
    const response = await client.gemini.models.generateContent({
      model: client.model,
      contents: [{
        role: "user",
        parts: [
          { text: `${systemPrompt}\n\n${userPrompt}` },
          { fileData: { fileUri: imageUrl, mimeType } },
        ],
      }],
      config: { maxOutputTokens: maxTokens, temperature: 0.5 },
    });
    return response.text?.trim() || "";
  } else if (client.openai) {
    const response = await client.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: [
            { type: "text", text: userPrompt },
            { type: "image_url", image_url: { url: imageUrl, detail: "low" } },
          ],
        },
      ],
      max_tokens: maxTokens,
      temperature: 0.5,
    });
    return response.choices[0]?.message?.content?.trim() || "";
  }
  throw new Error("No AI client configured");
}

export interface ProductIdentification {
  productType: string;
  keyFeatures: string[];
  suggestedCategory: string;
  suggestedTitle: string;
  material: string;
  targetAudience: string;
  confidence: number;
}

export async function identifyProductFromImage(
  imageUrl: string,
  currentTitle: string,
  currentType: string,
  vendor: string
): Promise<ProductIdentification> {
  const client = getAiClient(currentAiSettings);

  const systemPrompt = `You are a product identification AI. Analyze the product image and return a JSON object with these exact keys:
{
  "productType": "specific product category",
  "keyFeatures": ["feature1", "feature2", "feature3"],
  "suggestedCategory": "broad category > subcategory",
  "suggestedTitle": "SEO-optimized product title (30-60 chars)",
  "material": "primary material or N/A",
  "targetAudience": "who this product is for",
  "confidence": 0.0-1.0
}
Only return valid JSON. No markdown, no explanation.`;

  const userPrompt = `Current product info:
- Title: "${currentTitle}"
- Type: "${currentType || 'Unknown'}"
- Vendor: "${vendor || 'Unknown'}"

Analyze the product image and identify what this product is. Return JSON.`;

  const raw = await generateVisionCompletion(client, systemPrompt, userPrompt, imageUrl, 500);

  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found");
    const parsed = JSON.parse(jsonMatch[0]);
    return {
      productType: parsed.productType || "Unknown",
      keyFeatures: Array.isArray(parsed.keyFeatures) ? parsed.keyFeatures : [],
      suggestedCategory: parsed.suggestedCategory || "Uncategorized",
      suggestedTitle: parsed.suggestedTitle || currentTitle,
      material: parsed.material || "N/A",
      targetAudience: parsed.targetAudience || "General",
      confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.5,
    };
  } catch {
    return {
      productType: "Unknown",
      keyFeatures: [],
      suggestedCategory: "Uncategorized",
      suggestedTitle: currentTitle,
      material: "N/A",
      targetAudience: "General",
      confidence: 0,
    };
  }
}

export interface DuplicateGroup {
  products: Array<{ id: string; title: string; imageUrl: string | null; handle: string | null }>;
  similarity: number;
  reason: string;
}

export async function detectDuplicates(
  products: Product[]
): Promise<DuplicateGroup[]> {
  if (products.length < 2) return [];

  const titleWords = (text: string): Set<string> => {
    return new Set(
      text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/)
        .filter(w => w.length > 2 && !new Set(["the", "and", "for", "with", "this", "that", "from"]).has(w))
    );
  };

  const jaccard = (a: Set<string>, b: Set<string>): number => {
    const aArr = Array.from(a);
    const bArr = Array.from(b);
    const intersection = aArr.filter(x => b.has(x));
    const unionSet = new Set(aArr.concat(bArr));
    return unionSet.size > 0 ? intersection.length / unionSet.size : 0;
  };

  const candidates: Array<{ i: number; j: number; similarity: number; sharedWords: string[] }> = [];

  for (let i = 0; i < products.length; i++) {
    const wordsI = titleWords(products[i].title || "");
    for (let j = i + 1; j < products.length; j++) {
      const wordsJ = titleWords(products[j].title || "");
      const sim = jaccard(wordsI, wordsJ);
      if (sim >= 0.4) {
        const shared = Array.from(wordsI).filter(w => wordsJ.has(w));
        candidates.push({ i, j, similarity: Math.round(sim * 100), sharedWords: shared });
      }
    }
  }

  if (candidates.length === 0) return [];

  const client = getAiClient(currentAiSettings);
  const groups: DuplicateGroup[] = [];

  const candidateList = candidates.slice(0, 20).map(c => ({
    product1: { id: products[c.i].id, title: products[c.i].title },
    product2: { id: products[c.j].id, title: products[c.j].title },
    similarity: c.similarity,
    sharedWords: c.sharedWords,
  }));

  const systemPrompt = `You are a product deduplication expert. Given pairs of products with similarity scores, determine which are true duplicates vs. just similar products.

Return a JSON array of confirmed duplicate groups:
[{"productIds": ["id1", "id2"], "similarity": 85, "reason": "Same product, different color variant"}]

Only include pairs that are genuinely the same product (just different variants, colors, sizes, or listings). Skip pairs that are different products that happen to share keywords.
Return valid JSON array only.`;

  const userPrompt = `Candidate duplicate pairs:\n${JSON.stringify(candidateList, null, 2)}\n\nWhich of these are actual duplicates?`;

  const raw = await generateCompletion(client, systemPrompt, userPrompt, 1000);

  try {
    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return candidates.slice(0, 10).map(c => ({
      products: [
        { id: products[c.i].id, title: products[c.i].title || "", imageUrl: products[c.i].imageUrl, handle: products[c.i].handle },
        { id: products[c.j].id, title: products[c.j].title || "", imageUrl: products[c.j].imageUrl, handle: products[c.j].handle },
      ],
      similarity: c.similarity,
      reason: `${c.similarity}% title word overlap (${c.sharedWords.join(", ")})`,
    }));

    const parsed = JSON.parse(jsonMatch[0]);
    const productMap = new Map(products.map(p => [p.id, p]));

    for (const group of parsed) {
      if (!Array.isArray(group.productIds) || group.productIds.length < 2) continue;
      const groupProducts = group.productIds
        .map((id: string) => productMap.get(id))
        .filter(Boolean)
        .map((p: any) => ({ id: p.id, title: p.title || "", imageUrl: p.imageUrl, handle: p.handle }));

      if (groupProducts.length >= 2) {
        groups.push({
          products: groupProducts,
          similarity: group.similarity || 50,
          reason: group.reason || "AI-detected duplicate",
        });
      }
    }
  } catch {
    return candidates.slice(0, 10).map(c => ({
      products: [
        { id: products[c.i].id, title: products[c.i].title || "", imageUrl: products[c.i].imageUrl, handle: products[c.i].handle },
        { id: products[c.j].id, title: products[c.j].title || "", imageUrl: products[c.j].imageUrl, handle: products[c.j].handle },
      ],
      similarity: c.similarity,
      reason: `${c.similarity}% title word overlap (${c.sharedWords.join(", ")})`,
    }));
  }

  return groups;
}

export interface TextIdentifyResult {
  identifiedProduct: string;
  productType: string;
  keyFeatures: string[];
  suggestedCategory: string;
  matchingProducts: Array<{ id: string; title: string; similarity: number; reason: string }>;
}

export async function identifyFromText(
  inputText: string,
  products: Product[]
): Promise<TextIdentifyResult> {
  const client = getAiClient(currentAiSettings);

  const productList = products.map(p => ({
    id: p.id,
    title: p.title,
    type: p.productType || "",
  }));

  const systemPrompt = `You are a product identification AI. Given text describing a product, identify what it is and find matching products from the store inventory.

Return JSON:
{
  "identifiedProduct": "What the product is",
  "productType": "Product category",
  "keyFeatures": ["feature1", "feature2"],
  "suggestedCategory": "category > subcategory",
  "matchingProductIds": [{"id": "...", "similarity": 85, "reason": "why it matches"}]
}
Only return valid JSON.`;

  const userPrompt = `INPUT TEXT:
${inputText.substring(0, 2000)}

STORE PRODUCTS:
${JSON.stringify(productList, null, 2)}

Identify the product and find matching items from the store.`;

  const raw = await generateCompletion(client, systemPrompt, userPrompt, 1000);

  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON");
    const parsed = JSON.parse(jsonMatch[0]);

    const productMap = new Map(products.map(p => [p.id, p]));
    const matches = (parsed.matchingProductIds || [])
      .filter((m: any) => m.id && productMap.has(m.id))
      .map((m: any) => ({
        id: m.id,
        title: productMap.get(m.id)?.title || "",
        similarity: m.similarity || 50,
        reason: m.reason || "AI match",
      }));

    return {
      identifiedProduct: parsed.identifiedProduct || "Unknown",
      productType: parsed.productType || "Unknown",
      keyFeatures: Array.isArray(parsed.keyFeatures) ? parsed.keyFeatures : [],
      suggestedCategory: parsed.suggestedCategory || "Uncategorized",
      matchingProducts: matches,
    };
  } catch {
    return {
      identifiedProduct: "Could not identify",
      productType: "Unknown",
      keyFeatures: [],
      suggestedCategory: "Uncategorized",
      matchingProducts: [],
    };
  }
}

export interface CategorySuggestion {
  name: string;
  handle: string;
  description: string;
  tier: number;
  parentCategory: string | null;
  productIds: string[];
  productTitles: string[];
  confidence: number;
}

export async function categorizeProducts(products: Product[]): Promise<CategorySuggestion[]> {
  const client = getAiClient(currentAiSettings);
  
  // Prepare product list for AI
  const productList = products.map(p => ({
    id: p.id,
    title: p.title,
    type: p.productType || "",
    vendor: p.vendor || "",
  }));

  const systemPrompt = `You are an SEO and e-commerce category expert. Create a complete hierarchical category structure with SEO-optimized names.

IMPORTANT: Create ALL tier levels separately. If you have "Electronics > Kitchen Appliances", you must also create "Electronics" as a separate tier 1 category.

RULES:
- Create parent categories (tier 1), subcategories (tier 2), and specific categories (tier 3)
- Each tier level must be a separate entry in the response
- Use SEO-friendly names with target keywords (e.g., "Best Power Banks & Chargers", "Premium Kitchen Appliances")
- Create URL-friendly handles (lowercase, hyphens, no special chars)
- Write compelling SEO descriptions (50-160 chars) with keywords
- Products should only be in the most specific (leaf) category
- Parent categories can have empty productIds if all products are in subcategories

TIER STRUCTURE:
- Tier 1 (Parent): "Electronics" - broad categories
- Tier 2 (Sub): "Electronics > Power Banks" - specific types
- Tier 3 (Specific): "Electronics > Audio > Wireless Headphones" - very specific

Return as JSON array with ALL tier levels:
[
  {"name": "Electronics", "handle": "electronics", "description": "Shop top electronics, gadgets, and tech accessories", "tier": 1, "parentCategory": null, "productIds": [], "confidence": 0.95},
  {"name": "Electronics > Power Banks", "handle": "electronics-power-banks", "description": "Portable power banks and chargers for all devices", "tier": 2, "parentCategory": "Electronics", "productIds": ["id1", "id2"], "confidence": 0.9}
]

Only return the JSON array, nothing else.`;

  const userPrompt = `Categorize these products:
${JSON.stringify(productList, null, 2)}

Return categories with product IDs grouped:`;

  const content = await generateCompletion(client, systemPrompt, userPrompt, 2000);
  
  try {
    // Extract JSON from response (handle markdown code blocks)
    let jsonContent = content;
    const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (jsonMatch) {
      jsonContent = jsonMatch[1];
    }
    
    const categories = JSON.parse(jsonContent || "[]");
    if (!Array.isArray(categories)) return [];
    
    // Enrich with product titles
    const productMap = new Map(products.map(p => [p.id, p.title]));
    
    return categories.map((cat: any) => {
      const name = cat.name || "Uncategorized";
      const defaultHandle = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      return {
        name,
        handle: cat.handle || defaultHandle,
        description: cat.description || `Shop ${name} products`,
        tier: typeof cat.tier === "number" ? cat.tier : 1,
        parentCategory: cat.parentCategory || null,
        productIds: Array.isArray(cat.productIds) ? cat.productIds : [],
        productTitles: Array.isArray(cat.productIds) 
          ? cat.productIds.map((id: string) => productMap.get(id) || "Unknown")
          : [],
        confidence: typeof cat.confidence === "number" ? cat.confidence : 0.8,
      };
    });
  } catch (e) {
    console.error("Failed to parse category response:", e);
    return [];
  }
}

// Generate humanized, unique SEO descriptions for collections in bulk
export interface CollectionDescription {
  id: string;
  title: string;
  handle: string;
  currentDescription: string;
  generatedDescription: string;
  collectionType: 'custom' | 'smart';
}

export async function generateCollectionDescriptions(
  collections: Array<{ id: string; title: string; handle: string; bodyHtml: string; productsCount: number; collectionType: 'custom' | 'smart' }>
): Promise<CollectionDescription[]> {
  const client = getAiClient(currentAiSettings);
  
  const collectionList = collections.map(c => ({
    id: c.id,
    title: c.title,
    handle: c.handle,
    currentDescription: c.bodyHtml,
    productsCount: c.productsCount,
    collectionType: c.collectionType,
  }));

  const systemPrompt = `You are an expert SEO copywriter. Generate humanized, unique, and engaging collection descriptions for an e-commerce store.

RULES:
- Write in a warm, conversational tone that feels human and authentic
- Each description must be unique - no repetitive patterns or templates
- Include relevant keywords naturally without keyword stuffing
- Descriptions should be 100-200 words (HTML formatted)
- Use proper HTML: <p>, <strong>, <em>, <ul>, <li> tags
- Highlight benefits, quality, and what makes the collection special
- Include a subtle call-to-action
- If the collection already has a description, improve it while keeping the core message

Return as JSON array:
[{"id": "123", "generatedDescription": "<p>Your amazing description here...</p>"}]

Only return the JSON array, nothing else.`;

  const userPrompt = `Generate unique, humanized SEO descriptions for these collections:
${JSON.stringify(collectionList, null, 2)}

Return descriptions with collection IDs:`;

  const content = await generateCompletion(client, systemPrompt, userPrompt, 4000);
  
  try {
    let jsonContent = content;
    const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (jsonMatch) {
      jsonContent = jsonMatch[1];
    }
    
    const generated = JSON.parse(jsonContent || "[]");
    if (!Array.isArray(generated)) return [];
    
    const generatedMap = new Map(generated.map((g: any) => [g.id, g.generatedDescription || ""]));
    
    return collections.map(c => ({
      id: c.id,
      title: c.title,
      handle: c.handle,
      currentDescription: c.bodyHtml,
      generatedDescription: generatedMap.get(c.id) || `<p>Discover our ${c.title} collection.</p>`,
      collectionType: c.collectionType,
    }));
  } catch (e) {
    console.error("Failed to parse collection descriptions:", e);
    return collections.map(c => ({
      id: c.id,
      title: c.title,
      handle: c.handle,
      currentDescription: c.bodyHtml,
      generatedDescription: `<p>Explore our curated ${c.title} collection featuring ${c.productsCount} quality products.</p>`,
      collectionType: c.collectionType,
    }));
  }
}
