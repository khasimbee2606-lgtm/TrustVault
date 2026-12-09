import React from 'react';
import {
  FileText,
  FileImage,
  FileSpreadsheet,
  FileCode2,
  FileArchive,
  FileVideo,
  Presentation,
  File as FileIconBase,
} from 'lucide-react';

export function FileTypeIcon({ mimeType = '', name = '', className = 'h-5 w-5' }) {
  const lower = `${mimeType} ${name}`.toLowerCase();

  if (lower.includes('video/') || /\.(mp4|webm|mov)$/i.test(lower)) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#A16207] text-[#FEF9C3] shadow-sm">
        <FileVideo className={className} />
      </div>
    );
  }
  if (lower.includes('image/') || /\.(jpg|jpeg|png|gif|webp)$/i.test(lower)) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF9C3] text-[#A16207] border border-[#EAB308]/40">
        <FileImage className={className} />
      </div>
    );
  }
  if (lower.includes('presentation') || lower.includes('powerpoint') || /\.(ppt|pptx)$/i.test(lower)) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-[#854D0E] border border-[#EAB308]/40">
        <Presentation className={className} />
      </div>
    );
  }
  if (lower.includes('sheet') || lower.includes('csv') || lower.includes('excel') || /\.(xls|xlsx|csv)$/i.test(lower)) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF9C3]/80 text-[#A16207] border border-[#E7E5E4]">
        <FileSpreadsheet className={className} />
      </div>
    );
  }
  if (
    lower.includes('pdf') ||
    lower.includes('word') ||
    lower.includes('document') ||
    lower.includes('text/plain') ||
    /\.(pdf|doc|docx|txt|md)$/i.test(lower)
  ) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFFEF5] text-[#A16207] border border-[#EAB308]/50">
        <FileText className={className} />
      </div>
    );
  }
  if (lower.includes('json') || lower.includes('javascript') || lower.includes('html') || lower.includes('xml')) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF9C3]/50 text-[#292524] border border-[#E7E5E4]">
        <FileCode2 className={className} />
      </div>
    );
  }
  if (lower.includes('zip') || lower.includes('tar') || lower.includes('gzip') || lower.includes('rar')) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF9C3] text-[#854D0E] border border-[#EAB308]/40">
        <FileArchive className={className} />
      </div>
    );
  }

  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFFEF5] text-[#A16207] border border-[#E7E5E4]">
      <FileIconBase className={className} />
    </div>
  );
}
