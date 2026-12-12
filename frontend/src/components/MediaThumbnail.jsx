import React, { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { buildAuthenticatedPreviewUrl, getApiBase, getAuthHeaders } from '../api/client';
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
  const [imageSrc, setImageSrc] = useState('');
  const isImage = isImageFile(doc);
  const isVideo = isVideoFile(doc);

  useEffect(() => {
    setFailed(false);
    setImageSrc('');
    if (!isImage || !doc?.id) return;

    let cancelled = false;
    let objectUrl = '';

    fetch(`${getApiBase()}/documents/${doc.id}/preview?thumbnail=1`, {
      credentials: 'include',
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Thumbnail load failed');
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setImageSrc(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [doc?.id, isImage]);

  const videoSrc = isVideo ? `${buildAuthenticatedPreviewUrl(doc.id, { thumbnail: 1 })}#t=0.3` : '';

  if (compact) {
    if (isImage && !failed && imageSrc) {
      return (
        <button
          type="button"
          onClick={onClick}
          className="h-10 w-10 shrink-0 rounded-xl overflow-hidden border border-[#E7E5E4] bg-[#FFFEF5] cursor-pointer"
        >
          <img
            src={imageSrc}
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
          className="relative h-10 w-10 shrink-0 rounded-xl overflow-hidden border border-[#EAB308]/40 bg-[#292524] cursor-pointer"
        >
          <video
            src={videoSrc}
            muted
            playsInline
            preload="metadata"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover opacity-80"
          />
          <span className="absolute inset-0 flex items-center justify-center bg-black/25">
            <Play className="h-3.5 w-3.5 fill-[#FEF9C3] text-[#FEF9C3]" />
          </span>
        </button>
      );
    }
    return <FileTypeIcon mimeType={doc.mimeType} name={doc.name} />;
  }

  if (isImage && !failed && imageSrc) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full aspect-[16/9] rounded-xl overflow-hidden border border-[#E7E5E4] bg-[#FFFEF5] mb-3 group/thumb relative cursor-pointer"
      >
        <img
          src={imageSrc}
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
        className="w-full aspect-[16/9] rounded-xl overflow-hidden border border-[#EAB308]/40 bg-[#292524] mb-3 group/thumb relative cursor-pointer"
      >
        <video
          src={videoSrc}
          muted
          playsInline
          preload="metadata"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover opacity-85 transition-transform duration-300 group-hover/thumb:scale-105"
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover/thumb:bg-black/35 transition-colors">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EAB308] text-[#292524] shadow-lg ring-2 ring-[#FEF9C3] transition-transform duration-200 group-hover/thumb:scale-110">
            <Play className="h-5 w-5 fill-[#292524] ml-0.5" />
          </div>
        </div>
      </button>
    );
  }

  return null;
}
