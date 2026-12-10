import React, { useEffect, useState, useCallback } from 'react';
import {
  UploadCloud,
  Search,
  LayoutGrid,
  List,
  ArrowUpDown,
  Eye,
  Download,
  Share2,
  Pencil,
  Trash2,
  Star,
  Info,
  FolderOpen,
} from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { UploadModal } from '../components/UploadModal';
import { ShareModal } from '../components/ShareModal';
import { PreviewModal } from '../components/PreviewModal';
import { FileDetailsModal } from '../components/FileDetailsModal';
import { FileTypeIcon } from '../components/FileIcon';
import { MediaThumbnail, isImageFile, isVideoFile } from '../components/MediaThumbnail';
import { ModalPortal } from '../components/ModalPortal';
import { apiRequest } from '../api/client';
import { formatBytes, formatShortDate } from '../utils/format';
import { downloadDocument } from '../utils/download';

export function MyDrivePage({ mode = 'drive' }) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('date');
  const [order, setOrder] = useState('desc');
  const [viewMode, setViewMode] = useState('grid');

  const [uploadOpen, setUploadOpen] = useState(false);
  const [shareDoc, setShareDoc] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [detailsDoc, setDetailsDoc] = useState(null);
  const [renamingDoc, setRenamingDoc] = useState(null);
  const [renameValue, setRenameValue] = useState('');

  const pageTitle =
    mode === 'starred' ? 'Starred Files' : mode === 'recent' ? 'Recent Files' : 'My Drive';
  const pageSubtitle =
    mode === 'starred'
      ? 'Files you marked for quick access'
      : mode === 'recent'
      ? 'Recently uploaded or accessed owned and shared files'
      : 'Files you own and files shared with you';

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('q', search.trim());
      params.set('sort', sort);
      params.set('order', order);
      if (mode === 'starred') params.set('starred', 'true');
      if (mode === 'recent') params.set('recent', 'true');

      const data = await apiRequest(`/documents?${params.toString()}`);
      setDocuments(data.documents || []);
    } catch (err) {
      setError(err.message || 'Failed to load files');
    } finally {
      setLoading(false);
    }
  }, [search, sort, order, mode]);

  useEffect(() => {
    const t = setTimeout(loadDocuments, 180);
    return () => clearTimeout(t);
  }, [loadDocuments]);

  const handleToggleStar = async (doc) => {
    try {
      await apiRequest(`/documents/${doc.id}`, {
        method: 'PATCH',
        body: { isStarred: !doc.isStarred },
      });
      loadDocuments();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRenameSubmit = async (e) => {
    e.preventDefault();
    if (!renamingDoc || !renameValue.trim()) return;
    try {
      await apiRequest(`/documents/${renamingDoc.id}`, {
        method: 'PATCH',
        body: { name: renameValue.trim() },
      });
      setRenamingDoc(null);
      setRenameValue('');
      loadDocuments();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (doc) => {
    try {
      await apiRequest(`/documents/${doc.id}`, {
        method: 'DELETE',
        headers: { 'X-Idempotency-Key': `trash-${doc.id}-${Date.now()}` },
      });
      loadDocuments();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDownload = async (doc) => {
    try {
      await downloadDocument(doc);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AppLayout onQuickUpload={() => setUploadOpen(true)}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#292524]">{pageTitle}</h1>
            <p className="text-sm text-stone-600 mt-0.5">{pageSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="btn-yellow inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm cursor-pointer"
          >
            <UploadCloud className="h-4 w-4" />
            Upload File
          </button>
        </div>

        {/* Toolbar */}
        <div className="rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#A16207]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search files by name..."
              className="w-full rounded-xl border border-[#FDE68A] bg-white pl-10 pr-4 py-2 text-sm text-[#292524] focus:border-[#EAB308] focus:outline-none focus:ring-2 focus:ring-[#FEF08A]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="rounded-xl border border-[#FDE68A] bg-white px-3 py-2 text-xs sm:text-sm font-medium text-[#292524] focus:border-[#EAB308] focus:outline-none"
            >
              <option value="date">Sort by Date</option>
              <option value="name">Sort by Name</option>
              <option value="size">Sort by Size</option>
            </select>

            <button
              type="button"
              onClick={() => setOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FDE68A] bg-white px-3 py-2 text-xs sm:text-sm font-medium text-[#292524] hover:bg-[#FEF08A] cursor-pointer"
            >
              <ArrowUpDown className="h-4 w-4 text-[#A16207]" />
              {order === 'asc' ? 'Asc' : 'Desc'}
            </button>

            <div className="inline-flex rounded-xl border border-[#FDE68A] bg-[#FFF8D6] p-1">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                  viewMode === 'grid' ? 'bg-[#FEF08A] text-[#292524] shadow-sm' : 'text-stone-600'
                }`}
                aria-label="Grid view"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                  viewMode === 'list' ? 'bg-[#FEF08A] text-[#292524] shadow-sm' : 'text-stone-600'
                }`}
                aria-label="List view"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-40 rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] animate-pulse" />
            ))}
          </div>
        ) : documents.length === 0 ? (
          <div className="rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] p-12 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEF08A] text-[#A16207] mb-3">
              <FolderOpen className="h-6 w-6" />
            </div>
            <h3 className="font-bold text-[#292524]">No files found</h3>
            <p className="text-sm text-stone-600 mt-1">
              {search
                ? 'Try clearing your search filter.'
                : 'Upload a document, image, or video to store it safely in your vault.'}
            </p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-page-enter">
            {documents.map((doc, idx) => {
              const hasThumb = isImageFile(doc) || isVideoFile(doc);
              const isOwner = doc.role === 'OWNER';
              const canDownload = isOwner || doc.role === 'DOWNLOAD';
              return (
                <div
                  key={doc.id}
                  style={{ animationDelay: `${Math.min(idx * 35, 240)}ms` }}
                  className="group rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] p-5 shadow-sm card-hover-lift hover:border-[#EAB308] flex flex-col justify-between animate-card-enter"
                >
                  <div>
                    {hasThumb && (
                      <MediaThumbnail doc={doc} onClick={() => setPreviewDoc(doc)} />
                    )}

                    <div className="flex items-start justify-between gap-3">
                      {!hasThumb ? (
                        <FileTypeIcon mimeType={doc.mimeType} name={doc.name} />
                      ) : (
                        <span className="inline-flex items-center rounded-md bg-[#FEF08A] border border-[#EAB308]/35 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#A16207]">
                          {isVideoFile(doc) ? 'Video' : 'Image'}
                        </span>
                      )}
                      {isOwner ? (
                        <button
                          type="button"
                          onClick={() => handleToggleStar(doc)}
                          title={doc.isStarred ? 'Remove star' : 'Star file'}
                          className="rounded-lg p-1.5 text-stone-400 hover:bg-[#FEF08A] cursor-pointer"
                        >
                          <Star
                            className={`h-4 w-4 transition-transform active:scale-125 ${
                              doc.isStarred ? 'fill-[#EAB308] text-[#EAB308]' : 'text-stone-400'
                            }`}
                          />
                        </button>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-[#FEF08A] border border-[#EAB308]/40 px-2.5 py-0.5 text-[10px] font-bold text-[#A16207]">
                          Shared • {doc.role}
                        </span>
                      )}
                    </div>

                    <h3
                      onClick={() => setPreviewDoc(doc)}
                      className="mt-3 font-semibold text-[#292524] text-sm truncate cursor-pointer hover:text-[#A16207]"
                      title={doc.name}
                    >
                      {doc.name}
                    </h3>
                    <div className="mt-1 flex items-center justify-between text-xs text-stone-600">
                      <span>{formatBytes(doc.size)}</span>
                      <span>{formatShortDate(doc.lastAccessedAt || doc.sharedAt || doc.createdAt)}</span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {isOwner ? (
                        <>
                          <span className="inline-flex items-center rounded-full bg-[#FFF8D6] border border-[#FDE68A] px-2.5 py-0.5 text-[11px] font-bold text-[#292524]">
                            Owned
                          </span>
                          {doc.sharedCount > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF08A] border border-[#EAB308]/35 px-2.5 py-0.5 text-[11px] font-bold text-[#A16207]">
                              Shared with {doc.sharedCount}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-[11px] text-stone-600 truncate">
                          Owner: <strong className="text-[#292524]">{doc.owner?.name}</strong> ({doc.owner?.email})
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#FDE68A] flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(doc)}
                      title="Preview"
                      className="rounded-lg p-1.5 text-stone-600 hover:bg-[#FEF08A] hover:text-[#292524] cursor-pointer"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    {canDownload && (
                      <button
                        type="button"
                        onClick={() => handleDownload(doc)}
                        title="Download"
                        className="rounded-lg p-1.5 text-stone-600 hover:bg-[#FEF08A] hover:text-[#292524] cursor-pointer"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                    )}
                    {isOwner && (
                      <>
                        <button
                          type="button"
                          onClick={() => setShareDoc(doc)}
                          title="Share & Permissions"
                          className="rounded-lg p-1.5 text-stone-600 hover:bg-[#FEF08A] hover:text-[#292524] cursor-pointer"
                        >
                          <Share2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingDoc(doc);
                            setRenameValue(doc.name);
                          }}
                          title="Rename"
                          className="rounded-lg p-1.5 text-stone-600 hover:bg-[#FEF08A] hover:text-[#292524] cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setDetailsDoc(doc)}
                      title="File Details"
                      className="rounded-lg p-1.5 text-stone-600 hover:bg-[#FEF08A] hover:text-[#292524] cursor-pointer"
                    >
                      <Info className="h-4 w-4" />
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => handleDelete(doc)}
                        title="Move to Trash"
                        className="rounded-lg p-1.5 text-stone-600 hover:bg-red-50 hover:text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] shadow-sm overflow-x-auto animate-page-enter">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#FDE68A] bg-[#FEF9C3]/50 text-xs font-bold uppercase text-[#A16207]">
                  <th className="py-3 px-4">File</th>
                  <th className="py-3 px-4">Size</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Access / Owner</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FDE68A] text-sm">
                {documents.map((doc) => {
                  const isOwner = doc.role === 'OWNER';
                  const canDownload = isOwner || doc.role === 'DOWNLOAD';
                  return (
                    <tr key={doc.id} className="hover:bg-[#FEF08A]/35 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <MediaThumbnail doc={doc} compact onClick={() => setPreviewDoc(doc)} />
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="font-semibold text-[#292524] hover:text-[#A16207] truncate max-w-xs text-left cursor-pointer"
                          >
                            {doc.name}
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-stone-600 whitespace-nowrap">{formatBytes(doc.size)}</td>
                      <td className="py-3 px-4 text-stone-600 whitespace-nowrap">
                        {formatShortDate(doc.lastAccessedAt || doc.sharedAt || doc.createdAt)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isOwner ? (
                          <div className="flex items-center gap-1.5">
                            <span className="rounded-full bg-[#FFF8D6] border border-[#FDE68A] px-2.5 py-0.5 text-xs font-bold text-[#292524]">
                              Owned
                            </span>
                            {doc.sharedCount > 0 && (
                              <span className="rounded-full bg-[#FEF08A] border border-[#EAB308]/35 px-2.5 py-0.5 text-xs font-bold text-[#A16207]">
                                Shared ({doc.sharedCount})
                              </span>
                            )}
                          </div>
                        ) : (
                          <div>
                            <span className="rounded-full bg-[#FEF08A] border border-[#EAB308]/40 px-2.5 py-0.5 text-xs font-bold text-[#A16207]">
                              Shared • {doc.role}
                            </span>
                            <p className="text-xs text-stone-500 mt-0.5">
                              {doc.owner?.name} ({doc.owner?.email})
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => handleToggleStar(doc)}
                              className="rounded-lg p-1.5 hover:bg-[#FEF08A] cursor-pointer"
                              title="Star"
                            >
                              <Star
                                className={`h-4 w-4 ${
                                  doc.isStarred ? 'fill-[#EAB308] text-[#EAB308]' : 'text-stone-400'
                                }`}
                              />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="rounded-lg p-1.5 text-stone-600 hover:bg-[#FEF08A] hover:text-[#292524] cursor-pointer"
                            title="Preview"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {canDownload && (
                            <button
                              type="button"
                              onClick={() => handleDownload(doc)}
                              className="rounded-lg p-1.5 text-stone-600 hover:bg-[#FEF08A] hover:text-[#292524] cursor-pointer"
                              title="Download"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                          )}
                          {isOwner && (
                            <>
                              <button
                                type="button"
                                onClick={() => setShareDoc(doc)}
                                className="rounded-lg p-1.5 text-stone-600 hover:bg-[#FEF08A] hover:text-[#292524] cursor-pointer"
                                title="Share"
                              >
                                <Share2 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingDoc(doc);
                                  setRenameValue(doc.name);
                                }}
                                className="rounded-lg p-1.5 text-stone-600 hover:bg-[#FEF08A] hover:text-[#292524] cursor-pointer"
                                title="Rename"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setDetailsDoc(doc)}
                            className="rounded-lg p-1.5 text-stone-600 hover:bg-[#FEF08A] hover:text-[#292524] cursor-pointer"
                            title="Details"
                          >
                            <Info className="h-4 w-4" />
                          </button>
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => handleDelete(doc)}
                              className="rounded-lg p-1.5 text-stone-600 hover:bg-red-50 hover:text-[#DC2626] cursor-pointer"
                              title="Move to Trash"
                            >
                              <Trash2 className="h-4 w-4" />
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

      {/* Rename Modal */}
      {renamingDoc && (
        <ModalPortal>
          <div className="modal-overlay">
            <form
              onSubmit={handleRenameSubmit}
              className="modal-content rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] p-6 shadow-xl space-y-4 animate-modal-enter"
              style={{ width: 'min(92vw, 440px)' }}
            >
              <h2 className="text-lg font-bold text-[#292524]">Rename File</h2>
              <input
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                autoFocus
                className="w-full rounded-xl border border-[#FDE68A] bg-white px-3.5 py-2.5 text-sm text-[#292524] focus:border-[#EAB308] focus:outline-none focus:ring-2 focus:ring-[#FEF08A]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRenamingDoc(null)}
                  className="rounded-xl border border-[#FDE68A] bg-[#FFF8D6] px-4 py-2 text-sm font-semibold text-[#292524] hover:bg-[#FEF08A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-yellow rounded-xl px-4 py-2 text-sm cursor-pointer"
                >
                  Save Name
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}

      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={loadDocuments}
      />
      <ShareModal
        document={shareDoc}
        onClose={() => setShareDoc(null)}
        onUpdated={loadDocuments}
      />
      <PreviewModal
        document={previewDoc}
        onClose={() => setPreviewDoc(null)}
        onDownload={handleDownload}
      />
      <FileDetailsModal
        document={detailsDoc}
        onClose={() => setDetailsDoc(null)}
      />
    </AppLayout>
  );
}
