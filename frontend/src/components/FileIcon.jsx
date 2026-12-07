import React from 'react';
import {
  FileText,
  FileImage,
  FileSpreadsheet,
  FileCode2,
  FileArchive,
  File as FileIconBase,
} from 'lucide-react';

export function FileTypeIcon({ mimeType = '', name = '', className = 'h-5 w-5' }) {
  const lower = `${mimeType} ${name}`.toLowerCase();

  if (lower.includes('image/')) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#047857]">
        <FileImage className={className} />
      </div>
    );
  }
  if (lower.includes('pdf') || lower.includes('word') || lower.includes('document') || lower.includes('text/plain') || lower.endsWith('.md')) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#064E3B] border border-[#D1FAE5]">
        <FileText className={className} />
      </div>
    );
  }
  if (lower.includes('sheet') || lower.includes('csv') || lower.includes('excel')) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D1FAE5]/70 text-[#047857]">
        <FileSpreadsheet className={className} />
      </div>
    );
  }
  if (lower.includes('json') || lower.includes('javascript') || lower.includes('html') || lower.includes('xml')) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3F4F6] text-[#1F2937]">
        <FileCode2 className={className} />
      </div>
    );
  }
  if (lower.includes('zip') || lower.includes('tar') || lower.includes('gzip') || lower.includes('rar')) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
        <FileArchive className={className} />
      </div>
    );
  }

  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F8F8F0] text-[#047857] border border-[#E5E7EB]">
      <FileIconBase className={className} />
    </div>
  );
}
