/** Strip active content from an EPUB HTML entry before it is stored. */
export function sanitizeHtml(html: string) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, "")
    .replace(/<embed\b[^>]*\/?>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s(href|src|xlink:href)\s*=\s*(["'])\s*(?:javascript:|data:text\/html)[^"']*\2/gi, " $1=$2#$2");
}

export function isHtmlEntry(path: string) {
  return /\.(?:html?|xhtml)$/i.test(path);
}
