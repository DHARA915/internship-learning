import { useEffect, type ReactNode } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import { Color, TextStyle } from '@tiptap/extension-text-style';
import { TableKit } from '@tiptap/extension-table';
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Italic, Link2, List, ListOrdered, Redo2, RemoveFormatting,
  Strikethrough, Table, Trash2, Underline, Undo2, Unlink,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';

interface Props {
  id?: string;
  /** HTML. */
  value: string;
  onChange: (html: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  disabled?: boolean;
  'aria-label'?: string;
  /** Height of the writing area (default 220px). */
  minHeight?: number;
}

const EXTENSIONS = [
  StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, autolink: true, defaultProtocol: 'https' } }),
  TextStyle, Color,
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  TableKit.configure({ table: { resizable: false } }),
];

/**
 * Rich-text editor (Tiptap) with the Horilla toolbar: bold, italic, underline, strike, colour, lists, alignment, table,
 * link, clear formatting, undo / redo. Gives back HTML; the server cleans it before saving.
 */
export function RichTextEditor({ id, value, onChange, onBlur, invalid, disabled, minHeight = 220, ...aria }: Props) {
  const editor = useEditor({
    extensions: EXTENSIONS,
    content: value,
    editable: !disabled,
    editorProps: {
      attributes: {
        ...(id && { id }), role: 'textbox', 'aria-multiline': 'true', ...(aria['aria-label'] && { 'aria-label': aria['aria-label'] }),
        class: 'rich-text px-3 py-2 outline-none', style: `min-height:${minHeight}px`,
      },
    },
    onUpdate: ({ editor: currentEditor }) => onChange(currentEditor.isEmpty ? '' : currentEditor.getHTML()),
    onBlur: () => onBlur?.(),
  });

  // A new value from outside (form reset, another policy opened) replaces the content.
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const current = editor.isEmpty ? '' : editor.getHTML();
    if (value !== current) editor.commands.setContent(value || '', { emitUpdate: false });
  }, [editor, value]);

  useEffect(() => { editor?.setEditable(!disabled); }, [editor, disabled]);

  return (
    <div className={cn('overflow-hidden rounded-md border bg-card transition-colors focus-within:border-primary-hover',
      invalid ? '!border-destructive' : 'border-input', disabled && 'opacity-60')}>
      {editor && !disabled && <Toolbar editor={editor} />}
      <EditorContent editor={editor} className="max-h-[420px] overflow-y-auto text-sm" />
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const editorState = useEditorState({
    editor,
    selector: ({ editor: currentEditor }) => ({
      bold: currentEditor.isActive('bold'), italic: currentEditor.isActive('italic'), underline: currentEditor.isActive('underline'), strike: currentEditor.isActive('strike'),
      bullet: currentEditor.isActive('bulletList'), ordered: currentEditor.isActive('orderedList'), link: currentEditor.isActive('link'), table: currentEditor.isActive('table'),
      align: (['left', 'center', 'right', 'justify'] as const).find((value) => currentEditor.isActive({ textAlign: value })) ?? 'left',
      color: (currentEditor.getAttributes('textStyle').color as string | undefined) ?? '#000000',
      undo: currentEditor.can().undo(), redo: currentEditor.can().redo(),
    }),
  });
  const chain = () => editor.chain().focus();
  const setLink = () => {
    const previous = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('Link address', previous ?? 'https://');
    if (url === null) return;
    if (!url.trim()) chain().extendMarkRange('link').unsetLink().run();
    else chain().extendMarkRange('link').setLink({ href: url.trim() }).run();
  };

  return (
    <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 border-b border-border bg-accent/60 px-1.5 py-1">
      <Tool label="Bold" active={editorState.bold} onClick={() => chain().toggleBold().run()}><Bold /></Tool>
      <Tool label="Italic" active={editorState.italic} onClick={() => chain().toggleItalic().run()}><Italic /></Tool>
      <Tool label="Underline" active={editorState.underline} onClick={() => chain().toggleUnderline().run()}><Underline /></Tool>
      <Tool label="Strikethrough" active={editorState.strike} onClick={() => chain().toggleStrike().run()}><Strikethrough /></Tool>
      <label title="Text colour" className="relative grid size-7 cursor-pointer place-items-center rounded hover:bg-muted">
        <span className="text-sm leading-none font-bold" style={{ color: editorState.color }}>A</span>
        <span className="absolute inset-x-1.5 bottom-1 h-0.5 rounded" style={{ background: editorState.color }} />
        <input type="color" aria-label="Text colour" value={editorState.color} className="absolute inset-0 cursor-pointer opacity-0"
          onChange={(event) => chain().setColor(event.target.value).run()} />
      </label>
      <Sep />
      <Tool label="Bulleted list" active={editorState.bullet} onClick={() => chain().toggleBulletList().run()}><List /></Tool>
      <Tool label="Numbered list" active={editorState.ordered} onClick={() => chain().toggleOrderedList().run()}><ListOrdered /></Tool>
      <Sep />
      <Tool label="Align left" active={editorState.align === 'left'} onClick={() => chain().setTextAlign('left').run()}><AlignLeft /></Tool>
      <Tool label="Align center" active={editorState.align === 'center'} onClick={() => chain().setTextAlign('center').run()}><AlignCenter /></Tool>
      <Tool label="Align right" active={editorState.align === 'right'} onClick={() => chain().setTextAlign('right').run()}><AlignRight /></Tool>
      <Tool label="Justify" active={editorState.align === 'justify'} onClick={() => chain().setTextAlign('justify').run()}><AlignJustify /></Tool>
      <Sep />
      {editorState.table ? (
        <>
          <TextTool label="Add row" onClick={() => chain().addRowAfter().run()}>+ Row</TextTool>
          <TextTool label="Add column" onClick={() => chain().addColumnAfter().run()}>+ Col</TextTool>
          <TextTool label="Delete row" onClick={() => chain().deleteRow().run()}>− Row</TextTool>
          <TextTool label="Delete column" onClick={() => chain().deleteColumn().run()}>− Col</TextTool>
          <Tool label="Delete table" onClick={() => chain().deleteTable().run()}><Trash2 /></Tool>
        </>
      ) : (
        <Tool label="Insert table" onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><Table /></Tool>
      )}
      <Tool label={editorState.link ? 'Edit link' : 'Add link'} active={editorState.link} onClick={setLink}><Link2 /></Tool>
      {editorState.link && <Tool label="Remove link" onClick={() => chain().extendMarkRange('link').unsetLink().run()}><Unlink /></Tool>}
      <Tool label="Clear formatting" onClick={() => chain().unsetAllMarks().clearNodes().run()}><RemoveFormatting /></Tool>
      <Sep />
      <Tool label="Undo" disabled={!editorState.undo} onClick={() => chain().undo().run()}><Undo2 /></Tool>
      <Tool label="Redo" disabled={!editorState.redo} onClick={() => chain().redo().run()}><Redo2 /></Tool>
    </div>
  );
}

const Sep = () => <span aria-hidden className="mx-1 h-4 w-px bg-border" />;

function Tool({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="bare" type="button" title={label} aria-label={label} aria-pressed={active} disabled={disabled} onClick={onClick}
      className={cn('grid size-7 place-items-center rounded text-text-body hover:bg-muted disabled:opacity-40 [&_svg]:size-4',
        active && 'bg-primary/15 text-primary')}>
      {children}
    </Button>
  );
}

function TextTool({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="bare" type="button" title={label} aria-label={label} onClick={onClick}
      className="h-7 rounded px-1.5 text-xs font-medium text-text-body hover:bg-muted">{children}</Button>
  );
}
