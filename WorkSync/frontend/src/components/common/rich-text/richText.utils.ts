/** True when rich text has no visible text (an empty editor still writes "<p></p>"). */
export const isRichTextEmpty = (html: string) => !html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();

/** Plain text of rich-text HTML, for short previews (cards). */
export function richTextExcerpt(html: string, max = 160) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('p, li, h2, h3, h4, td, th, br').forEach((element) => element.append(' '));
  const text = (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

const HTML_TAG = /<\/?[a-z][\s\S]*>/i;
const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Text saved before a field became rich text is plain ("line one\n\nline two"). This turns it into paragraphs so the editor and `RichTextView` show it as written;
 * text that already is HTML is returned unchanged.
 */
export function toRichHtml(value: string | null | undefined): string {
  if (!value) return '';
  if (HTML_TAG.test(value)) return value;
  return value.split(/\n{2,}/).map((paragraph) => `<p>${escapeHtml(paragraph.trim()).replace(/\n/g, '<br>')}</p>`).join('');
}
