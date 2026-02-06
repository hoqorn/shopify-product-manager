import { Product, InsertSeoIssue } from "@shared/schema";
import { storage } from "./storage";

export interface SeoAuditResult {
  totalProducts: number;
  issuesFound: number;
  criticalCount: number;
  warningCount: number;
  infoCount: number;
}

const SEO_RULES = {
  title: {
    minLength: 30,
    maxLength: 60,
    optimalMin: 50,
    optimalMax: 60,
  },
  metaDescription: {
    minLength: 120,
    maxLength: 160,
    optimalMin: 140,
    optimalMax: 155,
  },
  handle: {
    maxLength: 80,
    forbiddenChars: /[^a-z0-9-]/,
  },
};

type Severity = "critical" | "warning" | "info";

interface IssueData {
  resourceType: string;
  resourceId: string;
  resourceTitle: string;
  issueType: string;
  severity: Severity;
  message: string;
  currentValue?: string;
  recommendation?: string;
  productId?: string;
}

function createIssue(
  shopId: string,
  data: IssueData
): InsertSeoIssue {
  return {
    shopId,
    productId: data.productId,
    resourceType: data.resourceType,
    resourceId: data.resourceId,
    resourceTitle: data.resourceTitle,
    issueType: data.issueType,
    severity: data.severity,
    message: data.message,
    currentValue: data.currentValue,
    recommendation: data.recommendation,
  };
}

function checkTitleLength(product: Product, shopId: string): IssueData[] {
  const issues: IssueData[] = [];
  const title = product.title || "";
  const titleLength = title.length;

  if (titleLength === 0) {
    issues.push({
      resourceType: "product",
      resourceId: product.shopifyProductId,
      resourceTitle: product.title,
      issueType: "title_missing",
      severity: "critical",
      message: "Product title is missing",
      currentValue: "(empty)",
      recommendation: "Add a descriptive title between 50-60 characters",
      productId: product.id,
    });
  } else if (titleLength < SEO_RULES.title.minLength) {
    issues.push({
      resourceType: "product",
      resourceId: product.shopifyProductId,
      resourceTitle: product.title,
      issueType: "title_too_short",
      severity: "warning",
      message: `Title is too short (${titleLength} characters)`,
      currentValue: title,
      recommendation: `Expand title to at least ${SEO_RULES.title.minLength} characters for better SEO`,
      productId: product.id,
    });
  } else if (titleLength > SEO_RULES.title.maxLength) {
    issues.push({
      resourceType: "product",
      resourceId: product.shopifyProductId,
      resourceTitle: product.title,
      issueType: "title_too_long",
      severity: "warning",
      message: `Title is too long (${titleLength} characters)`,
      currentValue: title,
      recommendation: `Shorten title to ${SEO_RULES.title.maxLength} characters or less`,
      productId: product.id,
    });
  }

  return issues;
}

function checkDescription(product: Product, shopId: string): IssueData[] {
  const issues: IssueData[] = [];
  const description = product.description || "";
  const plainText = description.replace(/<[^>]*>/g, "").trim();
  const descLength = plainText.length;

  if (descLength === 0) {
    issues.push({
      resourceType: "product",
      resourceId: product.shopifyProductId,
      resourceTitle: product.title,
      issueType: "description_missing",
      severity: "critical",
      message: "Product description/meta description is missing",
      currentValue: "(empty)",
      recommendation: "Add a compelling description between 140-155 characters",
      productId: product.id,
    });
  } else if (descLength < SEO_RULES.metaDescription.minLength) {
    issues.push({
      resourceType: "product",
      resourceId: product.shopifyProductId,
      resourceTitle: product.title,
      issueType: "description_too_short",
      severity: "warning",
      message: `Description is too short (${descLength} characters)`,
      currentValue: plainText.substring(0, 100) + (plainText.length > 100 ? "..." : ""),
      recommendation: `Expand description to at least ${SEO_RULES.metaDescription.minLength} characters`,
      productId: product.id,
    });
  } else if (descLength > SEO_RULES.metaDescription.maxLength * 3) {
    issues.push({
      resourceType: "product",
      resourceId: product.shopifyProductId,
      resourceTitle: product.title,
      issueType: "description_very_long",
      severity: "info",
      message: `Description is very long (${descLength} characters)`,
      currentValue: plainText.substring(0, 100) + "...",
      recommendation: "Consider adding a separate meta description for search results",
      productId: product.id,
    });
  }

  return issues;
}

