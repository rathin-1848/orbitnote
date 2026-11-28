import React from 'react';
import {
  Check,
  AlertCircle,
  Download,
  FileText,
  Loader2,
  Maximize2,
  Minimize2,
  PanelLeft,
  Printer,
} from 'lucide-react';
import { SaveStatus } from '../types/document';

interface TopBarProps {
  title: string;
  onTitleChange: (title: string) => void;
  saveStatus: SaveStatus;
  lastSavedAt: number | null;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  onExportDocx: () => void;
  onExportPdf: () => void;
  onPrint: () => void;
  isExportingDocx: boolean;
  isExportingPdf: boolean;
  hasActiveDocument: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  title,
  onTitleChange,
  saveStatus,
  lastSavedAt,
  sidebarOpen,
  onToggleSidebar,
  focusMode,
  onToggleFocusMode,
  onExportDocx,
  onExportPdf,
  onPrint,
  isExportingDocx,
  isExportingPdf,
  hasActiveDocument,
}) => {
  const renderSaveStatus = () => {
    if (!hasActiveDocument) return null;

    if (saveStatus === 'saving') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap shrink-0">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" aria-hidden="true" />
          <span>Saving locally…</span>
        </span>
      );
    }

    if (saveStatus === 'error') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs text-red-600 whitespace-nowrap shrink-0">
          <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Storage quota reached</span>
        </span>
      );
    }

    const timeLabel = lastSavedAt
      ? new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';

    return (
      <span
        className="inline-flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap shrink-0"
        data-testid="save-status"
      >
        <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
        <span>Saved locally{timeLabel ? ` · ${timeLabel}` : ''}</span>
      </span>
    );
  };

  return (
    <header className="no-print h-14 bg-white border-b border-slate-200 px-3 sm:px-4 flex items-center justify-between gap-4 shrink-0 z-20">
      {/* Zone 1: Brand + Sidebar Toggle + Editable Document Title */}
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        {!focusMode && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? 'Hide documents sidebar' : 'Show documents sidebar'}
            aria-expanded={sidebarOpen}
            className="p-2 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 shrink-0"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-md bg-blue-700 text-white flex items-center justify-center font-bold text-sm tracking-tight select-none">
            F
          </div>
          <span className="font-semibold text-sm tracking-tight text-slate-900 whitespace-nowrap shrink-0 hidden sm:inline">
            Folio
          </span>
        </div>

        <span className="h-5 w-px bg-slate-200 shrink-0 hidden sm:inline-block" aria-hidden="true" />

        {hasActiveDocument ? (
          <input
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="Untitled Document"
            aria-label="Document title"
            className="min-w-0 flex-1 max-w-md px-2.5 py-1.5 text-sm font-semibold text-slate-900 bg-transparent border border-transparent rounded-md hover:border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none transition-colors truncate"
          />
        ) : (
          <span className="text-sm text-slate-500 truncate">No document selected</span>
        )}
      </div>

      {/* Zone 2: Save Status + Actions */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="hidden md:flex items-center mr-1">{renderSaveStatus()}</div>

        <button
          type="button"
          onClick={onToggleFocusMode}
          aria-label={focusMode ? 'Exit focus mode' : 'Enter focus mode'}
          title={focusMode ? 'Exit focus mode' : 'Focus mode'}
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          <span>{focusMode ? 'Exit Focus' : 'Focus'}</span>
        </button>

        <button
          type="button"
          onClick={onPrint}
          disabled={!hasActiveDocument}
          aria-label="Print document"
          title="Print document"
          className="hidden lg:inline-flex items-center justify-center p-2 text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:pointer-events-none transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <Printer className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onExportDocx}
          disabled={!hasActiveDocument || isExportingDocx}
          aria-label="Download as Word DOCX"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 hover:border-slate-400 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          {isExportingDocx ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <FileText className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
          )}
          <span>DOCX</span>
        </button>

        <button
          type="button"
          onClick={onExportPdf}
          disabled={!hasActiveDocument || isExportingPdf}
          aria-label="Download as PDF"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          {isExportingPdf ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>Export PDF</span>
        </button>
      </div>
    </header>
  );
};
