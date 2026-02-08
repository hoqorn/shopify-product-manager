import { Product } from "@shared/schema";
import { SEO_RULES, STOP_WORDS, stripHtml, getWords, getContentWords } from "./rules";

export interface ScoreBreakdown {
  hasDescription: number;
  wordCount: number;
  noStuffing: number;
  titleKeywords: number;
  titleDescOverlap: number;
  titleLength: number;
  imageAlt: number;
  productType: number;
}

export interface ScoreIssue {
  code: string;
  message: string;
  severity: "critical" | "warning" | "info";
  field: string;
  current: string | number;
  expected: string | number;
}

export interface ScoreMetrics {
  titleLength: number;
  wordCount: number;
  topKeywords: string[];
  missingTitleKeywords: string[];
  stuffingKeywords: string[];
  keywordDensityMap: Record<string, number>;
  titleDescOverlapRatio: number;
}

export interface ScoringResult {
  score: number;
  breakdown: ScoreBreakdown;
  issues: ScoreIssue[];
  metrics: ScoreMetrics;
}

export function computeKeywordScore(
  title: string,
  description: string,
  handle?: string,
  product?: Product
): ScoringResult {
  const issues: ScoreIssue[] = [];
  const plainDesc = stripHtml(description || "");
  const descWords = getWords(plainDesc);
  const titleWords = getContentWords(title || "");
  const handleWords = (handle || "").split("-").filter((w) => w.length > 2);

  const wc = descWords.length;

  const wordFreq = new Map<string, number>();
  for (const word of descWords) {
    if (!STOP_WORDS.has(word) && word.length > 2) {
      wordFreq.set(word, (wordFreq.get(word) || 0) + 1);
    }
  }

  const allKeywords = Array.from(wordFreq.entries())
    .map(([word, count]) => ({
      word,
      count,
      density: wc > 0 ? Math.round((count / wc) * 10000) / 100 : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const topKeywords = allKeywords.slice(0, SEO_RULES.TOP_KEYWORDS_COUNT).map((k) => k.word);
  const missingFromTitle = topKeywords.filter((k) => !titleWords.includes(k));
  const stuffingKeywords = allKeywords
    .filter((k) => k.density > SEO_RULES.KEYWORD_STUFFING_THRESHOLD)
    .map((k) => k.word);

  const densityMap: Record<string, number> = {};
  for (const kw of allKeywords.slice(0, 10)) {
    densityMap[kw.word] = kw.density;
  }

  const titleInDesc = titleWords.filter((w) =>
    allKeywords.some((k) => k.word === w)
  ).length;
  const overlapRatio =
    titleWords.length > 0 ? titleInDesc / titleWords.length : 0;

  const breakdown: ScoreBreakdown = {
    hasDescription: 0,
    wordCount: 0,
    noStuffing: 0,
    titleKeywords: 0,
    titleDescOverlap: 0,
    titleLength: 0,
    imageAlt: 0,
    productType: 0,
  };

  if (wc > 0) {
    breakdown.hasDescription = 15;
  } else {
    issues.push({
      code: "NO_DESCRIPTION",
      message: "Product has no description",
      severity: "critical",
      field: "description",
      current: 0,
      expected: `${SEO_RULES.MIN_WORDS}+ words`,
    });
  }

  if (wc >= SEO_RULES.MIN_WORDS) {
    breakdown.wordCount = 10;
  } else if (wc > 0) {
    issues.push({
      code: "LOW_WORD_COUNT",
      message: `Description has ${wc} words, need ${SEO_RULES.MIN_WORDS}+`,
      severity: "warning",
      field: "description",
      current: wc,
      expected: SEO_RULES.MIN_WORDS,
    });
  }

  if (stuffingKeywords.length === 0) {
    breakdown.noStuffing = 15;
  } else {
    issues.push({
      code: "KEYWORD_STUFFING",
      message: `Keywords over ${SEO_RULES.KEYWORD_STUFFING_THRESHOLD}% density: ${stuffingKeywords.join(", ")}`,
      severity: "critical",
      field: "description",
      current: stuffingKeywords.join(", "),
      expected: "Each keyword under 3% density",
    });
  }

  if (missingFromTitle.length === 0) {
    breakdown.titleKeywords = 20;
  } else {
    issues.push({
      code: "MISSING_TITLE_KEYWORDS",
      message: `Top keywords missing from title: ${missingFromTitle.join(", ")}`,
      severity: "critical",
      field: "title",
      current: missingFromTitle.join(", "),
      expected: "All top 5 keywords in title",
    });
  }

  if (overlapRatio >= SEO_RULES.TITLE_KEYWORD_OVERLAP_MIN) {
    breakdown.titleDescOverlap = 15;
  } else {
    issues.push({
      code: "LOW_TITLE_DESC_OVERLAP",
      message: `Only ${Math.round(overlapRatio * 100)}% of title keywords appear in description (need 50%+)`,
      severity: "warning",
      field: "description",
      current: `${Math.round(overlapRatio * 100)}%`,
      expected: "50%+",
    });
  }

  const titleLen = (title || "").length;
  const titleWordCount = getWords(title || "").length;
  if (titleLen >= SEO_RULES.TITLE_MIN && titleLen <= SEO_RULES.TITLE_MAX && titleWordCount <= 10) {
    breakdown.titleLength = 10;
  } else {
    if (titleLen > SEO_RULES.TITLE_MAX) {
      issues.push({
        code: "TITLE_TOO_LONG",
        message: `Title too long (${titleLen} chars, max ${SEO_RULES.TITLE_MAX})`,
        severity: "warning",
        field: "title",
        current: titleLen,
        expected: `${SEO_RULES.TITLE_MIN}-${SEO_RULES.TITLE_MAX} chars`,
      });
    } else if (titleLen > 0 && titleLen < SEO_RULES.TITLE_MIN) {
      issues.push({
        code: "TITLE_TOO_SHORT",
        message: `Title too short (${titleLen} chars, min ${SEO_RULES.TITLE_MIN})`,
        severity: "warning",
        field: "title",
        current: titleLen,
        expected: `${SEO_RULES.TITLE_MIN}-${SEO_RULES.TITLE_MAX} chars`,
      });
    }
    if (titleWordCount > 10) {
      issues.push({
        code: "TITLE_TOO_MANY_WORDS",
        message: `Title has too many words (${titleWordCount}, max 10)`,
        severity: "warning",
        field: "title",
        current: titleWordCount,
        expected: "3-10 words",
      });
    }
  }

  const imageAlt = product?.imageAlt || "";
  if (imageAlt && imageAlt.length >= 10) {
    breakdown.imageAlt = 10;
  } else if (product) {
    issues.push({
      code: "MISSING_IMAGE_ALT",
      message: "Image alt text is missing or too short",
      severity: "warning",
      field: "imageAlt",
      current: imageAlt ? imageAlt.length : 0,
      expected: "10+ characters of descriptive alt text",
    });
  } else {
    breakdown.imageAlt = 10;
  }

  const productType = product?.productType || "";
  if (productType && productType.length > 0) {
    breakdown.productType = 5;
  } else if (product) {
    issues.push({
      code: "MISSING_PRODUCT_TYPE",
      message: "No product type specified",
      severity: "info",
      field: "productType",
      current: "",
      expected: "A specific product type/category",
    });
  } else {
    breakdown.productType = 5;
  }

  const score = Math.min(
    100,
    Math.round(
      breakdown.hasDescription +
        breakdown.wordCount +
        breakdown.noStuffing +
        breakdown.titleKeywords +
        breakdown.titleDescOverlap +
        breakdown.titleLength +
        breakdown.imageAlt +
        breakdown.productType
    )
  );

  return {
    score,
    breakdown,
    issues,
    metrics: {
      titleLength: (title || "").length,
      wordCount: wc,
      topKeywords,
      missingTitleKeywords: missingFromTitle,
      stuffingKeywords,
      keywordDensityMap: densityMap,
      titleDescOverlapRatio: overlapRatio,
    },
  };
}

export function computeProductScore(product: Product): ScoringResult {
  return computeKeywordScore(
    product.title || "",
    product.description || "",
    product.handle || undefined,
    product
  );
}

export interface ProposedFields {
  title?: string;
  description?: string;
  handle?: string;
  imageAlt?: string;
  productType?: string;
}

export function computeProposedScore(
  product: Product,
  proposed: ProposedFields
): ScoringResult {
  const mergedProduct = {
    ...product,
    imageAlt: proposed.imageAlt ?? product.imageAlt,
    productType: proposed.productType ?? product.productType,
  };
  return computeKeywordScore(
    proposed.title ?? product.title ?? "",
    proposed.description ?? product.description ?? "",
    proposed.handle ?? product.handle ?? undefined,
    mergedProduct as Product
  );
}
