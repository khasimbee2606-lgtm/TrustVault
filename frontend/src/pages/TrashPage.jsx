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
          <h1 className="text-2xl font-bold text-[#292524]">Trash</h1>
          <p className="text-sm text-stone-600 mt-0.5">
            Trashed files are inaccessible to collaborators. Restore or permanently delete them below.
          </p>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="h-48 rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] animate-pulse" />
        ) : documents.length === 0 ? (
          <div className="rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] p-12 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEF08A] text-[#A16207] mb-3">
              <Trash2 className="h-6 w-6" />
            </div>
            <h3 className="font-bold text-[#292524]">Trash is empty</h3>
            <p className="text-sm text-stone-600 mt-1">
              Deleted files appear here before permanent removal.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] shadow-sm overflow-x-auto animate-page-enter">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#FDE68A] bg-[#FEF9C3]/50 text-xs font-bold uppercase text-[#A16207]">
                  <th className="py-3.5 px-5">File</th>
                  <th className="py-3.5 px-5">Size</th>
                  <th className="py-3.5 px-5">Moved to Trash</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FDE68A] text-sm">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-[#FEF08A]/35 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <FileTypeIcon mimeType={doc.mimeType} name={doc.name} />
                        <span className="font-semibold text-[#292524]">{doc.name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-stone-600">{formatBytes(doc.size)}</td>
                    <td className="py-3.5 px-5 text-stone-600">{formatDateTime(doc.trashedAt)}</td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRestore(doc)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAB308]/50 bg-[#FEF9C3] px-3 py-1.5 text-xs font-semibold text-[#292524] hover:bg-[#FEF08A] cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5 text-[#A16207]" />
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