function checkHandle(product: Product, shopId: string): IssueData[] {
  const issues: IssueData[] = [];
  const handle = product.handle || "";

  if (!handle) {
    issues.push({
      resourceType: "product",
      resourceId: product.shopifyProductId,
      resourceTitle: product.title,
      issueType: "handle_missing",
      severity: "warning",
      message: "Product handle/URL slug is missing",
      currentValue: "(empty)",
      recommendation: "Set a keyword-friendly URL handle",
      productId: product.id,
    });
  } else {
    if (SEO_RULES.handle.forbiddenChars.test(handle)) {
      issues.push({
        resourceType: "product",
        resourceId: product.shopifyProductId,
        resourceTitle: product.title,
        issueType: "handle_not_seo_friendly",
        severity: "warning",
        message: "Handle contains non-SEO-friendly characters",
        currentValue: handle,
        recommendation: "Use only lowercase letters, numbers, and hyphens",
        productId: product.id,
      });
    }

    if (handle.length > SEO_RULES.handle.maxLength) {
      issues.push({
        resourceType: "product",
        resourceId: product.shopifyProductId,
        resourceTitle: product.title,
        issueType: "handle_too_long",
        severity: "info",
        message: `Handle is too long (${handle.length} characters)`,
        currentValue: handle,
        recommendation: `Keep URLs under ${SEO_RULES.handle.maxLength} characters`,
        productId: product.id,
      });
    }

    if (/^\d+$/.test(handle)) {
      issues.push({
        resourceType: "product",
        resourceId: product.shopifyProductId,
        resourceTitle: product.title,
        issueType: "handle_numeric_only",
        severity: "warning",
        message: "Handle contains only numbers",
        currentValue: handle,
        recommendation: "Include descriptive keywords in the URL",
        productId: product.id,
      });
    }
  }

  return issues;
}

function checkImageAltText(product: Product, shopId: string): IssueData[] {
  const issues: IssueData[] = [];

  if (!product.imageUrl) {
    issues.push({
      resourceType: "product",
      resourceId: product.shopifyProductId,
      resourceTitle: product.title,
      issueType: "image_missing",
      severity: "warning",
      message: "Product has no image",
      currentValue: "(no image)",
      recommendation: "Add at least one product image with descriptive alt text",
      productId: product.id,
    });
  } else {
    const alt = product.imageAlt || "";
    const genericPhrases = ["image", "photo", "picture", "product", "item", "img"];
    
    if (!alt || alt.trim().length === 0) {
      issues.push({
        resourceType: "product",
        resourceId: product.shopifyProductId,
        resourceTitle: product.title,
        issueType: "image_alt_missing",
        severity: "critical",
        message: "Image alt text is missing",
        currentValue: "(empty)",
        recommendation: "Add descriptive alt text (50-125 characters) for accessibility and SEO",
        productId: product.id,
      });
    } else if (alt.length < 20) {
      issues.push({
        resourceType: "product",
        resourceId: product.shopifyProductId,
        resourceTitle: product.title,
        issueType: "image_alt_too_short",
        severity: "warning",
        message: `Image alt text is too short (${alt.length} characters)`,
        currentValue: alt,
        recommendation: "Expand alt text to at least 50 characters for better SEO",
        productId: product.id,
      });
    } else if (genericPhrases.some(phrase => alt.toLowerCase() === phrase)) {
      issues.push({
        resourceType: "product",
        resourceId: product.shopifyProductId,
        resourceTitle: product.title,
        issueType: "image_alt_generic",
        severity: "warning",
        message: "Image alt text is too generic",
        currentValue: alt,
        recommendation: "Use descriptive alt text that describes the product specifically",
        productId: product.id,
      });
    }
  }

  return issues;
}

