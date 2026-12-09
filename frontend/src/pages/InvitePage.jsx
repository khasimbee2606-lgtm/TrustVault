import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  MailCheck,
  ShieldAlert,
  CheckCircle2,
  UserPlus,
  LogIn,
  ArrowRight,
  LogOut,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function InvitePage() {
  const { token } = useParams();
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [inviteInfo, setInviteInfo] = useState(null);
  const [loadingInfo, setLoadingInfo] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [acceptedDoc, setAcceptedDoc] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function fetchInvite() {
      setLoadingInfo(true);
      setError('');
      try {
        const data = await apiRequest(`/invitations/${encodeURIComponent(token)}`);
        if (!cancelled) setInviteInfo(data.invitation);
      } catch (err) {
        if (!cancelled) setError(err.message || 'Invalid invitation link');
      } finally {
        if (!cancelled) setLoadingInfo(false);
      }
    }
    fetchInvite();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleAccept = async () => {
    setAccepting(true);
    setError('');
    try {
      const data = await apiRequest(`/invitations/${encodeURIComponent(token)}/accept`, {
        method: 'POST',
      });
      setAcceptedDoc(data.document);
    } catch (err) {
      setError(err.message || 'Could not accept invitation');
    } finally {
      setAccepting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF4B8] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-lg flex flex-col items-center mb-6 animate-page-enter">
        <Link to="/">
          <Logo />
        </Link>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-lg animate-card-enter">
        <div className="rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] shadow-lg p-6 sm:p-8 space-y-5">
          {loadingInfo || authLoading ? (
            <div className="py-10 flex flex-col items-center gap-3">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#FEF08A] border-t-[#A16207]" />
              <p className="text-sm font-medium text-[#A16207]">Verifying invitation...</p>
            </div>
          ) : acceptedDoc ? (
            <div className="text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEF08A] text-[#A16207]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h1 className="text-xl font-bold text-[#292524]">Invitation Accepted</h1>
              <p className="text-sm text-stone-600">
                <strong>{acceptedDoc.name}</strong> has been added to your Shared With Me workspace.
              </p>
              <button
                type="button"
                onClick={() => navigate('/shared')}
                className="btn-yellow inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm cursor-pointer"
              >
                Open Shared With Me
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : error && !inviteInfo ? (
            <div className="text-center space-y-4">
              <ShieldAlert className="h-10 w-10 text-[#DC2626] mx-auto" />
              <h1 className="text-xl font-bold text-[#292524]">Invitation Unavailable</h1>
              <p className="text-sm text-[#DC2626]">{error}</p>
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FFF8D6] px-4 py-2 text-sm font-semibold text-[#292524] hover:bg-[#FEF08A]"
              >
                Return Home
              </Link>
            </div>
          ) : (
            <>
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FEF08A] text-[#A16207]">
                  <MailCheck className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-[#292524]">Shared File Invitation</h1>
                  <p className="text-xs text-[#A16207] mt-0.5">
                    Invited by {inviteInfo?.inviterName} • Permission: <strong>{inviteInfo?.permission}</strong>
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#FFF8D6] border border-[#FDE68A] p-4 text-sm space-y-1.5">
                <p>
                  <span className="text-stone-600">Invited Email:</span>{' '}
                  <strong className="text-[#292524]">{inviteInfo?.maskedEmail}</strong>
                </p>
                <p>
                  <span className="text-stone-600">Status:</span>{' '}
                  <strong className="text-[#A16207]">{inviteInfo?.status}</strong>
                </p>
              </div>

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
                  {error}
                </div>
              )}

              {inviteInfo?.status !== 'PENDING' ? (
                <div className="space-y-3">
                  <p className="text-sm text-stone-600">
                    {inviteInfo?.status === 'ACCEPTED'
                      ? 'This invitation has already been accepted. Sign in with the invited account to view the file in Shared With Me.'
                      : 'This invitation is no longer active.'}
                  </p>
                  <Link
                    to={user ? '/shared' : '/login'}
                    className="btn-yellow inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm w-full"
                  >
                    {user ? 'Go to Shared With Me' : 'Sign In'}
                  </Link>
                </div>
              ) : user ? (
                <div className="space-y-3">
                  <p className="text-sm text-stone-600">
                    Signed in as <strong>{user.email}</strong>. Click below to verify your email and unlock access.
                  </p>
                  <button
                    type="button"
                    disabled={accepting}
                    onClick={handleAccept}
                    className="btn-yellow w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 text-sm cursor-pointer"
                  >
                    {accepting ? 'Verifying...' : 'Accept Invitation'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await logout();
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FFF8D6] py-2.5 text-xs font-semibold text-[#292524] hover:bg-[#FEF08A] cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5 text-[#A16207]" />
                    Switch Account
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-stone-600">
                    For your protection, please register or sign in using the invited email address to access this shared file.
                  </p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <Link
                      to={`/register?invite=${encodeURIComponent(token)}`}
                      className="btn-yellow inline-flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-sm"
                    >
                      <UserPlus className="h-4 w-4" />
                      Create Account
                    </Link>
                    <Link
                      to={`/login?invite=${encodeURIComponent(token)}`}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FFF8D6] py-2.5 px-4 text-sm font-semibold text-[#292524] hover:bg-[#FEF08A]"
                    >
                      <LogIn className="h-4 w-4 text-[#A16207]" />
                      Sign In
                    </Link>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
