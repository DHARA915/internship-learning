import sanitize from 'sanitize-html';

const COLOR = [/^#[0-9a-f]{3,8}$/i, /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)$/i];
const ALIGN = [/^(left|right|center|justify)$/];

/**
 * Cleans rich-text HTML (from the Tiptap editor) to the tags and styles the editor writes.
 * Scripts, event handlers, iframes and javascript: links are removed.
 */
export function sanitizeRichText(html: string): string {
  return sanitize(html, {
    allowedTags: [
      'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 's', 'code', 'pre', 'blockquote', 'span', 'mark',
      'ul', 'ol', 'li', 'a', 'table', 'colgroup', 'col', 'thead', 'tbody', 'tr', 'th', 'td',
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
      ol: ['start'],
      th: ['colspan', 'rowspan', 'colwidth', 'style'],
      td: ['colspan', 'rowspan', 'colwidth', 'style'],
      col: ['style'],
      '*': ['style'],
    },
    allowedStyles: { '*': { color: COLOR, 'background-color': COLOR, 'text-align': ALIGN }, col: { width: [/^\d+px$/], 'min-width': [/^\d+px$/] } },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowProtocolRelative: false,
    transformTags: { a: sanitize.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer' }) },
  });
}

/** The visible text of rich-text HTML (to tell an empty editor from real content). */
export const richTextToPlain = (html: string) => sanitize(html, { allowedTags: [], allowedAttributes: {} }).replace(/&nbsp;/g, ' ').trim();
