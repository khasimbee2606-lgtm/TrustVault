import React, { useEffect, useState } from 'react';
import {
  X,
  Download,
  ShieldAlert,
  Lock,
  ZoomIn,
  ZoomOut,
  Maximize2,
  FileText,
} from 'lucide-react';
import { getApiBase } from '../api/client';
import { formatBytes, formatDateTime } from '../utils/format';

export function PreviewModal({ document, onClose, onDownload }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [blobUrl, setBlobUrl] = useState('');
  const [textContent, setTextContent] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [fitToScreen, setFitToScreen] = useState(true);
  const [streamNonce, setStreamNonce] = useState(0);

  const mime = (document?.mimeType || '').toLowerCase();
  const name = document?.name || '';

  const isImage = mime.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp)$/i.test(name);
  const isVideo = mime.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(name);
  const isPdf = mime === 'application/pdf' || /\.pdf$/i.test(name);
  const isText =
    !isImage &&
    !isVideo &&
    !isPdf &&
    (mime.startsWith('text/') ||
      mime.includes('json') ||
      mime.includes('xml') ||
      mime.includes('javascript') ||
      /\.(txt|md|csv|json|log|js|ts|py|html|css)$/i.test(name));

  const canDownload = document?.role === 'OWNER' || document?.role === 'DOWNLOAD';

  useEffect(() => {
    if (!document) return;
    setZoom(1);
    setFitToScreen(true);
    setError('');
    setTextContent(null);
    setBlobUrl('');

    // Videos stream directly via HTML5 Range requests through /preview
    if (isVideo) {
      setStreamNonce(Date.now());
      setLoading(true);
      return;
    }

    let revoked = false;
    let createdUrl = '';

    async function loadPreview() {
      setLoading(true);

      try {
        const res = await fetch(`${getApiBase()}/documents/${document.id}/preview`, {
          credentials: 'include',
          headers: {
            'X-Idempotency-Key': `preview-${document.id}-${Date.now()}`,
          },
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Access denied or preview unavailable');
        }

        const blob = await res.blob();
        if (revoked) return;

        if (isText) {
          const text = await blob.text();
          if (!revoked) setTextContent(text);
        } else if (isImage || isPdf) {
          createdUrl = URL.createObjectURL(blob);
          if (!revoked) setBlobUrl(createdUrl);
        }
      } catch (err) {
        if (!revoked) setError(err.message || 'Could not load preview');
      } finally {
        if (!revoked) setLoading(false);
      }
    }

    loadPreview();

    return () => {
      revoked = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [document?.id]);

  if (!document) return null;

  const zoomPercent = Math.round(zoom * 100);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <div className="w-full max-w-5xl h-[88vh] flex flex-col rounded-2xl bg-white border border-[#E5E7EB] shadow-2xl overflow-hidden animate-modal-enter">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[#E5E7EB] bg-white">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-[#1F2937] truncate">
                {document.name}
              </h2>
              <span className="rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-xs font-semibold text-[#064E3B] shrink-0">
                {document.role || 'OWNER'}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              {formatBytes(document.size)} • Uploaded {formatDateTime(document.createdAt)} •{' '}
              {document.mimeType}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isImage && !error && !loading && (
              <div className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-[#F8F8F0] p-1 mr-1">
                <button
                  type="button"
                  onClick={() => {
                    setFitToScreen(false);
                    setZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2)));
                  }}
                  title="Zoom out"
                  className="rounded-lg p-1.5 text-gray-600 hover:bg-white hover:text-[#047857] cursor-pointer"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span className="px-2 text-xs font-semibold text-[#1F2937] min-w-[46px] text-center">
                  {fitToScreen ? 'Fit' : `${zoomPercent}%`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFitToScreen(false);
                    setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)));
                  }}
                  title="Zoom in"
                  className="rounded-lg p-1.5 text-gray-600 hover:bg-white hover:text-[#047857] cursor-pointer"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFitToScreen(true);
                    setZoom(1);
                  }}
                  title="Fit to screen"
                  className={`rounded-lg px-2 py-1 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                    fitToScreen
                      ? 'bg-[#047857] text-white'
                      : 'text-gray-600 hover:bg-white hover:text-[#047857]'
                  }`}
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  Fit
                </button>
              </div>
            )}

            {canDownload ? (
              <button
                type="button"
                onClick={() => onDownload?.(document)}
                className="btn-emerald inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Download className="h-4 w-4" />
                Download
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-800">
                <Lock className="h-3.5 w-3.5" />
                View-Only
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-gray-500 hover:bg-gray-100 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-[#F8F8F0] overflow-auto p-4 sm:p-6 flex items-center justify-center relative">
          {loading && !isVideo && (
            <div className="flex flex-col items-center gap-3">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#D1FAE5] border-t-[#047857]" />
              <p className="text-sm text-[#064E3B] font-medium">
                Authorizing and loading preview...
              </p>
            </div>
          )}

          {error ? (
            <div className="max-w-md rounded-2xl bg-white border border-red-200 p-6 text-center shadow-sm animate-modal-enter">
              <ShieldAlert className="h-10 w-10 text-[#DC2626] mx-auto mb-2" />
              <h3 className="font-bold text-[#1F2937]">Access Blocked</h3>
              <p className="text-sm text-gray-600 mt-1">{error}</p>
            </div>
          ) : isVideo ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-3">
              {loading && (
                <div className="flex items-center gap-2 text-xs font-medium text-[#064E3B]">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#D1FAE5] border-t-[#047857]" />
                  Connecting authorized video stream...
                </div>
              )}
              <video
                key={`${document.id}-${streamNonce}`}
                src={`${getApiBase()}/documents/${document.id}/preview?v=${streamNonce}`}
                controls
                playsInline
                controlsList={canDownload ? undefined : 'nodownload'}
                preload="metadata"
                onLoadedMetadata={() => setLoading(false)}
                onCanPlay={() => setLoading(false)}
                onError={() => {
                  setLoading(false);
                  setError(
                    'Video stream could not be loaded. Access may have been revoked or the format is not supported by your browser.'
                  );
                }}
                className="max-h-full max-w-full rounded-xl bg-black shadow-lg"
              />
            </div>
          ) : !loading && isImage && blobUrl ? (
            <div
              className={`w-full h-full flex ${
                fitToScreen ? 'items-center justify-center overflow-hidden' : 'overflow-auto'
              }`}
            >
              <img
                src={blobUrl}
                alt={document.name}
                style={
                  fitToScreen
                    ? undefined
                    : {
                        transform: `scale(${zoom})`,
                        transformOrigin: 'top left',
                      }
                }
                className={`rounded-xl shadow-sm bg-white transition-transform duration-150 ${
                  fitToScreen ? 'max-h-full max-w-full object-contain' : 'm-auto max-w-none'
                }`}
              />
            </div>
          ) : !loading && isPdf && blobUrl ? (
            <iframe
              src={blobUrl}
              title={document.name}
              className="w-full h-full rounded-xl border border-[#E5E7EB] bg-white"
            />
          ) : !loading && isText && textContent !== null ? (
            <pre className="w-full h-full overflow-auto rounded-xl border border-[#E5E7EB] bg-white p-5 text-xs sm:text-sm text-[#1F2937] font-mono whitespace-pre-wrap break-words">
              {textContent}
            </pre>
          ) : !loading ? (
            <div className="max-w-md rounded-2xl bg-white border border-[#E5E7EB] p-8 text-center shadow-sm space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D1FAE5] text-[#047857]">
                <FileText className="h-6 w-6" />
              </div>
              <p className="font-bold text-[#1F2937]">{document.name}</p>
              <p className="text-xs text-gray-500">
                {formatBytes(document.size)} • Uploaded {formatDateTime(document.createdAt)}
              </p>
              <p className="text-xs text-gray-600">
                {canDownload
                  ? 'Browser inline rendering is unavailable for this Office/binary format. Click Download above to open it securely.'
                  : 'Your VIEW-only permission restricts downloading this document format.'}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
