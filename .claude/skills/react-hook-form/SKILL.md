---
name: react-hook-form
description: Build or change any form in WorkSync (a Create / Edit / Apply / Reject dialog, a settings page, a profile form, a note or comment box). Use whenever a component collects values to save. Forms are react-hook-form + zod through ControlledField, never useState.
---

# Forms in WorkSync: react-hook-form + zod (strict)

Read the **Forms (strict)** section of `WorkSync/CLAUDE.md` first; this is the recipe.

## Recipe
1. `schemas/<name>.schema.ts` in the submodule: a zod schema (messages are the ones users read), `export type <Name>Values`. Rules that need context (the chosen type, what the server found) take a `rules` argument: `schema(rules)`.
2. In the component:
   ```tsx
   const { control, handleSubmit, reset, setError, setValue } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: EMPTY });
   useEffect(() => { if (target) reset(valuesOf(target)); }, [target, reset]);   // create / edit share one form
   const submit = handleSubmit((values) => mutate(body(values), { onSuccess: ..., onError: (error) => { setServerErrors(error, setError); toast.error(error.message); } }));
   ```
3. Markup: `<form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>` with `ControlledField`s and a hidden submit button (`<Button variant="bare" type="submit" className="hidden" />`); footer Buttons call `void submit()`.
4. Fields: `<ControlledField control={control} name="..." type="select" label="..." options={...} required />`.
   - after a change: `onValueChange={(value) => setValue(...)}`; live server problem: `fallbackError`.
   - not a `FormField` (EmployeesField, FileDrop, RichTextEditor, RolePicker): `<Controller control={control} name="..." render={({ field, fieldState }) => ... } />`.
   - conditional fields: `useWatch({ control, name })`.
5. Rules from outside the values: keep them in a `useRef`, update it in an effect, and give `useForm` `resolver: (values, context, options) => zodResolver(schema(rules.current))(values, context, options)`.
6. List-driven simple forms: `SettingsFormDialog` (field list, builds its schema).

## Tests (`frontend/tests/<same path as the component>/<Name>.test.tsx`, never beside the component)
Required messages under their fields and nothing sent · a valid submit sends the exact payload and closes · "Save And Add Another" · the server's field message appears under its field and the dialog stays open (`ApiError(message, 422, { field: 'text' })`) · edit opens filled in. `tests/unit/forms.rhf.test.ts` fails when a `<form>` or a `FormField` component does not use react-hook-form.

## Messages (strict, same as CLAUDE.md "Messages and wording")
Every message says what happened, why and what to do next: a refused delete names what uses the record and offers the alternative ("... is already in use (29 balances and 14 requests), so it can't be deleted. Archive it instead ..."), a field error says what is wanted. Never "Something went wrong" for a problem we can name. A form never asks for something that does not apply: a switch that is off does not show an input; a rule with three states is one select with the extra field shown only for the state that needs it.

## Reuse first (strict)
Before adding a hook, component, helper or file, search for one that already does the job (`components/ui`, `components/common`, `hooks/common`, `hooks/queries`, the module's `shared` and sibling submodules) and call it as it is, for example `useLiveRefresh(topic, queryKey)` directly, not a wrapper around it. Add a new piece only when no existing one fits, and say so when reporting.

## Confirmations and reasons: `ActionDialog` (strict)
Every "Are you sure?" (delete, cancel, approve, reject, discard) is the common `ActionDialog` (`components/common/ActionDialog.tsx`), never `ConfirmDialog` / a new dialog / the alert-dialog primitive. Plain: `<ActionDialog open message confirmLabel="Delete" tone="danger" busy onConfirm onOpenChange />`. When the action also needs typed input (a reject reason) pass `reason={{ label: 'Reject Reason', required?: boolean }}`: ONE window shows the question, the field (react-hook-form + zod inside) and Cancel / the action button, and `onConfirm(reason)` receives the trimmed text. Reject title and question come from `rejectPrompt(count, noun)`. Never open a dialog from inside another dialog component and never stack two dialogs for one decision. Guard: `tests/guards/dialogs.test.ts`.

## Never
`useState` for form values or errors · a hand-written `validate()` · a bare `<input>` / `<select>` · a second form for edit · skipping the schema for "small" forms.
