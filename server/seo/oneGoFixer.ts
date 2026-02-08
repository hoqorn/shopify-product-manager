import { Product } from "@shared/schema";
import { AiProviderSettings } from "@shared/settings-defaults";
import { computeKeywordScore, ScoringResult, ProposedFields } from "./scoring";
import { generateSeoFields } from "./seoWriter";
import { SEO_RULES, stripHtml, getWords, getContentWords } from "./rules";

export interface FixerReport {
  productId: string;
  productTitle: string;
  scoreBefore: number;
  scoreAfter: number;
  breakdownBefore: ScoringResult["breakdown"];
  breakdownAfter: ScoringResult["breakdown"];
  issuesBefore: ScoringResult["issues"];
  issuesAfter: ScoringResult["issues"];
  attemptsUsed: number;
  finalFields: ProposedFields;
  needsReview: boolean;
  noChangesNeeded: boolean;
}

export interface FixerOptions {
  targetScore?: number;
  maxAttempts?: number;
  aiSettings?: AiProviderSettings;
  onAttempt?: (attempt: number, score: number, issues: ScoringResult["issues"]) => void;
}

export async function oneGoFixProduct(
  product: Product,
  options: FixerOptions = {}
): Promise<FixerReport> {
  const targetScore = options.targetScore ?? SEO_RULES.TARGET_SCORE;
  const maxAttempts = options.maxAttempts ?? SEO_RULES.MAX_ATTEMPTS;

  const initialResult = computeKeywordScore(
    product.title || "",
    product.description || "",
    product.handle || undefined
  );

  if (initialResult.score >= targetScore) {
    return {
      productId: product.id,
      productTitle: product.title || "",
      scoreBefore: initialResult.score,
      scoreAfter: initialResult.score,
      breakdownBefore: initialResult.breakdown,
      breakdownAfter: initialResult.breakdown,
      issuesBefore: initialResult.issues,
      issuesAfter: initialResult.issues,
      attemptsUsed: 0,
      finalFields: {},
      needsReview: false,
      noChangesNeeded: true,
    };
  }

  let bestScore = initialResult.score;
  let bestResult = initialResult;
  let currentProduct = { ...product };
  let cumulativeFields: ProposedFields = {};
  let bestFields: ProposedFields = {};

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const currentResult = computeKeywordScore(
      currentProduct.title || "",
      currentProduct.description || "",
      currentProduct.handle || undefined
    );

    options.onAttempt?.(attempt, currentResult.score, currentResult.issues);

    if (currentResult.score >= targetScore) {
      return {
        productId: product.id,
        productTitle: product.title || "",
        scoreBefore: initialResult.score,
        scoreAfter: currentResult.score,
        breakdownBefore: initialResult.breakdown,
        breakdownAfter: currentResult.breakdown,
        issuesBefore: initialResult.issues,
        issuesAfter: currentResult.issues,
        attemptsUsed: attempt - 1,
        finalFields: { ...cumulativeFields },
        needsReview: false,
        noChangesNeeded: Object.keys(cumulativeFields).length === 0,
      };
    }

    // Use the latest cumulativeFields as the base for the next generation
    const currentAttemptProduct = {
      ...product,
      title: cumulativeFields.title || product.title,
      description: cumulativeFields.description || product.description,
      handle: cumulativeFields.handle || product.handle,
    };

    const seoOutput = await generateSeoFields(
      {
        product: currentAttemptProduct,
        issues: currentResult.issues,
        metrics: currentResult.metrics,
        currentScore: currentResult.score,
        attemptNumber: attempt,
      },
      options.aiSettings
    );

    const proposed: ProposedFields = {
      title: seoOutput.title,
      description: seoOutput.description,
      handle: seoOutput.handle,
    };

    const mergedFields: ProposedFields = {
      title: proposed.title || cumulativeFields.title,
      description: proposed.description || cumulativeFields.description,
      handle: proposed.handle || cumulativeFields.handle,
    };

    const proposedResult = computeKeywordScore(
      mergedFields.title || currentProduct.title || "",
      mergedFields.description || currentProduct.description || "",
      mergedFields.handle || currentProduct.handle || undefined
    );

    if (proposedResult.score > bestScore) {
      bestScore = proposedResult.score;
      bestFields = { ...mergedFields };
      bestResult = proposedResult;
    }

    // CRITICAL: Update cumulativeFields so the next attempt builds on this one
    cumulativeFields = { ...mergedFields };

    if (proposedResult.score >= targetScore) {
      return {
        productId: product.id,
        productTitle: product.title || "",
        scoreBefore: initialResult.score,
        scoreAfter: proposedResult.score,
        breakdownBefore: initialResult.breakdown,
        breakdownAfter: proposedResult.breakdown,
        issuesBefore: initialResult.issues,
        issuesAfter: proposedResult.issues,
        attemptsUsed: attempt,
        finalFields: { ...mergedFields },
        needsReview: false,
        noChangesNeeded: false,
      };
    }

    // Update currentProduct for the NEXT attempt's issues calculation
    currentProduct = {
      ...currentProduct,
      title: proposed.title || currentProduct.title,
      description: proposed.description || currentProduct.description,
      handle: proposed.handle || currentProduct.handle,
    };
  }

  return {
    productId: product.id,
    productTitle: product.title || "",
    scoreBefore: initialResult.score,
    scoreAfter: bestResult.score,
    breakdownBefore: initialResult.breakdown,
    breakdownAfter: bestResult.breakdown,
    issuesBefore: initialResult.issues,
    issuesAfter: bestResult.issues,
    attemptsUsed: maxAttempts,
    finalFields: bestFields,
    needsReview: bestResult.score < targetScore,
    noChangesNeeded: false,
  };
}
