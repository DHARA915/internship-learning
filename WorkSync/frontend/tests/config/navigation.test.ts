import { describe, expect, it } from 'vitest';
import { NAVIGATION, visibleNavigation } from '@/config/navigation';

describe('navigation: the Career page', () => {
  it('is a submodule of Recruitment, not a module of its own', () => {
    expect(NAVIGATION.find((module) => module.label === 'Career')).toBeUndefined();
    const recruitment = NAVIGATION.find((module) => module.label === 'Recruitment');
    expect(recruitment?.children?.find((child) => child.label === 'Career')).toMatchObject({ to: '/careers' });
  });

  it('shows to every role, whatever recruitment permissions they hold', () => {
    const labelsFor = (allowed: string[]) => visibleNavigation((required) => [required].flat().some((key) => allowed.includes(String(key))))
      .find((module) => module.label === 'Recruitment')?.children?.map((child) => child.label) ?? [];
    expect(labelsFor([])).toEqual(['Career']);
    expect(labelsFor(['recruitment.candidate.view'])).toEqual(['Candidates', 'Career']);
  });
});
