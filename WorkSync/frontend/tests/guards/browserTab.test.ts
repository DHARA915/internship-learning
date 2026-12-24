import { describe, expect, it } from 'vitest';
import { APP_NAME } from '@/constants/app';
import indexHtml from '../../index.html?raw';

/** The browser tab before any page has set its own title: the product name and the product logo, never an empty title or a blank icon. */
describe('the browser tab', () => {
  const page = new DOMParser().parseFromString(indexHtml, 'text/html');

  it('starts with the product name', () => {
    expect(page.title).toBe(APP_NAME);
  });

  it('shows the product logo', () => {
    const icon = page.querySelector('link[rel="icon"]')?.getAttribute('href') ?? '';
    expect(Object.keys(import.meta.glob('../../src/assets/images/*')).map((file) => file.replace('../..', ''))).toContain(icon);
  });
});
