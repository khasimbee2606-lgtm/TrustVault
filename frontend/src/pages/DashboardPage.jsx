import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  UploadCloud,
  HardDrive,
  FileText,
  Users,
  ShieldCheck,
  Eye,
  Download,
  Share2,
  ArrowRight,
  Activity,
} from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { UploadModal } from '../components/UploadModal';
import { ShareModal } from '../components/ShareModal';
import { PreviewModal } from '../components/PreviewModal';
import { FileTypeIcon } from '../components/FileIcon';
import { MediaThumbnail } from '../components/MediaThumbnail';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatBytes, formatDateTime, formatActionLabel } from '../utils/format';
import { downloadDocument } from '../utils/download';

function AnimatedCounter({ value }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const target = Number(value || 0);
    if (target === 0) {
      setDisplay(0);
      return;
    }
    const duration = 450;
    const start = performance.now();
    let frameId;

    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value]);

  return <>{display}</>;
}

export function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [shareDoc, setShareDoc] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/documents/dashboard');
      setSummary(data);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleDownload = async (doc) => {
    try {
      await downloadDocument(doc);
      loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  const storagePercent = summary?.storageQuota
    ? Math.min(100, Math.round((summary.storageUsed / summary.storageQuota) * 100))
    : 0;

  return (
    <AppLayout onQuickUpload={() => setUploadOpen(true)}>
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="rounded-2xl bg-white border border-[#E5E7EB] p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-semibold text-[#064E3B] mb-2">
              <ShieldCheck className="h-3.5 w-3.5 text-[#047857]" />
              Vault Protection Active
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#064E3B]">
              Welcome back, {user?.name}
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Manage your private documents, inspect shared access, and verify cryptographic audit logs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="btn-emerald inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold shrink-0 cursor-pointer"
          >
            <UploadCloud className="h-4 w-4" />
            Quick Upload
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-36 rounded-2xl bg-white border border-[#E5E7EB] animate-pulse p-6" />
            ))}
          </div>
        ) : (
          <>
            {/* Overview Cards */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Storage Overview */}
              <div className="rounded-2xl bg-white border border-[#E5E7EB] p-6 shadow-sm card-hover-lift animate-card-enter">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Storage Overview
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#047857]">
                    <HardDrive className="h-4 w-4" />
                  </div>
                </div>
                <p className="text-2xl font-bold text-[#1F2937]">
                  {formatBytes(summary?.storageUsed || 0)}
                  <span className="text-sm font-normal text-gray-500">
                    {' '}
                    / {formatBytes(summary?.storageQuota || 0)}
                  </span>
                </p>
                <div className="mt-3 h-2 w-full rounded-full bg-[#F8F8F0] overflow-hidden border border-[#E5E7EB]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#047857] to-[#064E3B] transition-all"
                    style={{ width: `${Math.max(storagePercent, summary?.storageUsed > 0 ? 3 : 0)}%` }}
                  />
                </div>
                <p className="text-xs text-gray-500 mt-2">{storagePercent}% of private vault quota used</p>
              </div>

              {/* Total Documents */}
              <div
                className="rounded-2xl bg-white border border-[#E5E7EB] p-6 shadow-sm flex flex-col justify-between card-hover-lift animate-card-enter"
                style={{ animationDelay: '60ms' }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Total Documents
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#047857]">
                    <FileText className="h-4 w-4" />
                  </div>
                </div>
                <div className="my-3">
                  <p className="text-3xl font-bold text-[#1F2937]">
                    <AnimatedCounter value={summary?.totalDocuments ?? 0} />
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {summary?.trashedDocuments ?? 0} in Trash
                  </p>
                </div>
                <Link
                  to="/drive"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#047857] hover:underline"
                >
                  Open My Drive <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {/* Shared Documents */}
              <div
                className="rounded-2xl bg-white border border-[#E5E7EB] p-6 shadow-sm flex flex-col justify-between card-hover-lift animate-card-enter"
                style={{ animationDelay: '120ms' }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Shared Documents
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#047857]">
                    <Users className="h-4 w-4" />
                  </div>
                </div>
                <div className="my-3 flex items-baseline gap-6">
                  <div>
                    <p className="text-3xl font-bold text-[#1F2937]">
                      <AnimatedCounter value={summary?.sharedWithMeCount ?? 0} />
                    </p>
                    <p className="text-xs text-gray-500">Shared with me</p>
                  </div>
                  <div className="h-8 w-px bg-[#E5E7EB]" />
                  <div>
                    <p className="text-3xl font-bold text-[#047857]">
                      <AnimatedCounter value={summary?.sharedByMeCount ?? 0} />
                    </p>
                    <p className="text-xs text-gray-500">Shared by me</p>
                  </div>
                </div>
                <Link
                  to="/shared"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#047857] hover:underline"
                >
                  View Shared Files <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Recently Uploaded & Recent Activity */}
            <div className="grid lg:grid-cols-12 gap-6">
              {/* Recently Uploaded Files */}
              <div className="lg:col-span-7 rounded-2xl bg-white border border-[#E5E7EB] shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
                  <h2 className="text-base font-bold text-[#1F2937]">Recently Uploaded Files</h2>
                  <Link to="/drive" className="text-xs font-semibold text-[#047857] hover:underline">
                    View all
                  </Link>
                </div>

                {!summary?.recentFiles?.length ? (
                  <div className="p-10 text-center">
                    <p className="text-sm font-medium text-gray-600">No documents uploaded yet.</p>
                    <button
                      type="button"
                      onClick={() => setUploadOpen(true)}
                      className="mt-3 text-xs font-semibold text-[#047857] hover:underline cursor-pointer"
                    >
                      Upload your first file
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E5E7EB]">
                    {summary.recentFiles.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between gap-3 px-6 py-3.5 hover:bg-[#F8F8F0]/60 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <MediaThumbnail doc={doc} compact onClick={() => setPreviewDoc(doc)} />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#1F2937] truncate">
                              {doc.name}
                            </p>
                            <p className="text-xs text-gray-500">
                              {formatBytes(doc.size)} • {formatDateTime(doc.createdAt)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            title="Preview"
                            className="rounded-lg p-2 text-gray-500 hover:bg-[#D1FAE5]/60 hover:text-[#047857] transition-colors cursor-pointer"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownload(doc)}
                            title="Download"
                            className="rounded-lg p-2 text-gray-500 hover:bg-[#D1FAE5]/60 hover:text-[#047857] transition-colors cursor-pointer"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setShareDoc(doc)}
                            title="Share"
                            className="rounded-lg p-2 text-gray-500 hover:bg-[#D1FAE5]/60 hover:text-[#047857] transition-colors cursor-pointer"
                          >
                            <Share2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Security Activity */}
              <div className="lg:col-span-5 rounded-2xl bg-white border border-[#E5E7EB] shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[#047857]" />
                    <h2 className="text-base font-bold text-[#1F2937]">Recent Activity</h2>
                  </div>
                  <Link
                    to="/audit-logs"
                    className="text-xs font-semibold text-[#047857] hover:underline"
                  >
                    Audit Logs
                  </Link>
                </div>

                {!summary?.recentActivity?.length ? (
                  <div className="p-10 text-center text-sm text-gray-500">
                    No activity recorded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E5E7EB]">
                    {summary.recentActivity.map((log) => (
                      <div key={log.id} className="px-6 py-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#064E3B] bg-[#D1FAE5]/70 px-2 py-0.5 rounded-md">
                            {formatActionLabel(log.action)}
                          </span>
                          <span className="text-[11px] text-gray-400">
                            {formatDateTime(log.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-gray-600 mt-1.5 truncate">
                          {log.documentNameSnapshot
                            ? `Document: ${log.documentNameSnapshot}`
                            : `Actor: ${log.actor?.email || log.actorSnapshot}`}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={loadDashboard}
      />
      <ShareModal
        document={shareDoc}
        onClose={() => setShareDoc(null)}
        onUpdated={loadDashboard}
      />
      <PreviewModal
        document={previewDoc}
        onClose={() => setPreviewDoc(null)}
        onDownload={handleDownload}
      />
    </AppLayout>
  );
}
