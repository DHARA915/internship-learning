import { describe, expect, it } from 'vitest';
import { isRichTextEmpty, richTextExcerpt } from '@/components/common/rich-text/richText.utils';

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
});
