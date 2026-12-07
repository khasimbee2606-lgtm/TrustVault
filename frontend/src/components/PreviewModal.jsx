import React, { useEffect, useState } from 'react';
import { X, Download, ShieldAlert, Lock } from 'lucide-react';
import { getApiBase } from '../api/client';
import { formatBytes } from '../utils/format';

export function PreviewModal({ document, onClose, onDownload }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [blobUrl, setBlobUrl] = useState('');
  const [textContent, setTextContent] = useState(null);

  const mime = (document?.mimeType || '').toLowerCase();
  const isImage = mime.startsWith('image/');
  const isPdf = mime === 'application/pdf';
  const isText =
    mime.startsWith('text/') ||
    mime.includes('json') ||
    mime.includes('xml') ||
    mime.includes('javascript') ||
    /\.(txt|md|csv|json|log|js|ts|py|html|css)$/i.test(document?.name || '');

  const canDownload = document?.role === 'OWNER' || document?.role === 'DOWNLOAD';

  useEffect(() => {
    if (!document) return;
    let revoked = false;
    let createdUrl = '';

    async function loadPreview() {
      setLoading(true);
      setError('');
      setTextContent(null);
      setBlobUrl('');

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <div className="w-full max-w-4xl h-[85vh] flex flex-col rounded-2xl bg-white border border-[#E5E7EB] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#E5E7EB] bg-white">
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
              {formatBytes(document.size)} • {document.mimeType}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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
              className="rounded-xl p-2 text-gray-500 hover:bg-gray-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-[#F8F8F0] overflow-auto p-4 sm:p-6 flex items-center justify-center">
          {loading ? (
            <div className="flex flex-col items-center gap-3">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#D1FAE5] border-t-[#047857]" />
              <p className="text-sm text-[#064E3B] font-medium">Authorizing and loading preview...</p>
            </div>
          ) : error ? (
            <div className="max-w-md rounded-2xl bg-white border border-red-200 p-6 text-center shadow-sm">
              <ShieldAlert className="h-10 w-10 text-[#DC2626] mx-auto mb-2" />
              <h3 className="font-bold text-[#1F2937]">Access Blocked</h3>
              <p className="text-sm text-gray-600 mt-1">{error}</p>
            </div>
          ) : isImage && blobUrl ? (
            <img
              src={blobUrl}
              alt={document.name}
              className="max-h-full max-w-full rounded-xl shadow-sm object-contain bg-white"
            />
          ) : isPdf && blobUrl ? (
            <iframe
              src={blobUrl}
              title={document.name}
              className="w-full h-full rounded-xl border border-[#E5E7EB] bg-white"
            />
          ) : isText && textContent !== null ? (
            <pre className="w-full h-full overflow-auto rounded-xl border border-[#E5E7EB] bg-white p-5 text-xs sm:text-sm text-[#1F2937] font-mono whitespace-pre-wrap break-words">
              {textContent}
            </pre>
          ) : (
            <div className="max-w-md rounded-2xl bg-white border border-[#E5E7EB] p-8 text-center shadow-sm">
              <p className="font-semibold text-[#1F2937]">Inline preview not supported for this format</p>
              <p className="text-xs text-gray-500 mt-1">
                {canDownload
                  ? 'Use the Download button above to open this document securely.'
                  : 'Your VIEW-only permission restricts downloading this file type.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
