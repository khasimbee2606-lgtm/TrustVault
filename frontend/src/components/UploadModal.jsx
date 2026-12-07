import React, { useRef, useState } from 'react';
import { UploadCloud, X, FileCheck2, AlertCircle } from 'lucide-react';
import { getApiBase } from '../api/client';
import { formatBytes } from '../utils/format';

const ACCEPTED_TYPES =
  '.pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.jpg,.jpeg,.png,.gif,.webp,.mp4,.webm,.mov,.txt,.md,.json';

export function UploadModal({ isOpen, onClose, onUploaded }) {
  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [customName, setCustomName] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const selectFile = (picked) => {
    if (!picked) return;
    setFile(picked);
    setCustomName(picked.name);
    setProgress(0);
    setError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a file to upload.');
      return;
    }

    setUploading(true);
    setProgress(0);
    setError('');

    const formData = new FormData();
    formData.append('file', file);
    if (customName.trim()) {
      formData.append('name', customName.trim());
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${getApiBase()}/documents/upload`);
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-Idempotency-Key', `upload-${crypto.randomUUID()}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        setProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText || '{}');
      } catch {
        data = {};
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        setProgress(100);
        setUploading(false);
        setFile(null);
        setCustomName('');
        onUploaded?.(data.document);
        onClose();
      } else {
        setUploading(false);
        setError(data.error || `Upload failed with status ${xhr.status}`);
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      setError('Network error occurred during upload.');
    };

    xhr.send(formData);
  };

  const handleClose = () => {
    if (uploading) return;
    setFile(null);
    setCustomName('');
    setProgress(0);
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white border border-[#E5E7EB] shadow-xl overflow-hidden animate-modal-enter">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
          <div>
            <h2 className="text-lg font-bold text-[#1F2937]">Upload to Private Vault</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Supports PDF, Word, Excel, PowerPoint, Images (JPG/PNG/GIF/WEBP), and Videos (MP4/WEBM/MOV).
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-[#DC2626]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              if (e.dataTransfer.files?.[0]) {
                selectFile(e.dataTransfer.files[0]);
              }
            }}
            onClick={() => !uploading && fileInputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
              dragActive
                ? 'border-[#047857] bg-[#D1FAE5]/30 scale-[1.01]'
                : 'border-[#E5E7EB] bg-[#F8F8F0]/60 hover:border-[#047857]/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_TYPES}
              className="hidden"
              onChange={(e) => selectFile(e.target.files?.[0])}
            />
            {file ? (
              <div className="flex flex-col items-center gap-2">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#047857]">
                  <FileCheck2 className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold text-[#1F2937] break-all">{file.name}</p>
                <p className="text-xs text-gray-500">
                  {formatBytes(file.size)} • {file.type || 'Detected by extension'}
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#047857]">
                  <UploadCloud className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold text-[#1F2937]">
                  Drop your document or media here, or{' '}
                  <span className="text-[#047857] underline">browse</span>
                </p>
                <p className="text-xs text-gray-500">
                  Maximum size 100 MB • Private authorized storage
                </p>
              </div>
            )}
          </div>

          {file && (
            <div>
              <label className="block text-xs font-semibold text-[#1F2937] mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                disabled={uploading}
                className="w-full rounded-xl border border-[#E5E7EB] px-3.5 py-2 text-sm text-[#1F2937] focus:border-[#047857] focus:outline-none focus:ring-2 focus:ring-[#D1FAE5]"
                placeholder="Document name"
              />
            </div>
          )}

          {uploading && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#064E3B]">
                <span>Uploading to private vault...</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#F8F8F0] border border-[#E5E7EB] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#047857] to-[#064E3B] transition-all duration-200"
                  style={{ width: `${Math.max(progress, 6)}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={uploading}
              className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium text-[#1F2937] hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!file || uploading}
              className="btn-emerald rounded-xl px-5 py-2 text-sm font-semibold cursor-pointer"
            >
              {uploading ? `Uploading (${progress}%)...` : 'Upload Document'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
