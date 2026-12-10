import { useEffect, useMemo, useState } from 'react';
import Editor, { type BeforeMount } from '@monaco-editor/react';
import { AlertCircle, Check, Copy, Download, WrapText } from 'lucide-react';

interface JsonEditorProps {
  value: string;
  onChange?: (next: string) => void;
  readOnly?: boolean;
  height?: string;
  fileName?: string;
  title?: string;
  onValidityChange?: (isValid: boolean, error?: string) => void;
}

const handleBeforeMount: BeforeMount = (monaco) => {
  monaco.editor.defineTheme('eventtrace-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'string.key.json', foreground: '93C5FD' },
      { token: 'string.value.json', foreground: '6EE7B7' },
      { token: 'number', foreground: 'FCD34D' },
      { token: 'keyword.json', foreground: 'C4B5FD' },
      { token: 'delimiter', foreground: '64748B' },
    ],
    colors: {
      'editor.background': '#0D1015',
      'editor.foreground': '#E2E8F0',
      'editorLineNumber.foreground': '#475569',
      'editorLineNumber.activeForeground': '#94A3B8',
      'editor.lineHighlightBackground': '#141922',
      'editor.selectionBackground': '#2563EB40',
      'editorCursor.foreground': '#3B82F6',
      'editorIndentGuide.background1': '#1E2430',
      'editorGutter.background': '#0D1015',
    },
  });
};

export function JsonEditor({
  value,
  onChange,
  readOnly = false,
  height = '260px',
  fileName = 'payload.json',
  title = 'JSON Payload',
  onValidityChange,
}: JsonEditorProps) {
  const [copied, setCopied] = useState(false);

  const validation = useMemo(() => {
    try {
      const parsed = JSON.parse(value);
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        const err = 'Payload root must be a JSON object (e.g. { "key": "value" }).';
        return { valid: false, error: err };
      }
      return { valid: true, error: null as string | null };
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Invalid JSON syntax';
      return { valid: false, error: msg };
    }
  }, [value]);

  useEffect(() => {
    onValidityChange?.(validation.valid, validation.error ?? undefined);
  }, [validation.valid, validation.error, onValidityChange]);

  const handleFormat = () => {
    if (readOnly || !onChange) return;
    try {
      const formatted = JSON.stringify(JSON.parse(value), null, 2);
      onChange(formatted);
    } catch {
      // keep current text when invalid
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard fallback ignored
    }
  };

  const handleDownload = () => {
    const blob = new Blob([value], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="border border-[#232833] rounded-lg overflow-hidden bg-[#0D1015]">
      <div className="flex items-center justify-between gap-3 px-3 py-2 bg-[#111419] border-b border-[#232833]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-medium text-[#CBD5E1] truncate">{title}</span>
          <span className="text-[#475569]" aria-hidden="true">
            ·
          </span>
          {validation.valid ? (
            <span className="text-xs text-emerald-400 whitespace-nowrap">Valid JSON</span>
          ) : (
            <span className="text-xs text-red-400 whitespace-nowrap">Syntax Error</span>
          )}
          {readOnly && (
            <>
              <span className="text-[#475569]" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-[#64748B] whitespace-nowrap">Read-only</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!readOnly && (
            <button
              type="button"
              onClick={handleFormat}
              disabled={!validation.valid}
              title="Format JSON"
              className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#94A3B8] hover:text-[#E6E9EF] hover:bg-[#1B202A] rounded transition-colors disabled:opacity-40 whitespace-nowrap"
            >
              <WrapText className="w-3.5 h-3.5" />
              <span>Format</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            title="Copy JSON"
            className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#94A3B8] hover:text-[#E6E9EF] hover:bg-[#1B202A] rounded transition-colors whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            title="Download JSON"
            className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#94A3B8] hover:text-[#E6E9EF] hover:bg-[#1B202A] rounded transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </button>
        </div>
      </div>

      <div style={{ height }} className="w-full">
        <Editor
          height="100%"
          defaultLanguage="json"
          value={value}
          theme="eventtrace-dark"
          beforeMount={handleBeforeMount}
          onChange={(val) => onChange?.(val ?? '')}
          loading={
            <div className="h-full w-full flex items-center justify-center text-xs text-[#64748B] font-mono bg-[#0D1015]">
              Loading JSON editor...
            </div>
          }
          options={{
            readOnly,
            minimap: { enabled: false },
            fontSize: 12.5,
            fontFamily: 'JetBrains Mono, ui-monospace, monospace',
            lineNumbers: 'on',
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
            folding: true,
            renderLineHighlight: readOnly ? 'none' : 'line',
            padding: { top: 10, bottom: 10 },
            overviewRulerLanes: 0,
            scrollbar: {
              verticalScrollbarSize: 8,
              horizontalScrollbarSize: 8,
            },
          }}
        />
      </div>

      {!validation.valid && validation.error && (
        <div className="flex items-start gap-2 px-3 py-2 bg-red-950/40 border-t border-red-900/50 text-xs text-red-300 font-mono">
          <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
          <span className="break-all">{validation.error}</span>
        </div>
      )}
    </div>
  );
}
