import { describe, expect, it } from 'vitest';

/**
 * Inputs, checkboxes and text areas are never written by hand outside the common components (see CLAUDE.md, "Components"): a page uses
 * `FormField` (`type="text"`, `"search"`, `"checkbox"`, ...), `Input`, `Textarea` or `Select`. A checkbox in a table row or a Select All box is
 * `<FormField type="checkbox" aria-label=... />`; a search box is `<FormField type="search" />`.
 * The only raw controls left are the hidden file inputs inside the drop zones and the colour picker of the rich-text toolbar (no common component for them),
 * and the native selects of the role permission matrix. The ui `Input`, `Textarea`, `Select`, `Combobox`, `MultiCombobox` and `Switch` are used only through `FormField`.
 */
const SOURCES = import.meta.glob<string>('../../src/**/*.tsx', { query: '?raw', import: 'default', eager: true });
const relative = (file: string) => file.replace('../../src/', '');
const FILE_INPUT = /type="file"/;
const COLOUR_PICKER = new Set(['components/common/rich-text/RichTextEditor.tsx']);
const isComment = (line: string) => /^\s*(\/\/|\*|\/\*)|\{\/\*/.test(line);

/** The permission matrix puts a small native select in every cell (an invisible select over a short label); no common field fits a grid of hundreds of them. */
const NATIVE_SELECT_GRID = new Set(['modules/settings/submodules/roles/components/RoleEditor.tsx']);
const UI_FIELD = /<(Input|Textarea|Select|Combobox|MultiCombobox|Switch)\b/;

describe('no hand-written form controls', () => {
  it('a page or component never renders the ui Input / Textarea / Select / Combobox / MultiCombobox / Switch itself: it uses FormField', () => {
    const offenders = Object.entries(SOURCES).flatMap(([file, code]) => {
      const path = relative(file);
      if (/\.test\.tsx$/.test(file) || path.startsWith('components/ui/') || path.includes('/form-field/') || NATIVE_SELECT_GRID.has(path)) return [];
      return code.split('\n').map((line, index) => ({ line, number: index + 1 })).filter(({ line }) => UI_FIELD.test(line) && !isComment(line)).map(({ number }) => `${path}:${number}`);
    });
    expect(offenders).toEqual([]);
  });

  it('<input>, <select> and <textarea> appear only inside components/ui and form-field, as hidden file inputs, or as the colour picker', () => {
    const offenders = Object.entries(SOURCES).flatMap(([file, code]) => {
      const path = relative(file);
      if (/\.test\.tsx$/.test(file) || path.startsWith('components/ui/') || path.includes('/form-field/') || COLOUR_PICKER.has(path)) return [];
      return code.split('\n').map((line, index) => ({ line, number: index + 1 }))
        .filter(({ line }) => /<(input|select|textarea)\b/.test(line) && !FILE_INPUT.test(line) && !isComment(line))
        .map(({ number }) => `${path}:${number}`);
    });
    expect(offenders).toEqual([]);
  });
});
