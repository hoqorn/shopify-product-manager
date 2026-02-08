export interface UrlCanonicalSettings {
  maxUrlLength: number;
  lowercase: boolean;
  separator: "-" | "_";
  removeStopWords: boolean;
  auto301OnSlugChange: boolean;
  canonicalMode: "self" | "primaryVariant" | "collection" | "customRules";
  stripQueryParams: string;
}

export interface MetaTitleSettings {
  maxLength: number;
  templateProduct: string;
  templateCollection: string;
  templatePage: string;
  templateBlog: string;
  brandSuffix: boolean;
  fallbackOrder: "shortDescription" | "fullDescription" | "productTitle";
}

export interface MetaDescriptionSettings {
  maxLength: number;
  templateProduct: string;
  templateCollection: string;
  templatePage: string;
  templateBlog: string;
  fallbackOrder: "shortDescription" | "fullDescription" | "productTitle";
  preventRepetition: boolean;
}

export interface TagsSettings {
  maxTagsPerProduct: number;
  autoGenerate: boolean;
  bannedWords: string;
  casing: "keep" | "lower" | "title";
  dedupe: boolean;
}

export interface ShortDescriptionSettings {
  maxChars: number;
  format: "bullets" | "paragraph";
  bulletCount: number;
  tone: "neutral" | "sales" | "technical";
}

export interface FullDescriptionSettings {
  minWords: number;
  maxWords: number;
  allowHeadings: boolean;
  addFaqBlock: boolean;
  keywordGuard: boolean;
}

export interface SpecificationsSettings {
  format: "table" | "list";
  maxAttributes: number;
  normalizeAttributeNames: boolean;
  enableJsonLdSpecs: boolean;
}

export interface ImagesSettings {
  enableAltGenerator: boolean;
  altTemplate: string;
  maxAltLength: number;
  avoidStuffing: boolean;
}

export interface StructuredDataSettings {
  enableProductSchema: boolean;
  includeOffers: boolean;
  includeAvailability: boolean;
  includeBrand: boolean;
  includeGtinMpn: boolean;
  includeAggregateRating: boolean;
  breadcrumbSchema: boolean;
  organizationSchema: boolean;
}

export interface IndexingSettings {
  noindexSearchPages: boolean;
  noindexTagPages: boolean;
  noindexFilteredUrls: boolean;
  noindexPaginated: boolean;
  customNoindexRules: string;
}

export interface SitemapsSettings {
  includeTags: boolean;
  includeFilters: boolean;
  lastmodStrategy: "updatedAt" | "none";
}

export interface RedirectsSettings {
  enableRedirectManager: boolean;
  allowBulkUpload: boolean;
}

export interface OpenGraphSettings {
  enableOgTags: boolean;
  ogTitleTemplate: string;
  ogDescTemplate: string;
  twitterCards: boolean;
}

export interface InternalLinkingSettings {
  enableAutoLinks: boolean;
  maxLinksPerPage: number;
  keywordToUrlMap: string;
  avoidSelfLinks: boolean;
}

export interface AuditsSettings {
  enableAudits: boolean;
  flagMissingMeta: boolean;
  flagDuplicateTitles: boolean;
  flagThinContent: boolean;
  flagAltMissing: boolean;
  flagBrokenLinks: boolean;
}

export interface BulkToolsSettings {
  enableBulkApply: boolean;
  dryRunDefault: boolean;
}

export interface ChangeLogsSettings {
  enableChangeLogs: boolean;
}

export interface IntegrationsSettings {
  enableGscLinks: boolean;
  enableAnalyticsEvents: boolean;
}

export type AiProvider = "default" | "openai" | "gemini" | "grok" | "anthropic";

export interface AiProviderSettings {
  provider: AiProvider;
  model: string;
}

export interface SeoSettings {
  urlCanonical: UrlCanonicalSettings;
  metaTitle: MetaTitleSettings;
  metaDescription: MetaDescriptionSettings;
  tags: TagsSettings;
  shortDescription: ShortDescriptionSettings;
  fullDescription: FullDescriptionSettings;
  specifications: SpecificationsSettings;
  images: ImagesSettings;
  structuredData: StructuredDataSettings;
  indexing: IndexingSettings;
  sitemaps: SitemapsSettings;
  redirects: RedirectsSettings;
  openGraph: OpenGraphSettings;
  internalLinking: InternalLinkingSettings;
  audits: AuditsSettings;
  bulkTools: BulkToolsSettings;
  changeLogs: ChangeLogsSettings;
  integrations: IntegrationsSettings;
  aiProvider: AiProviderSettings;
}

export const defaultUrlCanonical: UrlCanonicalSettings = {
  maxUrlLength: 100,
  lowercase: true,
  separator: "-",
  removeStopWords: true,
  auto301OnSlugChange: true,
  canonicalMode: "self",
  stripQueryParams: "utm_source,utm_medium,utm_campaign,ref",
};

