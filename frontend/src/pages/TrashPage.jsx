import React, { useEffect, useState, useCallback } from 'react';
import { Trash2, RotateCcw, AlertTriangle } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { FileTypeIcon } from '../components/FileIcon';
import { apiRequest } from '../api/client';
import { formatBytes, formatDateTime } from '../utils/format';

export function TrashPage() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTrash = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/documents/trash');
      setDocuments(data.documents || []);
    } catch (err) {
      setError(err.message || 'Failed to load Trash');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrash();
  }, [loadTrash]);

  const handleRestore = async (doc) => {
    try {
      await apiRequest(`/documents/${doc.id}/restore`, { method: 'POST' });
      loadTrash();
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePermanentDelete = async (doc) => {
    try {
      await apiRequest(`/documents/${doc.id}?permanent=true`, {
        method: 'DELETE',
        headers: { 'X-Idempotency-Key': `perm-del-${doc.id}-${Date.now()}` },
      });
      loadTrash();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#064E3B]">Trash</h1>
          <p className="text-sm text-gray-600 mt-0.5">
            Trashed files are inaccessible to collaborators. Restore or permanently delete them below.
          </p>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="h-48 rounded-2xl bg-white border border-[#E5E7EB] animate-pulse" />
        ) : documents.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#E5E7EB] p-12 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D1FAE5] text-[#047857] mb-3">
              <Trash2 className="h-6 w-6" />
            </div>
            <h3 className="font-bold text-[#1F2937]">Trash is empty</h3>
            <p className="text-sm text-gray-500 mt-1">
              Deleted documents appear here before permanent removal.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-[#E5E7EB] shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F8F8F0]/70 text-xs font-semibold uppercase text-gray-500">
                  <th className="py-3.5 px-5">Document</th>
                  <th className="py-3.5 px-5">Size</th>
                  <th className="py-3.5 px-5">Moved to Trash</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-sm">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-[#F8F8F0]/40">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <FileTypeIcon mimeType={doc.mimeType} name={doc.name} />
                        <span className="font-semibold text-[#1F2937]">{doc.name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-gray-600">{formatBytes(doc.size)}</td>
                    <td className="py-3.5 px-5 text-gray-600">{formatDateTime(doc.trashedAt)}</td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRestore(doc)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#047857]/30 bg-[#D1FAE5]/50 px-3 py-1.5 text-xs font-semibold text-[#064E3B] hover:bg-[#D1FAE5] cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePermanentDelete(doc)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-100 cursor-pointer"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Delete Forever
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
