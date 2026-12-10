import React from 'react';
import { X, ShieldCheck } from 'lucide-react';
import { formatBytes, formatDateTime } from '../utils/format';
import { ModalPortal } from './ModalPortal';

export function FileDetailsModal({ document, onClose }) {
  if (!document) return null;

  return (
    <ModalPortal>
      <div className="modal-overlay">
        <div className="modal-content rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] shadow-xl animate-modal-enter" style={{ width: 'min(92vw, 460px)' }}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#FDE68A] bg-[#FFF8D6]">
          <h2 className="text-lg font-bold text-[#292524]">File Details</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-[#FEF08A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase text-stone-500">Name</p>
            <p className="font-semibold text-[#292524] break-all mt-0.5">{document.name}</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold uppercase text-stone-500">Size</p>
              <p className="font-medium text-[#292524] mt-0.5">{formatBytes(document.size)}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-stone-500">Format</p>
              <p className="font-medium text-[#292524] truncate mt-0.5">{document.mimeType}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold uppercase text-stone-500">Uploaded</p>
              <p className="text-[#292524] mt-0.5">{formatDateTime(document.createdAt)}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-stone-500">Last Accessed</p>
              <p className="text-[#292524] mt-0.5">{formatDateTime(document.lastAccessedAt)}</p>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-stone-500 flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#A16207]" />
              File Verification Fingerprint
            </p>
            <p className="mt-1 rounded-xl bg-[#FFF8D6] border border-[#FDE68A] p-2.5 font-mono text-[11px] text-[#292524] break-all">
              {document.checksumSha256}
            </p>
          </div>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}
