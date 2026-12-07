import React, { useEffect, useState, useCallback } from 'react';
import {
  X,
  Search,
  UserPlus,
  ShieldOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { formatShortDate } from '../utils/format';

export function ShareModal({ document, onClose, onUpdated }) {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [permission, setPermission] = useState('VIEW');
  const [permissions, setPermissions] = useState([]);
  const [loadingPerms, setLoadingPerms] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyUserId, setBusyUserId] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const showSuccessToast = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3500);
  };

  const loadPermissions = useCallback(async () => {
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
  }, [document?.id]);

  // Reset modal state cleanly whenever a different document is opened
  useEffect(() => {
    if (!document) return;
    setQuery('');
    setSearchResults([]);
    setSelectedUser(null);
    setPermission('VIEW');
    setError('');
    setToast('');
    loadPermissions();
  }, [document?.id, loadPermissions]);

  // Debounced user search
  useEffect(() => {
    if (!document || selectedUser) return;
    const trimmed = query.trim();
    if (trimmed.length < 1) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const data = await apiRequest(`/users/search?q=${encodeURIComponent(trimmed)}`);
        setSearchResults(data.users || []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query, selectedUser, document?.id]);

  if (!document) return null;

  const sharedUserIds = new Set(permissions.map((p) => p.user.id));

  const handleShare = async (e) => {
    e.preventDefault();
    setError('');

    let target = selectedUser;
    if (!target && query.trim()) {
      const lowered = query.trim().toLowerCase();
      target = searchResults.find((u) => u.email.toLowerCase() === lowered) || null;
      if (target) setSelectedUser(target);
    }

    if (!target) {
      setError('Please search and select a registered user from the dropdown list.');
      return;
    }

    if (sharedUserIds.has(target.id)) {
      setError(`${target.name} already has access. Update or revoke their permission below.`);
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest(`/documents/${document.id}/share`, {
        method: 'POST',
        body: { userId: target.id, permission },
        headers: { 'X-Idempotency-Key': `share-${document.id}-${target.id}-${Date.now()}` },
      });
      showSuccessToast(`Granted ${permission} access to ${target.name}.`);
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

  const handlePermissionChange = async (targetUser, newPermission) => {
    setError('');
    setBusyUserId(targetUser.id);
    try {
      await apiRequest(`/documents/${document.id}/share/${targetUser.id}`, {
        method: 'PATCH',
        body: { permission: newPermission },
        headers: {
          'X-Idempotency-Key': `update-perm-${document.id}-${targetUser.id}-${Date.now()}`,
        },
      });
      showSuccessToast(`Updated ${targetUser.name} to ${newPermission} access.`);
      await loadPermissions();
      onUpdated?.();
    } catch (err) {
      setError(err.message || 'Failed to update permission.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleRevoke = async (targetUserId, targetName) => {
    setError('');
    setBusyUserId(targetUserId);
    try {
      await apiRequest(`/documents/${document.id}/share/${targetUserId}`, {
        method: 'DELETE',
        headers: { 'X-Idempotency-Key': `revoke-${document.id}-${targetUserId}-${Date.now()}` },
      });
      showSuccessToast(`Access immediately revoked for ${targetName}.`);
      await loadPermissions();
      onUpdated?.();
    } catch (err) {
      setError(err.message || 'Failed to revoke access.');
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white border border-[#E5E7EB] shadow-xl overflow-hidden animate-modal-enter">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#1F2937] truncate">
              Share &ldquo;{document.name}&rdquo;
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Grant least-privilege access, update roles, or revoke permissions immediately.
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
            <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-[#DC2626] animate-toast-enter">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {toast && (
            <div className="flex items-center gap-2 rounded-xl bg-[#D1FAE5]/80 border border-[#047857]/30 px-3.5 py-2.5 text-sm font-medium text-[#064E3B] animate-toast-enter">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
              <span>{toast}</span>
            </div>
          )}

          <form
            onSubmit={handleShare}
            className="space-y-3 rounded-xl bg-[#F8F8F0] p-4 border border-[#E5E7EB]"
          >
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
                  setError('');
                  setQuery(e.target.value);
                }}
                placeholder="Search by user name or email..."
                className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-9 pr-9 py-2 text-sm text-[#1F2937] focus:border-[#047857] focus:outline-none focus:ring-2 focus:ring-[#D1FAE5]"
              />
              {searching && (
                <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-[#047857]" />
              )}
              {selectedUser && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUser(null);
                    setQuery('');
                  }}
                  className="absolute right-2.5 top-2 rounded-md p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                  title="Clear selection"
                >
                  <X className="h-4 w-4" />
                </button>
              )}

              {!selectedUser && query.trim().length >= 1 && !searching && (
                <div className="absolute z-20 mt-1 w-full rounded-xl border border-[#E5E7EB] bg-white shadow-lg max-h-48 overflow-y-auto animate-toast-enter">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-gray-500">
                      No matching registered users found.
                    </div>
                  ) : (
                    searchResults.map((u) => {
                      const alreadyShared = sharedUserIds.has(u.id);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          disabled={alreadyShared}
                          onClick={() => {
                            setSelectedUser(u);
                            setSearchResults([]);
                            setError('');
                          }}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 text-left text-sm transition-colors ${
                            alreadyShared
                              ? 'opacity-55 cursor-not-allowed bg-gray-50'
                              : 'hover:bg-[#D1FAE5]/40 cursor-pointer'
                          }`}
                        >
                          <div>
                            <p className="font-semibold text-[#1F2937]">{u.name}</p>
                            <p className="text-xs text-gray-500">{u.email}</p>
                          </div>
                          <span className="text-xs font-medium text-[#047857]">
                            {alreadyShared ? 'Already shared' : 'Select'}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <select
                value={permission}
                onChange={(e) => setPermission(e.target.value)}
                className="flex-1 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm font-medium text-[#1F2937] focus:border-[#047857] focus:outline-none transition-colors"
              >
                <option value="VIEW">VIEW — Preview only (no download)</option>
                <option value="DOWNLOAD">DOWNLOAD — Preview &amp; download</option>
              </select>

              <button
                type="submit"
                disabled={submitting || (!selectedUser && !query.trim())}
                className="btn-emerald inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Granting...
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    Grant Access
                  </>
                )}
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
                {permissions.map((p) => {
                  const isBusy = busyUserId === p.user.id;
                  return (
                    <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#1F2937] truncate">
                          {p.user.name}
                        </p>
                        <p className="text-xs text-gray-500 truncate">
                          {p.user.email} • Shared {formatShortDate(p.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label={`Permission for ${p.user.name}`}
                          value={p.permission}
                          disabled={isBusy}
                          onChange={(e) => handlePermissionChange(p.user, e.target.value)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                            p.permission === 'DOWNLOAD'
                              ? 'bg-[#D1FAE5] border-[#047857]/30 text-[#064E3B]'
                              : 'bg-gray-50 border-[#E5E7EB] text-gray-700'
                          }`}
                        >
                          <option value="VIEW">VIEW</option>
                          <option value="DOWNLOAD">DOWNLOAD</option>
                        </select>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRevoke(p.user.id, p.user.name)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-[#DC2626] hover:bg-red-100 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <ShieldOff className="h-3.5 w-3.5" />
                          )}
                          Revoke
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
