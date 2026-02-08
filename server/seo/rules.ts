export const SEO_RULES = {
  TITLE_MIN: 30,
  TITLE_MAX: 60,
  META_MIN: 140,
  META_MAX: 160,
  HANDLE_MAX: 60,
  MIN_WORDS: 50,
  MAX_WORDS: 350,
  KEYWORD_DENSITY_MAX: 3.0,
  KEYWORD_STUFFING_THRESHOLD: 3.0,
  TITLE_KEYWORD_OVERLAP_MIN: 0.5,
  TOP_KEYWORDS_COUNT: 5,
  MAX_ATTEMPTS: 4,
  TARGET_SCORE: 100,
};

export const STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with",
  "by", "from", "is", "it", "this", "that", "are", "was", "were", "be", "been",
  "being", "have", "has", "had", "do", "does", "did", "will", "would", "could",
  "should", "may", "might", "can", "shall", "not", "no", "so", "if", "as", "its",
  "our", "your", "their", "my", "me", "we", "you", "he", "she", "they", "them",
  "his", "her", "him", "us", "who", "what", "which", "when", "where", "how", "all",
  "each", "every", "both", "few", "more", "most", "other", "some", "such", "than",
  "too", "very", "just", "also", "about", "up", "out", "into", "over", "after",
  "before", "between", "under", "during", "without", "through", "then", "here",
  "there", "only", "own", "same", "while", "because", "any", "these", "those",
  "off", "down", "now", "well", "way", "even", "new", "one", "two", "many",
]);

export function stripHtml(html: string): string {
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

export function getWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

export function getContentWords(text: string): string[] {
  return getWords(text).filter((w) => !STOP_WORDS.has(w) && w.length > 2);
}
