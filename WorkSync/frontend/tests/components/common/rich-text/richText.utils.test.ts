import { describe, expect, it } from 'vitest';
import { isRichTextEmpty, richTextExcerpt, toRichHtml } from '@/components/common/rich-text/richText.utils';

describe('rich text helpers', () => {
  it('treats an empty editor as empty', () => {
    expect(isRichTextEmpty('')).toBe(true);
    expect(isRichTextEmpty('<p></p>')).toBe(true);
    expect(isRichTextEmpty('<p>&nbsp; </p>')).toBe(true);
    expect(isRichTextEmpty('<p>Hi</p>')).toBe(false);
  });

  it('makes a plain-text excerpt with spaces between blocks', () => {
    expect(richTextExcerpt('<p>One</p><ul><li>Two</li><li>Three</li></ul>')).toBe('One Two Three');
    expect(richTextExcerpt('<p>abcdefghij</p>', 6)).toBe('abcde…');
  });

  it('turns plain text saved before the field became rich text into paragraphs, and leaves HTML alone', () => {
    expect(toRichHtml('One\n\nTwo\nthree')).toBe('<p>One</p><p>Two<br>three</p>');
    expect(toRichHtml('5 < 6 & more')).toBe('<p>5 &lt; 6 &amp; more</p>');
    expect(toRichHtml('<p>Already <strong>rich</strong></p>')).toBe('<p>Already <strong>rich</strong></p>');
    expect(toRichHtml(null)).toBe('');
  });
});
