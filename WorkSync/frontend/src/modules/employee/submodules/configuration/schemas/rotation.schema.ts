import { z } from 'zod';

/** Horilla rotating shift / rotating work type: a name and 2-10 steps ("Shift 1", "Shift 2", ...), each picked once. */
export const rotationSchema = (item: string, min: number) => z.object({
  name: z.string().trim().min(1, 'Name is required'),
  steps: z.array(z.string()),
}).superRefine((values, context) => {
  if (values.steps.filter(Boolean).length < min) {
    context.addIssue({ code: 'custom', path: ['steps'], message: `Choose at least ${min} ${item.toLowerCase()}s` });
  }
});
export type RotationValues = z.infer<ReturnType<typeof rotationSchema>>;
