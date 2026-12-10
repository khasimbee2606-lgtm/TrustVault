import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
import { MediaThumbnail } from '../components/MediaThumbnail';
import { OnboardingTour } from '../components/OnboardingTour';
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
  const [searchParams, setSearchParams] = useSearchParams();
  const forceTour = searchParams.get('tour') === '1';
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
        <div className="rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-card-enter">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] border border-[#EAB308]/40 px-3 py-1 text-xs font-bold text-[#A16207] mb-2">
              <ShieldCheck className="h-3.5 w-3.5" />
              Vault Active
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#292524]">
              Welcome back, {user?.name} 👋
            </h1>
            <p className="text-sm text-stone-600 mt-1">
              Manage your files, share securely by email, and review recent workspace activity.
            </p>
          </div>
          <button
            type="button"
            data-tour="quick-upload"
            onClick={() => setUploadOpen(true)}
            className="btn-yellow inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm shrink-0 cursor-pointer"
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
              <div key={n} className="h-36 rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] animate-pulse p-6" />
            ))}
          </div>
        ) : (
          <>
            {/* Overview Cards */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Storage Overview */}
              <div className="rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] p-6 shadow-sm card-hover-lift animate-card-enter">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#A16207]">
                    Storage Overview
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF08A] text-[#A16207]">
                    <HardDrive className="h-4 w-4" />
                  </div>
                </div>
                <p className="text-2xl font-bold text-[#292524]">
                  {formatBytes(summary?.storageUsed || 0)}
                  <span className="text-sm font-normal text-stone-600">
                    {' '}
                    / {formatBytes(summary?.storageQuota || 0)}
                  </span>
                </p>
                <div className="mt-3 h-2 w-full rounded-full bg-[#FFF8D6] overflow-hidden border border-[#FDE68A]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FACC15] to-[#A16207] transition-all"
                    style={{ width: `${Math.max(storagePercent, summary?.storageUsed > 0 ? 3 : 0)}%` }}
                  />
                </div>
                <p className="text-xs text-stone-600 mt-2">{storagePercent}% of private vault quota used</p>
              </div>

              {/* Total Documents */}
              <div
                className="rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] p-6 shadow-sm flex flex-col justify-between card-hover-lift animate-card-enter"
                style={{ animationDelay: '60ms' }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#A16207]">
                    Total Files
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF08A] text-[#A16207]">
                    <FileText className="h-4 w-4" />
                  </div>
                </div>
                <div className="my-3">
                  <p className="text-3xl font-bold text-[#292524]">
                    <AnimatedCounter value={summary?.totalDocuments ?? 0} />
                  </p>
                  <p className="text-xs text-stone-600 mt-1">
                    {summary?.trashedDocuments ?? 0} in Trash
                  </p>
                </div>
                <Link
                  to="/drive"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#A16207] hover:underline"
                >
                  Open My Drive <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {/* Shared Documents */}
              <div
                data-tour="share-info"
                className="rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] p-6 shadow-sm flex flex-col justify-between card-hover-lift animate-card-enter"
                style={{ animationDelay: '120ms' }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#A16207]">
                    Shared Files
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF08A] text-[#A16207]">
                    <Users className="h-4 w-4" />
                  </div>
                </div>
                <div className="my-3 flex items-baseline gap-6">
                  <div>
                    <p className="text-3xl font-bold text-[#292524]">
                      <AnimatedCounter value={summary?.sharedWithMeCount ?? 0} />
                    </p>
                    <p className="text-xs text-stone-600">Shared with me</p>
                  </div>
                  <div className="h-8 w-px bg-[#FDE68A]" />
                  <div>
                    <p className="text-3xl font-bold text-[#A16207]">
                      <AnimatedCounter value={summary?.sharedByMeCount ?? 0} />
                    </p>
                    <p className="text-xs text-stone-600">Shared by me</p>
                  </div>
                </div>
                <Link
                  to="/shared"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#A16207] hover:underline"
                >
                  View Shared Files <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Recently Uploaded & Recent Activity */}
            <div className="grid lg:grid-cols-12 gap-6">
              {/* Recently Uploaded Files */}
              <div className="lg:col-span-7 rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] shadow-sm overflow-hidden animate-card-enter">
                <div className="flex items-center justify-between px-6 py-4 border-b border-[#FDE68A] bg-[#FEF9C3]/40">
                  <h2 className="text-base font-bold text-[#292524]">Recently Uploaded Files</h2>
                  <Link to="/drive" className="text-xs font-bold text-[#A16207] hover:underline">
                    View all
                  </Link>
                </div>

                {!summary?.recentFiles?.length ? (
                  <div className="p-10 text-center">
                    <p className="text-sm font-medium text-stone-600">No files uploaded yet.</p>
                    <button
                      type="button"
                      onClick={() => setUploadOpen(true)}
                      className="mt-3 text-xs font-bold text-[#A16207] hover:underline cursor-pointer"
                    >
                      Upload your first file
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-[#FDE68A]">
                    {summary.recentFiles.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between gap-3 px-6 py-3.5 hover:bg-[#FEF08A]/45 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <MediaThumbnail doc={doc} compact onClick={() => setPreviewDoc(doc)} />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#292524] truncate">
                              {doc.name}
                            </p>
                            <p className="text-xs text-stone-600">
                              {formatBytes(doc.size)} • {formatDateTime(doc.createdAt)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            title="Preview"
                            className="rounded-lg p-2 text-stone-600 hover:bg-[#FEF08A] hover:text-[#292524] transition-colors cursor-pointer"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownload(doc)}
                            title="Download"
                            className="rounded-lg p-2 text-stone-600 hover:bg-[#FEF08A] hover:text-[#292524] transition-colors cursor-pointer"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setShareDoc(doc)}
                            title="Share"
                            className="rounded-lg p-2 text-stone-600 hover:bg-[#FEF08A] hover:text-[#292524] transition-colors cursor-pointer"
                          >
                            <Share2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Activity */}
              <div className="lg:col-span-5 rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] shadow-sm overflow-hidden animate-card-enter">
                <div className="flex items-center justify-between px-6 py-4 border-b border-[#FDE68A] bg-[#FEF9C3]/40">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[#A16207]" />
                    <h2 className="text-base font-bold text-[#292524]">Recent Activity</h2>
                  </div>
                  <Link
                    to="/audit-logs"
                    className="text-xs font-bold text-[#A16207] hover:underline"
                  >
                    Audit Logs
                  </Link>
                </div>

                {!summary?.recentActivity?.length ? (
                  <div className="p-10 text-center text-sm text-stone-500">
                    No activity recorded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-[#FDE68A]">
                    {summary.recentActivity.map((log) => (
                      <div key={log.id} className="px-6 py-3.5 hover:bg-[#FEF08A]/25 transition-colors">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#292524] bg-[#FEF08A] border border-[#EAB308]/35 px-2 py-0.5 rounded-md">
                            {formatActionLabel(log.action)}
                          </span>
                          <span className="text-[11px] text-stone-500">
                            {formatDateTime(log.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-stone-600 mt-1.5 truncate">
                          {log.documentNameSnapshot
                            ? `File: ${log.documentNameSnapshot}`
                            : `User: ${log.actor?.email || log.actorSnapshot}`}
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
      <OnboardingTour
        userId={user?.id}
        forceOpen={forceTour}
        onFinished={() => {
          if (forceTour) {
            searchParams.delete('tour');
            setSearchParams(searchParams, { replace: true });
          }
        }}
      />
    </AppLayout>
  );
}
