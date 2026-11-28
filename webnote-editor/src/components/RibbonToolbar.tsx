import React, { useEffect, useRef, useState } from 'react';
import { Editor } from '@tiptap/react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Palette,
  Redo2,
  RemoveFormatting,
  Search,
  Strikethrough,
  Subscript,
  Superscript,
  Table2,
  Underline,
  Undo2,
} from 'lucide-react';
import { PageSize } from '../types/document';

interface RibbonToolbarProps {
  editor: Editor | null;
  pageSize: PageSize;
  onPageSizeChange: (size: PageSize) => void;
  findOpen: boolean;
  onToggleFind: () => void;
}

const FONT_FAMILIES = [
  { label: 'Source Serif 4', value: 'Source Serif 4' },
  { label: 'Plus Jakarta Sans', value: 'Plus Jakarta Sans' },
  { label: 'Lora', value: 'Lora' },
  { label: 'Georgia', value: 'Georgia' },
  { label: 'JetBrains Mono', value: 'JetBrains Mono' },
];

const FONT_SIZES = ['10pt', '11pt', '12pt', '14pt', '16pt', '18pt', '24pt', '32pt'];

const TEXT_COLORS = [
  { name: 'Slate Ink', hex: '#1E293B' },
  { name: 'Charcoal', hex: '#0F172A' },
  { name: 'Muted Gray', hex: '#64748B' },
  { name: 'Cobalt Blue', hex: '#1D4ED8' },
  { name: 'Teal', hex: '#0F766E' },
  { name: 'Forest Green', hex: '#15803D' },
  { name: 'Amber', hex: '#B45309' },
  { name: 'Crimson', hex: '#DC2626' },
  { name: 'Plum', hex: '#7E22CE' },
];

const HIGHLIGHT_COLORS = [
  { name: 'Warm Yellow', hex: '#FEF08A' },
  { name: 'Soft Mint', hex: '#BBF7D0' },
  { name: 'Sky Blue', hex: '#BAE6FD' },
  { name: 'Soft Peach', hex: '#FED7AA' },
  { name: 'Rose Tint', hex: '#FECDD3' },
  { name: 'Lavender', hex: '#E9D5FF' },
];

