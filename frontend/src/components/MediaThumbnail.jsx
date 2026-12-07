import React, { useState } from 'react';
import { Play } from 'lucide-react';
import { getApiBase } from '../api/client';
import { FileTypeIcon } from './FileIcon';

export function isImageFile(doc) {
  const mime = (doc?.mimeType || '').toLowerCase();
  const name = (doc?.name || '').toLowerCase();
  return mime.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp)$/i.test(name);
}

export function isVideoFile(doc) {
  const mime = (doc?.mimeType || '').toLowerCase();
  const name = (doc?.name || '').toLowerCase();
  return mime.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(name);
}

export function MediaThumbnail({ doc, onClick, compact = false }) {
  const [failed, setFailed] = useState(false);
  const isImage = isImageFile(doc);
  const isVideo = isVideoFile(doc);

  if (compact) {
    if (isImage && !failed) {
      return (
        <button
          type="button"
          onClick={onClick}
          className="h-10 w-10 shrink-0 rounded-xl overflow-hidden border border-[#E5E7EB] bg-[#F8F8F0] cursor-pointer"
        >
          <img
            src={`${getApiBase()}/documents/${doc.id}/preview?thumbnail=1`}
            alt={doc.name}
            loading="lazy"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover"
          />
        </button>
      );
    }
    if (isVideo && !failed) {
      return (
        <button
          type="button"
          onClick={onClick}
          className="relative h-10 w-10 shrink-0 rounded-xl overflow-hidden border border-[#047857]/30 bg-[#064E3B] cursor-pointer"
        >
          <video
            src={`${getApiBase()}/documents/${doc.id}/preview?thumbnail=1#t=0.3`}
            muted
            playsInline
            preload="metadata"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover opacity-80"
          />
          <span className="absolute inset-0 flex items-center justify-center bg-black/25">
            <Play className="h-3.5 w-3.5 fill-white text-white" />
          </span>
        </button>
      );
    }
    return <FileTypeIcon mimeType={doc.mimeType} name={doc.name} />;
  }

  if (isImage && !failed) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full aspect-[16/9] rounded-xl overflow-hidden border border-[#E5E7EB] bg-[#F8F8F0] mb-3 group/thumb relative cursor-pointer"
      >
        <img
          src={`${getApiBase()}/documents/${doc.id}/preview?thumbnail=1`}
          alt={doc.name}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover/thumb:scale-105"
        />
      </button>
    );
  }

  if (isVideo && !failed) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full aspect-[16/9] rounded-xl overflow-hidden border border-[#047857]/30 bg-[#064E3B] mb-3 group/thumb relative cursor-pointer"
      >
        <video
          src={`${getApiBase()}/documents/${doc.id}/preview?thumbnail=1#t=0.3`}
          muted
          playsInline
          preload="metadata"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover opacity-85 transition-transform duration-300 group-hover/thumb:scale-105"
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover/thumb:bg-black/35 transition-colors">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#047857]/95 text-white shadow-lg ring-2 ring-white/80 transition-transform duration-200 group-hover/thumb:scale-110">
            <Play className="h-5 w-5 fill-white ml-0.5" />
          </div>
        </div>
      </button>
    );
  }

  return null;
}
