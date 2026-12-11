import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { STATE_TONE } from '@/components/common/stateColors';
import { Badge, badgeVariants } from '@/components/ui/badge';

describe('Badge', () => {
  it('is a neutral pill by default', () => {
    render(<Badge>Draft</Badge>);
    expect(screen.getByText('Draft').className).toContain('rounded-full');
    expect(screen.getByText('Draft').className).toContain('bg-muted');
  });

  it('every state has its own tone, and every tone has its own colour', () => {
    const tones = Object.values(STATE_TONE);
    expect(new Set(tones).size).toBe(tones.length);
    const looks = tones.map((tone) => badgeVariants({ tone }));
    expect(new Set(looks).size).toBe(looks.length);
  });

  it('size picks the shape of a count or a small chip, and outlined adds a border in the tone colour', () => {
    render(<><Badge size="dot" tone="primary">3</Badge><Badge size="xs" tone="success" outlined>Accepted</Badge></>);
    expect(screen.getByText('3').className).toContain('min-w-4');
    expect(screen.getByText('Accepted').className).toContain('border-current');
    expect(screen.getByText('Accepted').className).toContain('text-success');
  });

  it('a chosen colour tints the badge instead of using a tone', () => {
    render(<Badge size="xs" color="#806d8d">Payroll</Badge>);
    const badge = screen.getByText('Payroll');
    expect(badge.className).toContain('border');
    expect(badge.style.background).toContain('#806d8d');
    expect(badge.style.color).toContain('#806d8d');
  });

  it('round sizes make a weekday label a circle', () => {
    render(<><Badge tone="teal" size="round">MO</Badge><Badge tone="pink" size="roundLg">FR</Badge></>);
    expect(screen.getByText('MO').className).toContain('size-6');
    expect(screen.getByText('FR').className).toContain('size-10');
    expect(screen.getByText('FR').className).toContain('bg-pink-100');
  });
});