export const RibbonToolbar: React.FC<RibbonToolbarProps> = ({
  editor,
  pageSize,
  onPageSizeChange,
  findOpen,
  onToggleFind,
}) => {
  const [openPopover, setOpenPopover] = useState<'color' | 'highlight' | 'link' | null>(null);
  const [linkUrl, setLinkUrl] = useState('');
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenPopover(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  if (!editor) {
    return (
      <div className="no-print h-11 bg-[#FAFBFD] border-b border-slate-200 px-4 flex items-center text-xs text-slate-400">
        Loading formatting tools…
      </div>
    );
  }

  const currentBlockValue = (() => {
    if (editor.isActive('heading', { level: 1 })) return 'h1';
    if (editor.isActive('heading', { level: 2 })) return 'h2';
    if (editor.isActive('heading', { level: 3 })) return 'h3';
    if (editor.isActive('blockquote')) return 'blockquote';
    if (editor.isActive('codeBlock')) return 'codeBlock';
    return 'paragraph';
  })();

  const handleBlockChange = (val: string) => {
    const chain = editor.chain().focus();
    switch (val) {
      case 'h1':
        chain.setHeading({ level: 1 }).run();
        break;
      case 'h2':
        chain.setHeading({ level: 2 }).run();
        break;
      case 'h3':
        chain.setHeading({ level: 3 }).run();
        break;
      case 'blockquote':
        chain.toggleBlockquote().run();
        break;
      case 'codeBlock':
        chain.toggleCodeBlock().run();
        break;
      default:
        chain.setParagraph().run();
        break;
    }
  };

  const currentFontFamily =
    (editor.getAttributes('textStyle').fontFamily as string | undefined) || 'Source Serif 4';
  const currentFontSize =
    (editor.getAttributes('textStyle').fontSize as string | undefined) || '11pt';
  const currentLineHeight =
    (editor.getAttributes('textStyle').lineHeight as string | undefined) || '1.65';
  const currentColor =
    (editor.getAttributes('textStyle').color as string | undefined) || '#1E293B';

  const openLinkEditor = () => {
    if (openPopover === 'link') {
      setOpenPopover(null);
      return;
    }
    const existingHref = (editor.getAttributes('link').href as string | undefined) || '';
    setLinkUrl(existingHref);
    setOpenPopover('link');
  };

  const applyLink = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().unsetLink().run();
      setOpenPopover(null);
      return;
    }
    const safeHref = /^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    editor.chain().focus().extendMarkRange('link').setLink({ href: safeHref }).run();
    setOpenPopover(null);
  };

  const btnClass = (active: boolean) =>
    `p-1.5 rounded transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 ${
      active
        ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
    }`;

  return (
    <div
      ref={toolbarRef}
      role="toolbar"
      aria-label="Formatting ribbon"
      className="no-print bg-[#FAFBFD] border-b border-slate-200 px-3 py-1.5 flex items-center flex-nowrap overflow-x-auto md:flex-wrap md:overflow-visible gap-1.5 relative z-20"
    >
      {/* Undo / Redo */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
          className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 disabled:opacity-35 disabled:pointer-events-none"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          aria-label="Redo"
          title="Redo (Ctrl+Y)"
          className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 disabled:opacity-35 disabled:pointer-events-none"
        >
          <Redo2 className="w-4 h-4" />
        </button>
      </div>

      <span className="h-5 w-px bg-slate-200 shrink-0" aria-hidden="true" />

      {/* Style, Font Family, Font Size */}
      <div className="flex items-center gap-1.5 shrink-0">
        <select
          aria-label="Paragraph style"
          value={currentBlockValue}
          onChange={(e) => handleBlockChange(e.target.value)}
          className="h-7 px-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:border-slate-300 focus:border-blue-500 focus:outline-none whitespace-nowrap"
        >
          <option value="paragraph">Normal text</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
          <option value="blockquote">Blockquote</option>
          <option value="codeBlock">Code block</option>
        </select>

        <select
          aria-label="Font family"
          value={currentFontFamily}
          onChange={(e) => editor.chain().focus().setFontFamily(e.target.value).run()}
          className="h-7 px-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:border-slate-300 focus:border-blue-500 focus:outline-none max-w-[140px] whitespace-nowrap"
        >
          {FONT_FAMILIES.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Font size"
          value={FONT_SIZES.includes(currentFontSize) ? currentFontSize : '11pt'}
          onChange={(e) => editor.chain().focus().setFontSize(e.target.value).run()}
          className="h-7 px-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:border-slate-300 focus:border-blue-500 focus:outline-none tabular-nums whitespace-nowrap"
        >
          {FONT_SIZES.map((sz) => (
            <option key={sz} value={sz}>
              {sz}
            </option>
          ))}
        </select>
      </div>

      <span className="h-5 w-px bg-slate-200 shrink-0" aria-hidden="true" />

      {/* Character Formatting */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          aria-label="Bold"
          aria-pressed={editor.isActive('bold')}
          title="Bold (Ctrl+B)"
          className={btnClass(editor.isActive('bold'))}
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          aria-label="Italic"
          aria-pressed={editor.isActive('italic')}
          title="Italic (Ctrl+I)"
          className={btnClass(editor.isActive('italic'))}
        >
          <Italic className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          aria-label="Underline"
          aria-pressed={editor.isActive('underline')}
          title="Underline (Ctrl+U)"
          className={btnClass(editor.isActive('underline'))}
        >
          <Underline className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleStrike().run()}
          aria-label="Strikethrough"
          aria-pressed={editor.isActive('strike')}
          title="Strikethrough"
          className={btnClass(editor.isActive('strike'))}
        >
          <Strikethrough className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleSubscript().run()}
          aria-label="Subscript"
          aria-pressed={editor.isActive('subscript')}
          title="Subscript"
          className={`hidden md:inline-flex ${btnClass(editor.isActive('subscript'))}`}
        >
          <Subscript className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleSuperscript().run()}
          aria-label="Superscript"
          aria-pressed={editor.isActive('superscript')}
          title="Superscript"
          className={`hidden md:inline-flex ${btnClass(editor.isActive('superscript'))}`}
        >
          <Superscript className="w-4 h-4" />
        </button>

        {/* Text Color */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenPopover(openPopover === 'color' ? null : 'color')}
            aria-label="Text color"
            aria-expanded={openPopover === 'color'}
            title="Text color"
            className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 flex flex-col items-center justify-center"
          >
            <Palette className="w-4 h-4" />
            <span
              className="w-3.5 h-0.5 rounded-full mt-0.5"
              style={{ backgroundColor: currentColor }}
              aria-hidden="true"
            />
          </button>

          {openPopover === 'color' && (
            <div className="absolute left-0 top-full mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg p-2.5 w-44 z-50">
              <div className="text-[11px] font-medium text-slate-500 mb-2">Text color</div>
              <div className="grid grid-cols-5 gap-1.5 mb-2">
                {TEXT_COLORS.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    aria-label={`Text color ${swatch.name}`}
                    title={swatch.name}
                    onClick={() => {
                      editor.chain().focus().setColor(swatch.hex).run();
                      setOpenPopover(null);
                    }}
                    className="w-6 h-6 rounded border border-slate-200 hover:scale-105 transition-transform"
                    style={{ backgroundColor: swatch.hex }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().unsetColor().run();
                  setOpenPopover(null);
                }}
                className="w-full py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded hover:bg-slate-50"
              >
                Reset default
              </button>
            </div>
          )}
        </div>

        {/* Highlight Color */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenPopover(openPopover === 'highlight' ? null : 'highlight')}
            aria-label="Text highlight color"
            aria-expanded={openPopover === 'highlight'}
            title="Highlight text"
            className={btnClass(editor.isActive('highlight'))}
          >
            <Highlighter className="w-4 h-4" />
          </button>

          {openPopover === 'highlight' && (
            <div className="absolute left-0 top-full mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg p-2.5 w-44 z-50">
              <div className="text-[11px] font-medium text-slate-500 mb-2">Highlight</div>
              <div className="grid grid-cols-3 gap-1.5 mb-2">
                {HIGHLIGHT_COLORS.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    aria-label={`Highlight ${swatch.name}`}
                    title={swatch.name}
                    onClick={() => {
                      editor.chain().focus().setHighlight({ color: swatch.hex }).run();
                      setOpenPopover(null);
                    }}
                    className="h-6 rounded border border-slate-200 hover:scale-105 transition-transform"
                    style={{ backgroundColor: swatch.hex }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().unsetHighlight().run();
                  setOpenPopover(null);
                }}
                className="w-full py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded hover:bg-slate-50"
              >
                Remove highlight
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
          aria-label="Clear formatting"
          title="Clear formatting"
          className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
        >
          <RemoveFormatting className="w-4 h-4" />
        </button>
      </div>

      <span className="h-5 w-px bg-slate-200 shrink-0" aria-hidden="true" />

      {/* Alignment & Lists */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={() => editor.chain().focus().setTextAlign('left').run()}
          aria-label="Align left"
          aria-pressed={editor.isActive({ textAlign: 'left' })}
          title="Align left"
          className={btnClass(editor.isActive({ textAlign: 'left' }))}
        >
          <AlignLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().setTextAlign('center').run()}
          aria-label="Align center"
          aria-pressed={editor.isActive({ textAlign: 'center' })}
          title="Align center"
          className={btnClass(editor.isActive({ textAlign: 'center' }))}
        >
          <AlignCenter className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().setTextAlign('right').run()}
          aria-label="Align right"
          aria-pressed={editor.isActive({ textAlign: 'right' })}
          title="Align right"
          className={btnClass(editor.isActive({ textAlign: 'right' }))}
        >
          <AlignRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().setTextAlign('justify').run()}
          aria-label="Justify"
          aria-pressed={editor.isActive({ textAlign: 'justify' })}
          title="Justify"
          className={`hidden sm:inline-flex ${btnClass(editor.isActive({ textAlign: 'justify' }))}`}
        >
          <AlignJustify className="w-4 h-4" />
        </button>

        <span className="h-4 w-px bg-slate-200 mx-1 shrink-0" aria-hidden="true" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          aria-label="Bulleted list"
          aria-pressed={editor.isActive('bulletList')}
          title="Bulleted list"
          className={btnClass(editor.isActive('bulletList'))}
        >
          <List className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          aria-label="Numbered list"
          aria-pressed={editor.isActive('orderedList')}
          title="Numbered list"
          className={btnClass(editor.isActive('orderedList'))}
        >
          <ListOrdered className="w-4 h-4" />
        </button>

        <select
          aria-label="Line spacing"
          title="Line spacing"
          value={currentLineHeight}
          onChange={(e) => editor.chain().focus().setLineHeight(e.target.value).run()}
          className="hidden xl:inline-block h-7 ml-1 px-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:border-slate-300 focus:border-blue-500 focus:outline-none tabular-nums"
        >
          <option value="1.15">1.15× space</option>
          <option value="1.5">1.5× space</option>
          <option value="1.65">1.65× space</option>
          <option value="2">2.0× space</option>
        </select>
      </div>

      <span className="h-5 w-px bg-slate-200 shrink-0" aria-hidden="true" />

      {/* Insert: Link, Table, Divider & Tools */}
      <div className="flex items-center gap-1 shrink-0">
        <div className="relative">
          <button
            type="button"
            onClick={openLinkEditor}
            aria-label="Insert or edit link"
            aria-pressed={editor.isActive('link')}
            aria-expanded={openPopover === 'link'}
            title="Insert link"
            className={btnClass(editor.isActive('link'))}
          >
            <Link2 className="w-4 h-4" />
          </button>

          {openPopover === 'link' && (
            <form
              onSubmit={applyLink}
              className="absolute right-0 sm:left-0 top-full mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg p-2.5 w-64 z-50 space-y-2"
            >
              <label className="block text-[11px] font-medium text-slate-600">
                Link URL
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://example.com"
                  autoFocus
                  className="mt-1 w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded focus:border-blue-500 focus:outline-none"
                />
              </label>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    editor.chain().focus().unsetLink().run();
                    setOpenPopover(null);
                  }}
                  className="text-[11px] font-medium text-red-600 hover:underline"
                >
                  Remove link
                </button>
                <button
                  type="submit"
                  className="px-2.5 py-1 text-[11px] font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded"
                >
                  Apply
                </button>
              </div>
            </form>
          )}
        </div>

        <button
          type="button"
          onClick={() =>
            editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
          }
          aria-label="Insert table"
          title="Insert 3×3 table"
          className={btnClass(editor.isActive('table'))}
        >
          <Table2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          aria-label="Insert horizontal divider"
          title="Horizontal divider"
          className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
        >
          <Minus className="w-4 h-4" />
        </button>

        <span className="h-4 w-px bg-slate-200 mx-0.5 shrink-0" aria-hidden="true" />

        <select
          aria-label="Page paper size"
          value={pageSize}
          onChange={(e) => onPageSizeChange(e.target.value as PageSize)}
          className="h-7 px-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:border-slate-300 focus:border-blue-500 focus:outline-none whitespace-nowrap"
        >
          <option value="letter">US Letter</option>
          <option value="a4">A4 Page</option>
        </select>

        <button
          type="button"
          onClick={onToggleFind}
          aria-label="Find and replace"
          aria-pressed={findOpen}
          title="Find and replace (Ctrl+F)"
          className={btnClass(findOpen)}
        >
          <Search className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
