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
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF08A] text-[#A16207] border border-[#FDE68A]">
        <FileImage className={className} />
      </div>
    );
  }
  if (lower.includes('presentation') || lower.includes('powerpoint') || /\.(ppt|pptx)$/i.test(lower)) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF9C3] text-[#A16207] border border-[#FDE68A]">
        <Presentation className={className} />
      </div>
    );
  }
  if (lower.includes('sheet') || lower.includes('csv') || lower.includes('excel') || /\.(xls|xlsx|csv)$/i.test(lower)) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF08A]/70 text-[#A16207] border border-[#FDE68A]">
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
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF8D6] text-[#A16207] border border-[#FDE68A]">
        <FileText className={className} />
      </div>
    );
  }
  if (lower.includes('json') || lower.includes('javascript') || lower.includes('html') || lower.includes('xml')) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF9C3] text-[#292524] border border-[#FDE68A]">
        <FileCode2 className={className} />
      </div>
    );
  }
  if (lower.includes('zip') || lower.includes('tar') || lower.includes('gzip') || lower.includes('rar')) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF08A] text-[#A16207] border border-[#FDE68A]">
        <FileArchive className={className} />
      </div>
    );
  }

  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF8D6] text-[#A16207] border border-[#FDE68A]">
      <FileIconBase className={className} />
    </div>
  );
}