export const defaultMetaTitle: MetaTitleSettings = {
  maxLength: 60,
  templateProduct: "{{title}} | {{brand}}",
  templateCollection: "{{collection}} | {{brand}}",
  templatePage: "{{title}} | {{brand}}",
  templateBlog: "{{title}} | {{brand}} Blog",
  brandSuffix: true,
  fallbackOrder: "productTitle",
};

export const defaultMetaDescription: MetaDescriptionSettings = {
  maxLength: 160,
  templateProduct: "{{shortDescription}} Shop now for {{title}}.",
  templateCollection: "Browse our {{collection}} collection.",
  templatePage: "{{description}}",
  templateBlog: "{{excerpt}}",
  fallbackOrder: "shortDescription",
  preventRepetition: true,
};

export const defaultTags: TagsSettings = {
  maxTagsPerProduct: 10,
  autoGenerate: false,
  bannedWords: "",
  casing: "lower",
  dedupe: true,
};

export const defaultShortDescription: ShortDescriptionSettings = {
  maxChars: 300,
  format: "paragraph",
  bulletCount: 5,
  tone: "neutral",
};

export const defaultFullDescription: FullDescriptionSettings = {
  minWords: 100,
  maxWords: 1000,
  allowHeadings: true,
  addFaqBlock: false,
  keywordGuard: true,
};

export const defaultSpecifications: SpecificationsSettings = {
  format: "table",
  maxAttributes: 20,
  normalizeAttributeNames: true,
  enableJsonLdSpecs: true,
};

export const defaultImages: ImagesSettings = {
  enableAltGenerator: true,
  altTemplate: "{{title}} - {{variant}}",
  maxAltLength: 125,
  avoidStuffing: true,
};

export const defaultStructuredData: StructuredDataSettings = {
  enableProductSchema: true,
  includeOffers: true,
  includeAvailability: true,
  includeBrand: true,
  includeGtinMpn: true,
  includeAggregateRating: false,
  breadcrumbSchema: true,
  organizationSchema: true,
};

export const defaultIndexing: IndexingSettings = {
  noindexSearchPages: true,
  noindexTagPages: false,
  noindexFilteredUrls: true,
  noindexPaginated: false,
  customNoindexRules: "",
};

export const defaultSitemaps: SitemapsSettings = {
  includeTags: false,
  includeFilters: false,
  lastmodStrategy: "updatedAt",
};

export const defaultRedirects: RedirectsSettings = {
  enableRedirectManager: true,
  allowBulkUpload: true,
};

export const defaultOpenGraph: OpenGraphSettings = {
  enableOgTags: true,
  ogTitleTemplate: "{{title}}",
  ogDescTemplate: "{{shortDescription}}",
  twitterCards: true,
};

export const defaultInternalLinking: InternalLinkingSettings = {
  enableAutoLinks: false,
  maxLinksPerPage: 5,
  keywordToUrlMap: "",
  avoidSelfLinks: true,
};

export const defaultAudits: AuditsSettings = {
  enableAudits: true,
  flagMissingMeta: true,
  flagDuplicateTitles: true,
  flagThinContent: true,
  flagAltMissing: true,
  flagBrokenLinks: true,
};

export const defaultBulkTools: BulkToolsSettings = {
  enableBulkApply: true,
  dryRunDefault: true,
};

export const defaultChangeLogs: ChangeLogsSettings = {
  enableChangeLogs: true,
};

export const defaultIntegrations: IntegrationsSettings = {
  enableGscLinks: false,
  enableAnalyticsEvents: false,
};

export const defaultAiProvider: AiProviderSettings = {
  provider: "default",
  model: "gpt-4o-mini",
};

export const defaultSettings: SeoSettings = {
  urlCanonical: defaultUrlCanonical,
  metaTitle: defaultMetaTitle,
  metaDescription: defaultMetaDescription,
  tags: defaultTags,
  shortDescription: defaultShortDescription,
  fullDescription: defaultFullDescription,
  specifications: defaultSpecifications,
  images: defaultImages,
  structuredData: defaultStructuredData,
  indexing: defaultIndexing,
  sitemaps: defaultSitemaps,
  redirects: defaultRedirects,
  openGraph: defaultOpenGraph,
  internalLinking: defaultInternalLinking,
  audits: defaultAudits,
  bulkTools: defaultBulkTools,
  changeLogs: defaultChangeLogs,
  integrations: defaultIntegrations,
  aiProvider: defaultAiProvider,
};

export type SettingsSection = keyof SeoSettings;

export function getDefaultsForSection<K extends SettingsSection>(section: K): SeoSettings[K] {
  return defaultSettings[section];
}
