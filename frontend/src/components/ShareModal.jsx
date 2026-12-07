import React, { useEffect, useState } from 'react';
import { X, Search, UserPlus, ShieldOff, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import { formatShortDate } from '../utils/format';

export function ShareModal({ document, onClose, onUpdated }) {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [permission, setPermission] = useState('VIEW');
  const [permissions, setPermissions] = useState([]);
  const [loadingPerms, setLoadingPerms] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadPermissions = async () => {
    if (!document) return;
    setLoadingPerms(true);
    try {
      const data = await apiRequest(`/documents/${document.id}/permissions`);
      setPermissions(data.permissions || []);
    } catch (err) {
      setError(err.message || 'Failed to load sharing permissions');
    } finally {
      setLoadingPerms(false);
    }
  };

  useEffect(() => {
    loadPermissions();
  }, [document?.id]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const data = await apiRequest(`/users/search?q=${encodeURIComponent(trimmed)}`);
        setSearchResults(data.users || []);
      } catch {
        setSearchResults([]);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  if (!document) return null;

  const handleShare = async (e) => {
    e.preventDefault();
    if (!selectedUser) {
      setError('Please search and select a registered user.');
      return;
    }
    setSubmitting(true);
    setError('');
    setFeedback('');
    try {
      await apiRequest(`/documents/${document.id}/share`, {
        method: 'POST',
        body: { userId: selectedUser.id, permission },
        headers: { 'X-Idempotency-Key': `share-${document.id}-${selectedUser.id}-${Date.now()}` },
      });
      setFeedback(`Granted ${permission} access to ${selectedUser.name}.`);
      setSelectedUser(null);
      setQuery('');
      setSearchResults([]);
      await loadPermissions();
      onUpdated?.();
    } catch (err) {
      setError(err.message || 'Failed to share document.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (targetUserId, targetName) => {
    setError('');
    setFeedback('');
    try {
      await apiRequest(`/documents/${document.id}/share/${targetUserId}`, {
        method: 'DELETE',
        headers: { 'X-Idempotency-Key': `revoke-${document.id}-${targetUserId}-${Date.now()}` },
      });
      setFeedback(`Access immediately revoked for ${targetName}.`);
      await loadPermissions();
      onUpdated?.();
    } catch (err) {
      setError(err.message || 'Failed to revoke access.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white border border-[#E5E7EB] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#1F2937] truncate">
              Share "{document.name}"
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Grant least-privilege access or revoke permissions immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-[#DC2626]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {feedback && (
            <div className="flex items-center gap-2 rounded-xl bg-[#D1FAE5]/60 border border-[#047857]/25 px-3.5 py-2.5 text-sm text-[#064E3B]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
              <span>{feedback}</span>
            </div>
          )}

          <form onSubmit={handleShare} className="space-y-3 rounded-xl bg-[#F8F8F0] p-4 border border-[#E5E7EB]">
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#064E3B]">
              Add Registered User
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={selectedUser ? `${selectedUser.name} (${selectedUser.email})` : query}
                onChange={(e) => {
                  setSelectedUser(null);
                  setQuery(e.target.value);
                }}
                placeholder="Search by user name or email..."
                className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-9 pr-4 py-2 text-sm text-[#1F2937] focus:border-[#047857] focus:outline-none focus:ring-2 focus:ring-[#D1FAE5]"
              />

              {searchResults.length > 0 && !selectedUser && (
                <div className="absolute z-20 mt-1 w-full rounded-xl border border-[#E5E7EB] bg-white shadow-lg max-h-48 overflow-y-auto">
                  {searchResults.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setSelectedUser(u);
                        setSearchResults([]);
                      }}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 text-left text-sm hover:bg-[#D1FAE5]/40 transition-colors"
                    >
                      <div>
                        <p className="font-semibold text-[#1F2937]">{u.name}</p>
                        <p className="text-xs text-gray-500">{u.email}</p>
                      </div>
                      <span className="text-xs font-medium text-[#047857]">Select</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <select
                value={permission}
                onChange={(e) => setPermission(e.target.value)}
                className="rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm font-medium text-[#1F2937] focus:border-[#047857] focus:outline-none"
              >
                <option value="VIEW">VIEW — Preview only (no download)</option>
                <option value="DOWNLOAD">DOWNLOAD — Preview & download</option>
              </select>

              <button
                type="submit"
                disabled={submitting || !selectedUser}
                className="btn-emerald inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                {submitting ? 'Sharing...' : 'Grant Access'}
              </button>
            </div>
          </form>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-3">
              Active Permissions ({permissions.length})
            </h3>

            {loadingPerms ? (
              <p className="text-sm text-gray-500 py-4 text-center">Loading permissions...</p>
            ) : permissions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E5E7EB] p-6 text-center text-sm text-gray-500">
                This document is private. No external users currently have access.
              </div>
            ) : (
              <div className="divide-y divide-[#E5E7EB] rounded-xl border border-[#E5E7EB]">
                {permissions.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1F2937] truncate">{p.user.name}</p>
                      <p className="text-xs text-gray-500 truncate">
                        {p.user.email} • Shared {formatShortDate(p.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          p.permission === 'DOWNLOAD'
                            ? 'bg-[#D1FAE5] text-[#064E3B]'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {p.permission}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRevoke(p.user.id, p.user.name)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-[#DC2626] hover:bg-red-100 transition-colors cursor-pointer"
                      >
                        <ShieldOff className="h-3.5 w-3.5" />
                        Revoke
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
