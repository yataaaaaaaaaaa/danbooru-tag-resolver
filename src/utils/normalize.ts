/**
 * Normalizes text for matching:
 * - Unicode NFKC normalization
 * - lowercase
 * - punctuation/symbols replaced with spaces
 * - duplicate whitespace collapsed
 * - trimmed
 */
export function normalizeText(input: string): string {
  return input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

export function normalizePhrase(input: string): string {
  return normalizeText(input);
}

export function normalizeTag(input: string): string {
  return input.trim();
}

export function idFromName(name: string): string {
  const normalized = normalizeText(name)
    .replace(/[^a-z0-9]+/gu, "_")
    .replace(/^_+|_+$/gu, "");

  return normalized || `id_${Date.now().toString(36)}`;
}
