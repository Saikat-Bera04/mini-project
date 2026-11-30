'use client';

import { FileUp, X } from 'lucide-react';
import * as React from 'react';
import { Button } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

export function FileDropzone({
  accept,
  maxMb,
  file,
  onFileSelect,
  label = 'Drop a file here or browse',
}: {
  accept?: string;
  maxMb?: number;
  file: File | null;
  onFileSelect: (file: File | null) => void;
  label?: string;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);

  const handleFiles = (files: FileList | null) => {
    const f = files?.[0] ?? null;
    if (f) onFileSelect(f);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={cn(
        'rounded-[16px] border border-dashed border-[var(--hairline)] bg-[var(--surface-soft)] p-6 text-center transition-colors',
        dragging && 'border-[var(--ink)]',
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      {file ? (
        <div className="flex items-center justify-between gap-3 text-left">
          <div className="min-w-0">
            <p className="truncate text-[14px] font-medium">{file.name}</p>
            <p className="text-[12px] opacity-70">{(file.size / 1024).toFixed(1)} KB</p>
          </div>
          <Button
            variant="icon"
            size="sm"
            aria-label="Remove selected file"
            onClick={() => onFileSelect(null)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <FileUp className="mx-auto h-6 w-6 opacity-70" aria-hidden="true" />
          <div>
            <p className="text-[15px] font-[480]">{label}</p>
            {maxMb && <p className="mt-1 text-[13px] opacity-70">Maximum size {maxMb} MB</p>}
          </div>
          <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
            Choose file
          </Button>
        </div>
      )}
    </div>
  );
}
