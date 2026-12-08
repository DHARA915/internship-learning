/** True when rich text has no visible text (an empty editor still writes "<p></p>"). */
export const isRichTextEmpty = (html: string) => !html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();

/** Plain text of rich-text HTML, for short previews (cards). */
export function richTextExcerpt(html: string, max = 160) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('p, li, h2, h3, h4, td, th, br').forEach((element) => element.append(' '));
  const text = (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
