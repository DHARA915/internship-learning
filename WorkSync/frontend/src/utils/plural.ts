/** 1 → "1 request", 3 → "3 requests": the count with its noun in the right form, for toasts and confirmations. */
export const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;
