/**
 * Conservative Markdown sanitizer for event descriptions and blog posts.
 * Raw HTML is stripped, dangerous URL schemes are neutralized and common
 * script-bearing entities are removed before storage / public response.
 */
export function sanitizeMarkdown(input: string): string {
  return input
    .replace(/\r\n/g, "\n")
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/\]\(\s*(?:javascript|data|vbscript)\s*:[^)]*\)/gi, "]")
    .replace(/(?:href|src)\s*=\s*["']?\s*(?:javascript|data|vbscript)\s*:[^"'\s>]*/gi, "")
    .replace(/&#(?:x0*6a|0*106);?/gi, "")
    .trim();
}

/** Plain-text excerpt helper for cards / previews. */
export function stripMarkdown(input: string): string {
  return sanitizeMarkdown(input)
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
