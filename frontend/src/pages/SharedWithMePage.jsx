import React, { useEffect, useState, useCallback } from 'react';
import { Eye, Download, Lock, Users, Search } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { PreviewModal } from '../components/PreviewModal';
import { MediaThumbnail } from '../components/MediaThumbnail';
import { apiRequest } from '../api/client';
import { formatBytes, formatShortDate } from '../utils/format';
import { downloadDocument } from '../utils/download';

export function SharedWithMePage() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [previewDoc, setPreviewDoc] = useState(null);

  const loadShared = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
      const data = await apiRequest(`/documents/shared${qs}`);
      setDocuments(data.documents || []);
    } catch (err) {
      setError(err.message || 'Failed to load shared files');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadShared, 180);
    return () => clearTimeout(t);
  }, [loadShared]);

  const handleDownload = async (doc) => {
    try {
      await downloadDocument(doc);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#292524]">Shared With Me</h1>
            <p className="text-sm text-stone-600 mt-0.5">
              Files shared with your account by other TrustVault users.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search shared files..."
              className="w-full rounded-xl border border-[#E7E5E4] bg-white pl-10 pr-4 py-2 text-sm text-[#292524] focus:border-[#EAB308] focus:outline-none focus:ring-2 focus:ring-[#FEF9C3]"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="h-56 rounded-2xl bg-white border border-[#E7E5E4] animate-pulse" />
        ) : documents.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#E7E5E4] p-12 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEF9C3] text-[#A16207] mb-3">
              <Users className="h-6 w-6" />
            </div>
            <h3 className="font-bold text-[#292524]">No shared files</h3>
            <p className="text-sm text-stone-500 mt-1">
              Files shared with your email address will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-[#E7E5E4] shadow-sm overflow-x-auto animate-page-enter">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7E5E4] bg-[#FFFEF5] text-xs font-semibold uppercase text-stone-500">
                  <th className="py-3.5 px-5">File Name</th>
                  <th className="py-3.5 px-5">Owner</th>
                  <th className="py-3.5 px-5">Permission Level</th>
                  <th className="py-3.5 px-5">Shared Date</th>
                  <th className="py-3.5 px-5 text-right">Available Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5E4] text-sm">
                {documents.map((doc) => {
                  const canDownload = doc.permission === 'DOWNLOAD';
                  return (
                    <tr key={doc.id} className="hover:bg-[#FEF9C3]/20">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <MediaThumbnail doc={doc} compact onClick={() => setPreviewDoc(doc)} />
                          <div>
                            <p className="font-semibold text-[#292524]">{doc.name}</p>
                            <p className="text-xs text-stone-500">{formatBytes(doc.size)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-5">
                        <p className="font-medium text-[#292524]">{doc.owner?.name}</p>
                        <p className="text-xs text-stone-500">{doc.owner?.email}</p>
                      </td>
                      <td className="py-3.5 px-5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            canDownload
                              ? 'bg-[#FEF9C3] border border-[#EAB308]/40 text-[#292524]'
                              : 'bg-stone-100 border border-[#E7E5E4] text-stone-700'
                          }`}
                        >
                          {!canDownload && <Lock className="h-3 w-3 text-[#A16207]" />}
                          {doc.permission}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-stone-600 whitespace-nowrap">
                        {formatShortDate(doc.sharedAt)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E5E4] bg-white px-3 py-1.5 text-xs font-semibold text-[#292524] hover:border-[#EAB308] hover:bg-[#FEF9C3]/40 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Preview
                          </button>
                          {canDownload && (
                            <button
                              type="button"
                              onClick={() => handleDownload(doc)}
                              className="btn-yellow inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs cursor-pointer"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <PreviewModal
        document={previewDoc}
        onClose={() => setPreviewDoc(null)}
        onDownload={handleDownload}
      />
    </AppLayout>
  );
}
