import type { InputFieldProps } from './types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

type Rules = Pick<InputFieldProps, 'type' | 'label' | 'required' | 'minLength' | 'maxLength' | 'min' | 'max' | 'requireStrong'>;

/** Returns an error message, or undefined when the value is fine. */
export function validateInput(value: string, rules: Rules): string | undefined {
  const { type = 'text', label, required, minLength, maxLength, min, max, requireStrong } = rules;

  if (value === '') return required ? `${label ?? 'This field'} is required` : undefined;

  switch (type) {
    case 'email':
      return EMAIL_RE.test(value) ? undefined : 'Enter a valid email address';

    case 'tel': {
      const lo = minLength ?? 10;
      const hi = maxLength ?? 10;
      if (!/^\d+$/.test(value)) return 'Phone number can contain digits only';
      if (value.length < lo || value.length > hi) {
        return lo === hi ? `Phone number must be ${lo} digits` : `Phone number must be ${lo}-${hi} digits`;
      }
      return undefined;
    }

    case 'url':
      try {
        const { protocol } = new URL(value);
        return protocol === 'http:' || protocol === 'https:' ? undefined : 'URL must start with http:// or https://';
      } catch {
        return 'Enter a valid URL (e.g. https://example.com)';
      }

    case 'password': {
      const lo = minLength ?? 8;
      if (value.length < lo) return `Password must be at least ${lo} characters`;
      if (requireStrong) {
        if (!/[A-Z]/.test(value)) return 'Add at least one uppercase letter';
        if (!/[a-z]/.test(value)) return 'Add at least one lowercase letter';
        if (!/\d/.test(value)) return 'Add at least one number';
        if (!/[^A-Za-z0-9]/.test(value)) return 'Add at least one special character';
      }
      return undefined;
    }

    case 'number': {
      const n = Number(value);
      if (Number.isNaN(n)) return 'Enter a valid number';
      if (min !== undefined && n < Number(min)) return `Value must be at least ${min}`;
      if (max !== undefined && n > Number(max)) return `Value must be at most ${max}`;
      return undefined;
    }

    case 'date':
      // native date inputs give "YYYY-MM-DD", so plain string comparison orders dates correctly
      if (!DATE_RE.test(value) || Number.isNaN(new Date(`${value}T00:00:00`).getTime())) return 'Enter a valid date';
      if (typeof min === 'string' && value < min) return 'Date is too early';
      if (typeof max === 'string' && value > max) return 'Date is too late';
      return undefined;

    case 'time':
      // native time inputs give "HH:mm" (24h)
      if (!TIME_RE.test(value)) return 'Enter a valid time';
      if (typeof min === 'string' && value < min) return 'Time is too early';
      if (typeof max === 'string' && value > max) return 'Time is too late';
      return undefined;

    default:
      if (minLength !== undefined && value.length < minLength) return `Must be at least ${minLength} characters`;
      if (maxLength !== undefined && value.length > maxLength) return `Must be at most ${maxLength} characters`;
      return undefined;
  }
}
