import React, { useEffect, useState, useCallback } from 'react';
import {
  X,
  Search,
  UserPlus,
  ShieldOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  Clock,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { formatShortDate } from '../utils/format';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ShareModal({ document, onClose, onUpdated }) {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [permission, setPermission] = useState('VIEW');
  const [permissions, setPermissions] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loadingPerms, setLoadingPerms] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const showSuccessToast = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 4000);
  };

  const loadPermissions = useCallback(async () => {
    if (!document) return;
    setLoadingPerms(true);
    try {
      const data = await apiRequest(`/documents/${document.id}/permissions`);
      setPermissions(data.permissions || []);
      setInvitations(data.invitations || []);
    } catch (err) {
      setError(err.message || 'Failed to load sharing permissions');
    } finally {
      setLoadingPerms(false);
    }
  }, [document?.id]);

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
    }, 180);

    return () => clearTimeout(timer);
  }, [query, selectedUser, document?.id]);

  if (!document) return null;

  const sharedUserIds = new Set(permissions.map((p) => p.user.id));
  const pendingEmails = new Set(invitations.map((i) => i.email.toLowerCase()));
  const trimmedQuery = query.trim();
  const isQueryValidEmail = EMAIL_REGEX.test(trimmedQuery);

  const handleShare = async (e) => {
    e.preventDefault();
    setError('');

    let payload = null;
    let displayLabel = '';

    if (selectedUser) {
      if (sharedUserIds.has(selectedUser.id)) {
        setError(`${selectedUser.name} already has access. Update or revoke it below.`);
        return;
      }
      payload = { userId: selectedUser.id, permission };
      displayLabel = selectedUser.email;
    } else if (isQueryValidEmail) {
      const normalized = trimmedQuery.toLowerCase();
      if (pendingEmails.has(normalized)) {
        setError(`${normalized} already has a pending invitation below.`);
        return;
      }
      payload = { email: normalized, permission };
      displayLabel = normalized;
    } else {
      const exactNameOrEmail = searchResults.find(
        (u) =>
          u.email.toLowerCase() === trimmedQuery.toLowerCase() ||
          u.name.toLowerCase() === trimmedQuery.toLowerCase()
      );
      if (exactNameOrEmail) {
        payload = { userId: exactNameOrEmail.id, permission };
        displayLabel = exactNameOrEmail.email;
      } else {
        setError('Enter a valid email address or select a registered user from the list.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await apiRequest(`/documents/${document.id}/share`, {
        method: 'POST',
        body: payload,
        headers: {
          'X-Idempotency-Key': `share-${document.id}-${displayLabel}-${Date.now()}`,
        },
      });

      if (res.type === 'invitation') {
        showSuccessToast(
          `Pending ${permission} invitation created for ${displayLabel}. They will gain access once they register and sign in.`
        );
      } else {
        showSuccessToast(`Granted ${permission} access to ${displayLabel}.`);
      }

      setSelectedUser(null);
      setQuery('');
      setSearchResults([]);
      await loadPermissions();
      onUpdated?.();
    } catch (err) {
      setError(err.message || 'Failed to grant access.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePermissionChange = async (targetUser, newPermission) => {
    setError('');
    setBusyId(targetUser.id);
    try {
      await apiRequest(`/documents/${document.id}/share/${targetUser.id}`, {
        method: 'PATCH',
        body: { permission: newPermission },
        headers: {
          'X-Idempotency-Key': `update-perm-${document.id}-${targetUser.id}-${Date.now()}`,
        },
      });
      showSuccessToast(`Updated ${targetUser.email} to ${newPermission} access.`);
      await loadPermissions();
      onUpdated?.();
    } catch (err) {
      setError(err.message || 'Failed to update permission.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async (targetUserId, targetLabel) => {
    setError('');
    setBusyId(targetUserId);
    try {
      await apiRequest(`/documents/${document.id}/share/${targetUserId}`, {
        method: 'DELETE',
        headers: { 'X-Idempotency-Key': `revoke-${document.id}-${targetUserId}-${Date.now()}` },
      });
      showSuccessToast(`Access immediately revoked for ${targetLabel}.`);
      await loadPermissions();
      onUpdated?.();
    } catch (err) {
      setError(err.message || 'Failed to revoke access.');
    } finally {
      setBusyId(null);
    }
  };

  const handleInvitationPermissionChange = async (inv, newPermission) => {
    setError('');
    setBusyId(inv.id);
    try {
      await apiRequest(`/documents/${document.id}/invitations/${inv.id}`, {
        method: 'PATCH',
        body: { permission: newPermission },
      });
      showSuccessToast(`Updated pending invitation for ${inv.email} to ${newPermission}.`);
      await loadPermissions();
      onUpdated?.();
    } catch (err) {
      setError(err.message || 'Failed to update pending invitation.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeInvitation = async (inv) => {
    setError('');
    setBusyId(inv.id);
    try {
      await apiRequest(`/documents/${document.id}/invitations/${inv.id}`, {
        method: 'DELETE',
      });
      showSuccessToast(`Pending invitation revoked for ${inv.email}.`);
      await loadPermissions();
      onUpdated?.();
    } catch (err) {
      setError(err.message || 'Failed to revoke invitation.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white border border-[#E7E5E4] shadow-xl overflow-hidden animate-modal-enter">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E5E4]">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#292524] truncate">
              Share &ldquo;{document.name}&rdquo;
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Share by email with registered users or send a pending invitation.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-[#FEF9C3]/60 hover:text-[#292524]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-[#DC2626] animate-toast-enter">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {toast && (
            <div className="flex items-center gap-2 rounded-xl bg-[#FEF9C3] border border-[#EAB308]/40 px-3.5 py-2.5 text-sm font-medium text-[#292524] animate-toast-enter">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#A16207]" />
              <span>{toast}</span>
            </div>
          )}

          <form
            onSubmit={handleShare}
            className="space-y-3 rounded-xl bg-[#FFFEF5] p-4 border border-[#E7E5E4]"
          >
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#A16207]">
              Recipient Email Address
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
              <input
                type="text"
                value={selectedUser ? `${selectedUser.name} (${selectedUser.email})` : query}
                onChange={(e) => {
                  setSelectedUser(null);
                  setError('');
                  setQuery(e.target.value);
                }}
                placeholder="Enter email address or search user..."
                className="w-full rounded-xl border border-[#E7E5E4] bg-white pl-9 pr-9 py-2 text-sm text-[#292524] focus:border-[#EAB308] focus:outline-none focus:ring-2 focus:ring-[#FEF9C3]"
              />
              {searching && (
                <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-[#A16207]" />
              )}
              {selectedUser && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUser(null);
                    setQuery('');
                  }}
                  className="absolute right-2.5 top-2 rounded-md p-0.5 text-stone-400 hover:bg-[#FEF9C3]/60 hover:text-[#292524]"
                  title="Clear selection"
                >
                  <X className="h-4 w-4" />
                </button>
              )}

              {!selectedUser && trimmedQuery.length >= 1 && !searching && (
                <div className="absolute z-20 mt-1 w-full rounded-xl border border-[#E7E5E4] bg-white shadow-lg max-h-52 overflow-y-auto animate-toast-enter">
                  {searchResults.map((u) => {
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
                            ? 'opacity-55 cursor-not-allowed bg-stone-50'
                            : 'hover:bg-[#FEF9C3]/60 cursor-pointer'
                        }`}
                      >
                        <div>
                          <p className="font-semibold text-[#292524]">{u.name}</p>
                          <p className="text-xs text-stone-500">{u.email}</p>
                        </div>
                        <span className="text-xs font-semibold text-[#A16207]">
                          {alreadyShared ? 'Already shared' : 'Select'}
                        </span>
                      </button>
                    );
                  })}

                  {searchResults.length === 0 && isQueryValidEmail && (
                    <div className="px-3.5 py-2.5 text-xs text-[#292524] bg-[#FEF9C3]/50 flex items-center gap-2">
                      <Mail className="h-4 w-4 text-[#A16207] shrink-0" />
                      <span>
                        No account found for <strong>{trimmedQuery}</strong>. Click{' '}
                        <strong>Grant Access</strong> to create a pending invitation.
                      </span>
                    </div>
                  )}

                  {searchResults.length === 0 && !isQueryValidEmail && (
                    <div className="px-4 py-3 text-xs text-stone-500">
                      No matching registered users. Enter a full email address to invite someone new.
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <select
                value={permission}
                onChange={(e) => setPermission(e.target.value)}
                className="flex-1 rounded-xl border border-[#E7E5E4] bg-white px-3.5 py-2 text-sm font-medium text-[#292524] focus:border-[#EAB308] focus:outline-none transition-colors"
              >
                <option value="VIEW">VIEW — Preview only (no download)</option>
                <option value="DOWNLOAD">DOWNLOAD — Preview &amp; download</option>
              </select>

              <button
                type="submit"
                disabled={submitting || (!selectedUser && !trimmedQuery)}
                className="btn-yellow inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm cursor-pointer"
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

          {/* Active Permissions */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500 mb-2.5">
              Active Access ({permissions.length})
            </h3>

            {loadingPerms ? (
              <p className="text-sm text-stone-500 py-4 text-center">Loading permissions...</p>
            ) : permissions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E7E5E4] p-5 text-center text-sm text-stone-500">
                No active collaborators yet.
              </div>
            ) : (
              <div className="divide-y divide-[#E7E5E4] rounded-xl border border-[#E7E5E4]">
                {permissions.map((p) => {
                  const isBusy = busyId === p.user.id;
                  return (
                    <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#292524] truncate">
                          {p.user.name}
                        </p>
                        <p className="text-xs text-stone-500 truncate">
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
                              ? 'bg-[#FEF9C3] border-[#EAB308]/50 text-[#292524]'
                              : 'bg-[#FFFEF5] border-[#E7E5E4] text-stone-700'
                          }`}
                        >
                          <option value="VIEW">VIEW</option>
                          <option value="DOWNLOAD">DOWNLOAD</option>
                        </select>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRevoke(p.user.id, p.user.email)}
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

          {/* Pending Invitations */}
          {invitations.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500 mb-2.5 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#A16207]" />
                Pending Email Invitations ({invitations.length})
              </h3>
              <div className="divide-y divide-[#E7E5E4] rounded-xl border border-[#EAB308]/40 bg-[#FFFEF5]">
                {invitations.map((inv) => {
                  const isBusy = busyId === inv.id;
                  return (
                    <div key={inv.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#292524] truncate">
                          {inv.email}
                        </p>
                        <p className="text-xs text-[#A16207]">
                          Pending account registration • Invited {formatShortDate(inv.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label={`Invitation permission for ${inv.email}`}
                          value={inv.permission}
                          disabled={isBusy}
                          onChange={(e) => handleInvitationPermissionChange(inv, e.target.value)}
                          className="rounded-lg border border-[#EAB308]/50 bg-white px-2.5 py-1 text-xs font-semibold text-[#292524] cursor-pointer"
                        >
                          <option value="VIEW">VIEW</option>
                          <option value="DOWNLOAD">DOWNLOAD</option>
                        </select>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRevokeInvitation(inv)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-[#DC2626] hover:bg-red-100 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <ShieldOff className="h-3.5 w-3.5" />
                          Revoke
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