function findDuplicateTitles(products: Product[], shopId: string): IssueData[] {
  const issues: IssueData[] = [];
  const titleMap = new Map<string, Product[]>();

  for (const product of products) {
    const normalizedTitle = (product.title || "").toLowerCase().trim();
    if (normalizedTitle) {
      if (!titleMap.has(normalizedTitle)) {
        titleMap.set(normalizedTitle, []);
      }
      titleMap.get(normalizedTitle)!.push(product);
    }
  }

  for (const [title, dupes] of Array.from(titleMap.entries())) {
    if (dupes.length > 1) {
      for (const product of dupes) {
        issues.push({
          resourceType: "product",
          resourceId: product.shopifyProductId,
          resourceTitle: product.title,
          issueType: "duplicate_title",
          severity: "critical",
          message: `Duplicate title found (${dupes.length} products have this title)`,
          currentValue: product.title,
          recommendation: "Make each product title unique for better SEO",
          productId: product.id,
        });
      }
    }
  }

  return issues;
}

function findDuplicateHandles(products: Product[], shopId: string): IssueData[] {
  const issues: IssueData[] = [];
  const handleMap = new Map<string, Product[]>();

  for (const product of products) {
    const handle = (product.handle || "").toLowerCase().trim();
    if (handle) {
      if (!handleMap.has(handle)) {
        handleMap.set(handle, []);
      }
      handleMap.get(handle)!.push(product);
    }
  }

  for (const [handle, dupes] of Array.from(handleMap.entries())) {
    if (dupes.length > 1) {
      for (const product of dupes) {
        issues.push({
          resourceType: "product",
          resourceId: product.shopifyProductId,
          resourceTitle: product.title,
          issueType: "duplicate_handle",
          severity: "critical",
          message: `Duplicate URL handle found (${dupes.length} products have this handle)`,
          currentValue: product.handle || "",
          recommendation: "Each product should have a unique URL handle",
          productId: product.id,
        });
      }
    }
  }

  return issues;
}

export async function runSeoAudit(shopId: string): Promise<SeoAuditResult> {
  const resolvedKeys = await storage.getResolvedSeoIssueKeys(shopId);
  await storage.clearUnresolvedSeoIssues(shopId);

  const audit = await storage.createSeoAudit({
    shopId,
    status: "running",
    totalProducts: 0,
    issuesFound: 0,
    criticalCount: 0,
    warningCount: 0,
    infoCount: 0,
  });

  const products = await storage.getProducts(shopId);
  const allIssues: IssueData[] = [];

  for (const product of products) {
    allIssues.push(...checkTitleLength(product, shopId));
    allIssues.push(...checkDescription(product, shopId));
    allIssues.push(...checkHandle(product, shopId));
    allIssues.push(...checkImageAltText(product, shopId));
  }

  allIssues.push(...findDuplicateTitles(products, shopId));
  allIssues.push(...findDuplicateHandles(products, shopId));

  let criticalCount = 0;
  let warningCount = 0;
  let infoCount = 0;

  for (const issueData of allIssues) {
    const key = `${issueData.productId}::${issueData.issueType}`;
    if (resolvedKeys.has(key)) {
      continue;
    }

    await storage.createSeoIssue(createIssue(shopId, issueData));

    switch (issueData.severity) {
      case "critical":
        criticalCount++;
        break;
      case "warning":
        warningCount++;
        break;
      case "info":
        infoCount++;
        break;
    }
  }

  const result: SeoAuditResult = {
    totalProducts: products.length,
    issuesFound: allIssues.length,
    criticalCount,
    warningCount,
    infoCount,
  };

  await storage.updateSeoAudit(audit.id, {
    status: "completed",
    totalProducts: result.totalProducts,
    issuesFound: result.issuesFound,
    criticalCount: result.criticalCount,
    warningCount: result.warningCount,
    infoCount: result.infoCount,
  });

  return result;
}
