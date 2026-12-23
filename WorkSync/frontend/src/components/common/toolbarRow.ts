/**
 * A list's toolbar: the search box and its buttons. On a phone (below `md`) a row that has a search box takes the whole width: the box fills the line beside
 * the buttons, and buttons that do not fit there share the next line evenly, so nothing hangs loose at the left. Tablet and desktop keep the plain row.
 */
export const TOOLBAR_ROW = 'flex flex-wrap items-center gap-2 max-md:has-[input[type=search]]:w-full max-md:has-[input[type=search]]:[&>button]:grow max-md:has-[input[type=search]]:[&>button]:px-3.5';

/** The `className` and `inputClassName` of that toolbar's `<FormField type="search">`. */
export const TOOLBAR_SEARCH = { field: 'max-md:w-auto max-md:min-w-0 max-md:grow-[99] max-md:basis-32', input: 'max-md:w-full sm:max-md:w-full' };
