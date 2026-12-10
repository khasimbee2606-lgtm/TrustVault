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
  Copy,
  Check,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { formatShortDate } from '../utils/format';
import { ModalPortal } from './ModalPortal';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function InvitationStatusBadge({ status }) {
  if (status === 'ACCEPTED') {
    return (
      <span className="rounded-full bg-[#FEF9C3] border border-[#EAB308]/50 px-2.5 py-0.5 text-[11px] font-bold text-[#A16207]">
        Accepted
      </span>
    );
  }
  if (status === 'REVOKED') {
    return (
      <span className="rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-[11px] font-bold text-[#DC2626]">
        Revoked
      </span>
    );
  }
  return (
    <span className="rounded-full bg-[#FEF08A] border border-[#EAB308]/50 px-2.5 py-0.5 text-[11px] font-bold text-[#292524]">
      Pending
    </span>
  );
}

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
  const [latestInviteLink, setLatestInviteLink] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const showSuccessToast = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 5000);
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
    setLatestInviteLink('');
    setCopiedLink(false);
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
  const pendingEmails = new Set(
    invitations.filter((i) => i.status === 'PENDING').map((i) => i.email.toLowerCase())
  );
  const trimmedQuery = query.trim();
  const isQueryValidEmail = EMAIL_REGEX.test(trimmedQuery);

  const handleShare = async (e) => {
    e.preventDefault();
    setError('');
    setLatestInviteLink('');
    setCopiedLink(false);

    let payload = null;
    let displayLabel = '';

    // Allow direct email entry without requiring dropdown selection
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
      const exactMatch = searchResults.find(
        (u) =>
          u.email.toLowerCase() === trimmedQuery.toLowerCase() ||
          u.name.toLowerCase() === trimmedQuery.toLowerCase()
      );
      if (exactMatch) {
        payload = { userId: exactMatch.id, permission };
        displayLabel = exactMatch.email;
      } else {
        setError('Please enter a valid email address.');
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
        if (res.inviteUrl) {
          setLatestInviteLink(res.inviteUrl);
        }
        const emailNote = res.emailStatus?.sent
          ? 'Invitation email sent via SMTP.'
          : 'Share the secure invitation link below so they can register and sign in.';
        showSuccessToast(`Pending ${permission} invitation created for ${displayLabel}. ${emailNote}`);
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
      setLatestInviteLink('');
      showSuccessToast(`Pending invitation revoked for ${inv.email}.`);
      await loadPermissions();
      onUpdated?.();
    } catch (err) {
      setError(err.message || 'Failed to revoke invitation.');
    } finally {
      setBusyId(null);
    }
  };

  const copyInviteLink = async () => {
    if (!latestInviteLink) return;
    await navigator.clipboard.writeText(latestInviteLink).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <ModalPortal>
      <div className="modal-overlay">
        <div className="modal-content rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] shadow-xl animate-modal-enter" style={{ width: 'min(92vw, 600px)' }}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#FDE68A] bg-[#FFF8D6]">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#292524] truncate">
              Share &ldquo;{document.name}&rdquo;
            </h2>
            <p className="text-xs text-[#A16207] mt-0.5">
              Enter any email address directly — registered users get immediate access, unregistered users get a secure invitation.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-[#FEF08A] hover:text-[#292524] cursor-pointer"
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
            <div className="rounded-xl bg-[#FEF9C3] border border-[#EAB308]/60 px-3.5 py-2.5 text-sm font-medium text-[#292524] animate-toast-enter space-y-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#A16207]" />
                <span>{toast}</span>
              </div>
              {latestInviteLink && (
                <div className="flex items-center gap-2 rounded-lg bg-[#FFFDF2] border border-[#FDE68A] px-2.5 py-1.5">
                  <input
                    type="text"
                    readOnly
                    value={latestInviteLink}
                    className="flex-1 bg-transparent text-xs font-mono text-[#292524] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={copyInviteLink}
                    className="inline-flex items-center gap-1 rounded-md bg-[#FACC15] hover:bg-[#FEF08A] px-2.5 py-1 text-xs font-bold text-[#292524] cursor-pointer"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedLink ? 'Copied' : 'Copy Link'}
                  </button>
                </div>
              )}
            </div>
          )}

          <form
            onSubmit={handleShare}
            className="space-y-3 rounded-xl bg-[#FFF8D6] p-4 border border-[#FDE68A]"
          >
            <label className="block text-xs font-bold uppercase tracking-wide text-[#A16207]">
              Recipient Email Address
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#A16207]" />
              <input
                type="text"
                value={selectedUser ? `${selectedUser.name} (${selectedUser.email})` : query}
                onChange={(e) => {
                  setSelectedUser(null);
                  setError('');
                  setQuery(e.target.value);
                }}
                placeholder="Enter any valid email (e.g. colleague@company.com)..."
                className="w-full rounded-xl border border-[#FDE68A] bg-[#FFFDF2] pl-9 pr-9 py-2 text-sm text-[#292524] focus:border-[#EAB308] focus:outline-none focus:ring-2 focus:ring-[#FEF08A]"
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
                  className="absolute right-2.5 top-2 rounded-md p-0.5 text-stone-500 hover:bg-[#FEF08A]"
                  title="Clear selection"
                >
                  <X className="h-4 w-4" />
                </button>
              )}

              {!selectedUser && trimmedQuery.length >= 1 && !searching && (searchResults.length > 0 || isQueryValidEmail) && (
                <div className="absolute z-20 mt-1 w-full rounded-xl border border-[#FDE68A] bg-[#FFFDF2] shadow-lg max-h-52 overflow-y-auto animate-toast-enter">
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
                            ? 'opacity-55 cursor-not-allowed bg-[#FFF8D6]/50'
                            : 'hover:bg-[#FEF08A] cursor-pointer'
                        }`}
                      >
                        <div>
                          <p className="font-semibold text-[#292524]">{u.name}</p>
                          <p className="text-xs text-stone-600">{u.email}</p>
                        </div>
                        <span className="text-xs font-bold text-[#A16207]">
                          {alreadyShared ? 'Already shared' : 'Select'}
                        </span>
                      </button>
                    );
                  })}

                  {searchResults.length === 0 && isQueryValidEmail && (
                    <div className="px-3.5 py-2.5 text-xs text-[#292524] bg-[#FEF9C3] flex items-center gap-2">
                      <Mail className="h-4 w-4 text-[#A16207] shrink-0" />
                      <span>
                        Unregistered email: click <strong>Grant Access</strong> to send a secure invitation to{' '}
                        <strong>{trimmedQuery}</strong>.
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <select
                value={permission}
                onChange={(e) => setPermission(e.target.value)}
                className="flex-1 rounded-xl border border-[#FDE68A] bg-[#FFFDF2] px-3.5 py-2 text-sm font-medium text-[#292524] focus:border-[#EAB308] focus:outline-none"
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
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#A16207] mb-2.5">
              Active Access ({permissions.length})
            </h3>

            {loadingPerms ? (
              <p className="text-sm text-stone-500 py-4 text-center">Loading permissions...</p>
            ) : permissions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#FDE68A] bg-[#FFF8D6]/50 p-5 text-center text-sm text-stone-600">
                No active collaborators yet.
              </div>
            ) : (
              <div className="divide-y divide-[#FDE68A] rounded-xl border border-[#FDE68A] bg-[#FFFDF2]">
                {permissions.map((p) => {
                  const isBusy = busyId === p.user.id;
                  return (
                    <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#FEF08A]/30 transition-colors">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#292524] truncate">
                          {p.user.name}
                        </p>
                        <p className="text-xs text-stone-600 truncate">
                          {p.user.email} • Shared {formatShortDate(p.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label={`Permission for ${p.user.name}`}
                          value={p.permission}
                          disabled={isBusy}
                          onChange={(e) => handlePermissionChange(p.user, e.target.value)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                            p.permission === 'DOWNLOAD'
                              ? 'bg-[#FEF08A] border-[#EAB308] text-[#292524]'
                              : 'bg-[#FFF8D6] border-[#FDE68A] text-[#292524]'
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

          {/* Email Invitations with Pending / Accepted / Revoked Status */}
          {invitations.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#A16207] mb-2.5 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                Email Invitations ({invitations.length})
              </h3>
              <div className="divide-y divide-[#FDE68A] rounded-xl border border-[#FDE68A] bg-[#FFF8D6]">
                {invitations.map((inv) => {
                  const isBusy = busyId === inv.id;
                  const isPending = inv.status === 'PENDING';
                  return (
                    <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-[#292524] truncate">
                            {inv.email}
                          </p>
                          <InvitationStatusBadge status={inv.status} />
                        </div>
                        <p className="text-xs text-[#A16207] mt-0.5">
                          {inv.status === 'ACCEPTED'
                            ? `Accepted ${formatShortDate(inv.acceptedAt)}`
                            : inv.status === 'REVOKED'
                            ? `Revoked ${formatShortDate(inv.revokedAt)}`
                            : `Invited ${formatShortDate(inv.createdAt)} • Must register with this email`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {isPending ? (
                          <>
                            <select
                              aria-label={`Invitation permission for ${inv.email}`}
                              value={inv.permission}
                              disabled={isBusy}
                              onChange={(e) => handleInvitationPermissionChange(inv, e.target.value)}
                              className="rounded-lg border border-[#FDE68A] bg-[#FFFDF2] px-2.5 py-1 text-xs font-bold text-[#292524] cursor-pointer"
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
                          </>
                        ) : (
                          <span className="rounded-lg border border-[#FDE68A] bg-[#FFFDF2] px-2.5 py-1 text-xs font-semibold text-stone-600">
                            {inv.permission}
                          </span>
                        )}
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
    </ModalPortal>
  );
}
