import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { DocumentStats, PageSize } from '../types/document';

interface StatusBarProps {
  stats: DocumentStats;
  pageSize: PageSize;
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  stats,
  pageSize,
  zoom,
  onZoomChange,
}) => {
  return (
    <footer className="no-print h-8 bg-white border-t border-slate-200 px-4 flex items-center justify-between gap-4 text-[11px] text-slate-500 shrink-0 select-none">
      <div className="flex items-center gap-2.5 tabular-nums truncate">
        <span>
          Est. {stats.estimatedPages} {stats.estimatedPages === 1 ? 'page' : 'pages'}
        </span>
        <span aria-hidden="true">·</span>
        <span data-testid="word-count">
          {stats.words} {stats.words === 1 ? 'word' : 'words'}
        </span>
        <span aria-hidden="true" className="hidden sm:inline">·</span>
        <span className="hidden sm:inline">
          {stats.characters} {stats.characters === 1 ? 'character' : 'characters'}
        </span>
        <span aria-hidden="true" className="hidden md:inline">·</span>
        <span className="hidden md:inline">
          {stats.readingTimeMinutes === 0 ? '0 min read' : `${stats.readingTimeMinutes} min read`}
        </span>
      </div>

      <div className="flex items-center gap-3 shrink-0 tabular-nums">
        <span className="hidden sm:inline text-slate-400">
          {pageSize === 'a4' ? 'A4 (210 × 297 mm)' : 'US Letter (8.5 × 11 in)'}
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onZoomChange(Math.max(70, zoom - 10))}
            disabled={zoom <= 70}
            aria-label="Zoom out"
            className="p-1 rounded hover:bg-slate-100 text-slate-600 disabled:opacity-40"
          >
            <Minus className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onZoomChange(100)}
            aria-label="Reset zoom to 100%"
            title="Reset zoom"
            className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-slate-700 font-medium min-w-[42px] text-center"
          >
            {zoom}%
          </button>
          <button
            type="button"
            onClick={() => onZoomChange(Math.min(140, zoom + 10))}
            disabled={zoom >= 140}
            aria-label="Zoom in"
            className="p-1 rounded hover:bg-slate-100 text-slate-600 disabled:opacity-40"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>
    </footer>
  );
};
