import React from 'react';
import { X, ShieldCheck } from 'lucide-react';
import { formatBytes, formatDateTime } from '../utils/format';

export function FileDetailsModal({ document, onClose }) {
  if (!document) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-[#E5E7EB] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
          <h2 className="text-lg font-bold text-[#1F2937]">Document Details</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase text-gray-400">Name</p>
            <p className="font-semibold text-[#1F2937] break-all mt-0.5">{document.name}</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold uppercase text-gray-400">Size</p>
              <p className="font-medium text-[#1F2937] mt-0.5">{formatBytes(document.size)}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-gray-400">MIME Type</p>
              <p className="font-medium text-[#1F2937] truncate mt-0.5">{document.mimeType}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold uppercase text-gray-400">Uploaded</p>
              <p className="text-[#1F2937] mt-0.5">{formatDateTime(document.createdAt)}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-gray-400">Last Accessed</p>
              <p className="text-[#1F2937] mt-0.5">{formatDateTime(document.lastAccessedAt)}</p>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-gray-400 flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#047857]" />
              SHA-256 Checksum
            </p>
            <p className="mt-1 rounded-xl bg-[#F8F8F0] border border-[#E5E7EB] p-2.5 font-mono text-[11px] text-[#1F2937] break-all">
              {document.checksumSha256}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
