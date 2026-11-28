import React, { useEffect, useRef, useState } from 'react';
import { Editor } from '@tiptap/react';
import { ChevronDown, ChevronUp, Replace, X } from 'lucide-react';

interface FindReplaceBarProps {
  editor: Editor | null;
  isOpen: boolean;
  onClose: () => void;
}

interface TextMatch {
  from: number;
  to: number;
}

function findMatchesInEditor(editor: Editor, query: string): TextMatch[] {
  const trimmed = query;
  if (!trimmed) return [];
  const lowerQuery = trimmed.toLowerCase();
  const matches: TextMatch[] = [];

  editor.state.doc.descendants((node, pos) => {
    if (node.isText && node.text) {
      const lowerText = node.text.toLowerCase();
      let idx = 0;
      while ((idx = lowerText.indexOf(lowerQuery, idx)) !== -1) {
        matches.push({
          from: pos + idx,
          to: pos + idx + trimmed.length,
        });
        idx += trimmed.length;
      }
    }
  });

  return matches;
}

export const FindReplaceBar: React.FC<FindReplaceBarProps> = ({ editor, isOpen, onClose }) => {
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [matchIndex, setMatchIndex] = useState(0);
  const [matchCount, setMatchCount] = useState(0);
  const findInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => findInputRef.current?.focus(), 30);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!editor || !isOpen) return;
    const matches = findMatchesInEditor(editor, findText);
    setMatchCount(matches.length);
    if (matches.length === 0) {
      setMatchIndex(0);
    } else if (matchIndex >= matches.length) {
      setMatchIndex(0);
    }
  }, [findText, editor, isOpen]);

  if (!isOpen || !editor) return null;

  const jumpToMatch = (nextIdx: number) => {
    const matches = findMatchesInEditor(editor, findText);
    setMatchCount(matches.length);
    if (matches.length === 0) return;

    const wrapped = ((nextIdx % matches.length) + matches.length) % matches.length;
    setMatchIndex(wrapped);
    const target = matches[wrapped];
    editor.chain().focus().setTextSelection({ from: target.from, to: target.to }).scrollIntoView().run();
  };

  const handleReplaceOne = () => {
    const matches = findMatchesInEditor(editor, findText);
    if (matches.length === 0) return;
    const idx = matchIndex < matches.length ? matchIndex : 0;
    const target = matches[idx];
    editor
      .chain()
      .focus()
      .insertContentAt({ from: target.from, to: target.to }, replaceText)
      .run();

    const updated = findMatchesInEditor(editor, findText);
    setMatchCount(updated.length);
    if (updated.length > 0) {
      const next = idx % updated.length;
      setMatchIndex(next);
      editor
        .chain()
        .setTextSelection({ from: updated[next].from, to: updated[next].to })
        .scrollIntoView()
        .run();
    } else {
      setMatchIndex(0);
    }
  };

  const handleReplaceAll = () => {
    const matches = findMatchesInEditor(editor, findText);
    if (matches.length === 0) return;

    // Replace from end to start so earlier positions remain valid
    const chain = editor.chain().focus();
    for (let i = matches.length - 1; i >= 0; i--) {
      chain.insertContentAt({ from: matches[i].from, to: matches[i].to }, replaceText);
    }
    chain.run();
    setMatchCount(0);
    setMatchIndex(0);
  };

  return (
    <div
      role="region"
      aria-label="Find and replace"
      className="no-print bg-white border border-slate-200 rounded-lg shadow-md p-2.5 w-80 sm:w-96 space-y-2 z-30"
    >
      <div className="flex items-center gap-1.5">
        <input
          ref={findInputRef}
          type="text"
          value={findText}
          onChange={(e) => setFindText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              jumpToMatch(e.shiftKey ? matchIndex - 1 : matchIndex + 1);
            } else if (e.key === 'Escape') {
              onClose();
            }
          }}
          placeholder="Find in document…"
          aria-label="Find text"
          className="flex-1 min-w-0 px-2.5 py-1 text-xs border border-slate-200 rounded focus:border-blue-500 focus:outline-none"
        />
        <span className="text-[11px] text-slate-500 tabular-nums px-1 whitespace-nowrap">
          {findText ? (matchCount > 0 ? `${matchIndex + 1}/${matchCount}` : '0/0') : '—'}
        </span>
        <button
          type="button"
          onClick={() => jumpToMatch(matchIndex - 1)}
          disabled={matchCount === 0}
          aria-label="Previous match"
          className="p-1 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-40"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => jumpToMatch(matchIndex + 1)}
          disabled={matchCount === 0}
          aria-label="Next match"
          className="p-1 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-40"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close find and replace"
          className="p-1 rounded text-slate-500 hover:text-slate-800 hover:bg-slate-100"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={replaceText}
          onChange={(e) => setReplaceText(e.target.value)}
          placeholder="Replace with…"
          aria-label="Replacement text"
          className="flex-1 min-w-0 px-2.5 py-1 text-xs border border-slate-200 rounded focus:border-blue-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={handleReplaceOne}
          disabled={matchCount === 0}
          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded disabled:opacity-40 whitespace-nowrap"
        >
          <Replace className="w-3 h-3" aria-hidden="true" />
          <span>Replace</span>
        </button>
        <button
          type="button"
          onClick={handleReplaceAll}
          disabled={matchCount === 0}
          className="px-2 py-1 text-[11px] font-medium text-white bg-blue-700 hover:bg-blue-800 rounded disabled:opacity-40 whitespace-nowrap"
        >
          All
        </button>
      </div>
    </div>
  );
};
