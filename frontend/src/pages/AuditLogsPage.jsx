import React, { useEffect, useState, useCallback } from 'react';
import { ShieldCheck, ShieldAlert, RefreshCw, Lock } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { apiRequest } from '../api/client';
import { formatDateTime, formatActionLabel } from '../utils/format';

const ACTION_FILTERS = [
  { value: 'ALL', label: 'All Security Events' },
  { value: 'USER_LOGIN', label: 'User Login' },
  { value: 'DOCUMENT_UPLOAD', label: 'Document Upload' },
  { value: 'DOCUMENT_SHARE', label: 'Document Sharing' },
  { value: 'DOCUMENT_ACCESS', label: 'Document Access' },
  { value: 'DOCUMENT_DOWNLOAD', label: 'Document Download' },
  { value: 'ACCESS_REVOKE', label: 'Access Revocation' },
  { value: 'DOCUMENT_DELETE', label: 'Document Deletion' },
];

export function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [verification, setVerification] = useState(null);
  const [actionFilter, setActionFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/audit-logs?action=${encodeURIComponent(actionFilter)}&limit=200`);
      setLogs(data.logs || []);
      setVerification(data.verification || null);
    } catch (err) {
      setError(err.message || 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  }, [actionFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#064E3B]">Security & Audit Logs</h1>
            <p className="text-sm text-gray-600 mt-0.5">
              Immutable, append-only ledger chained with SHA-256 cryptographic hashes.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm font-medium text-[#1F2937] focus:border-[#047857] focus:outline-none"
            >
              {ACTION_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={loadLogs}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm font-semibold text-[#064E3B] hover:bg-[#D1FAE5]/40 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Verify Chain
            </button>
          </div>
        </div>

        {/* Cryptographic Verification Banner */}
        {verification && (
          <div
            className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm ${
              verification.valid
                ? 'bg-white border-[#047857]/30'
                : 'bg-red-50 border-red-300'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                  verification.valid
                    ? 'bg-[#D1FAE5] text-[#16A34A]'
                    : 'bg-red-100 text-[#DC2626]'
                }`}
              >
                {verification.valid ? (
                  <ShieldCheck className="h-6 w-6" />
                ) : (
                  <ShieldAlert className="h-6 w-6" />
                )}
              </div>
              <div>
                <h2
                  className={`font-bold text-base ${
                    verification.valid ? 'text-[#064E3B]' : 'text-[#DC2626]'
                  }`}
                >
                  {verification.valid
                    ? 'SHA-256 Audit Chain Verified'
                    : 'Tampering Detected in Audit Chain'}
                </h2>
                <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
                  {verification.valid
                    ? `${verification.verifiedCount} of ${verification.totalEntries} ledger entries cryptographically verified with intact hash links.`
                    : `${verification.tamperedCount} tampered entry(s) detected starting at sequence #${verification.brokenAtSequence}.`}
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8F8F0] border border-[#E5E7EB] px-3 py-1 text-xs font-semibold text-[#064E3B] shrink-0">
              <Lock className="h-3.5 w-3.5 text-[#047857]" />
              Append-Only Ledger
            </span>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="h-64 rounded-2xl bg-white border border-[#E5E7EB] animate-pulse" />
        ) : logs.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#E5E7EB] p-12 text-center text-sm text-gray-500">
            No audit events recorded for the selected filter.
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-[#E5E7EB] shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F8F8F0]/70 text-xs font-semibold uppercase text-gray-500">
                  <th className="py-3.5 px-4">Seq</th>
                  <th className="py-3.5 px-4">Actor</th>
                  <th className="py-3.5 px-4">Action</th>
                  <th className="py-3.5 px-4">Document</th>
                  <th className="py-3.5 px-4">Timestamp</th>
                  <th className="py-3.5 px-4">SHA-256 Chain</th>
                  <th className="py-3.5 px-4 text-right">Audit Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-sm">
                {logs.map((log) => {
                  const verified = log.verificationStatus === 'VERIFIED';
                  return (
                    <tr key={log.id} className="hover:bg-[#F8F8F0]/40">
                      <td className="py-3.5 px-4 font-mono text-xs text-gray-500">
                        #{log.sequence}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#1F2937]">
                          {log.actor?.name || 'System User'}
                        </p>
                        <p className="text-xs text-gray-500 truncate max-w-[200px]">
                          {log.actor?.email || log.actorSnapshot}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="rounded-lg bg-[#D1FAE5]/70 px-2.5 py-1 text-xs font-semibold text-[#064E3B]">
                          {formatActionLabel(log.action)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {log.documentNameSnapshot ? (
                          <span className="font-medium text-[#1F2937]">
                            {log.documentNameSnapshot}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-gray-600 whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-gray-500">
                        {log.currentHash.slice(0, 14)}…
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {verified ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-xs font-semibold text-[#16A34A]">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            VERIFIED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-[#DC2626]">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            TAMPERED
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
