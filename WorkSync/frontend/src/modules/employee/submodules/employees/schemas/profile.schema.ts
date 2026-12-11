import { z } from 'zod';

/** Upload a document to an employee's profile: a title and one file (its type and size are checked when it is picked). */
export const documentUploadSchema = z.object({
  title: z.string().trim().min(1, 'This field is required'),
  document: z.instanceof(File, { error: 'Choose a file to upload' }).nullable().refine((file) => file !== null, 'Choose a file to upload'),
});
export interface DocumentUploadValues { title: string; document: File | null }

/** A note on an employee's profile. */
export const noteSchema = z.object({ note: z.string().trim().min(1, 'Write a note first') });
export type NoteValues = z.infer<typeof noteSchema>;
