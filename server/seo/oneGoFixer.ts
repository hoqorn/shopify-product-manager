import { Product } from "@shared/schema";
import { AiProviderSettings } from "@shared/settings-defaults";
import { computeKeywordScore, computeProductScore, ScoringResult, ProposedFields } from "./scoring";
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

  const initialResult = computeProductScore(product);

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
    const currentResult = computeProductScore(currentProduct as Product);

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

    const currentAttemptProduct = {
      ...product,
      title: cumulativeFields.title || product.title,
      description: cumulativeFields.description || product.description,
      handle: cumulativeFields.handle || product.handle,
      imageAlt: cumulativeFields.imageAlt || product.imageAlt,
      productType: cumulativeFields.productType || product.productType,
    };

    const seoOutput = await generateSeoFields(
      {
        product: currentAttemptProduct as Product,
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
    if (seoOutput.imageAlt) proposed.imageAlt = seoOutput.imageAlt;
    if (seoOutput.productType) proposed.productType = seoOutput.productType;

    const mergedFields: ProposedFields = {
      title: proposed.title || cumulativeFields.title,
      description: proposed.description || cumulativeFields.description,
      handle: proposed.handle || cumulativeFields.handle,
      imageAlt: proposed.imageAlt || cumulativeFields.imageAlt,
      productType: proposed.productType || cumulativeFields.productType,
    };

    const mergedProduct = {
      ...product,
      title: mergedFields.title || product.title,
      description: mergedFields.description || product.description,
      handle: mergedFields.handle || product.handle,
      imageAlt: mergedFields.imageAlt || product.imageAlt,
      productType: mergedFields.productType || product.productType,
    };

    const proposedResult = computeProductScore(mergedProduct as Product);

    if (proposedResult.score > bestScore) {
      bestScore = proposedResult.score;
      bestFields = { ...mergedFields };
      bestResult = proposedResult;
    }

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

    currentProduct = {
      ...currentProduct,
      title: proposed.title || currentProduct.title,
      description: proposed.description || currentProduct.description,
      handle: proposed.handle || currentProduct.handle,
      imageAlt: proposed.imageAlt || (currentProduct as any).imageAlt,
      productType: proposed.productType || currentProduct.productType,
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
