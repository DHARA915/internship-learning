import { cn } from '@/lib/cn';

describe('cn', () => {
  it('lets later Tailwind classes win', () => {
    expect(cn('px-2 text-xs', 'px-4')).toBe('text-xs px-4');
  });
  it('keeps custom font sizes separate from colours', () => {
    expect(cn('text-md', 'text-primary')).toBe('text-md text-primary');
  });
});
