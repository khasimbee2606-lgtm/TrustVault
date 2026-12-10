import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  KeyRound,
  User,
  Monitor,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Calendar,
  HardDrive,
  Compass,
} from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { getOnboardingStorageKey } from '../components/OnboardingTour';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatBytes, formatDateTime, formatShortDate } from '../utils/format';

export function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState(user?.name || '');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');

  const [sessions, setSessions] = useState([]);

  const loadSessions = async () => {
    try {
      const data = await apiRequest('/auth/sessions');
      setSessions(data.sessions || []);
    } catch {
      setSessions([]);
    }
  };

  useEffect(() => {
    refreshUser();
    loadSessions();
  }, [refreshUser]);

  useEffect(() => {
    setName(user?.name || '');
  }, [user?.name]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    try {
      await apiRequest('/auth/profile', {
        method: 'PATCH',
        body: { name },
      });
      await refreshUser();
      setProfileMsg('Profile updated successfully.');
    } catch (err) {
      setProfileErr(err.message);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwdMsg('');
    setPwdErr('');
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setPwdMsg('Password changed and other active sessions signed out.');
      loadSessions();
    } catch (err) {
      setPwdErr(err.message);
    }
  };

  const handleRevokeOthers = async () => {
    await apiRequest('/auth/sessions/other', { method: 'DELETE' });
    loadSessions();
  };

  const storagePercent = user?.storageQuota
    ? Math.min(100, Math.round(((user.storageUsed || 0) / user.storageQuota) * 100))
    : 0;

  return (
    <AppLayout>
      <div className="space-y-6 max-w-4xl">
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-[#292524]">Profile &amp; Account Settings</h1>
              <p className="text-sm text-stone-600 mt-0.5">
                Manage your personal details, password, and active login sessions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (user?.id) {
                  localStorage.removeItem(getOnboardingStorageKey(user.id));
                }
                navigate('/dashboard?tour=1');
              }}
              className="btn-yellow inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm shrink-0 cursor-pointer"
            >
              <Compass className="h-4 w-4" />
              Take a Tour
            </button>
          </div>
        </div>

        {/* Profile Overview Card with Avatar */}
        <div className="rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] p-6 sm:p-7 shadow-sm card-hover-lift animate-card-enter flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#EAB308] to-[#A16207] text-2xl font-extrabold text-white shadow-sm ring-4 ring-[#FEF9C3]">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-[#292524] truncate">{user?.name}</h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF9C3] border border-[#EAB308]/40 px-2.5 py-0.5 text-xs font-semibold text-[#A16207]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verified Account
                </span>
              </div>
              <p className="text-sm text-stone-600 truncate mt-0.5">{user?.email}</p>
              <p className="text-xs text-stone-400 flex items-center gap-1.5 mt-1">
                <Calendar className="h-3.5 w-3.5 text-[#A16207]" />
                Member since {formatShortDate(user?.createdAt)}
              </p>
            </div>
          </div>

          <div className="sm:w-64 rounded-xl bg-[#FFF8D6] border border-[#FDE68A] p-4 shrink-0">
            <div className="flex items-center justify-between text-xs font-semibold text-stone-600 mb-1.5">
              <span className="inline-flex items-center gap-1">
                <HardDrive className="h-3.5 w-3.5 text-[#A16207]" />
                Vault Storage
              </span>
              <span>{storagePercent}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-white border border-[#FDE68A] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#EAB308] to-[#A16207] transition-all duration-300"
                style={{ width: `${Math.max(storagePercent, user?.storageUsed > 0 ? 4 : 0)}%` }}
              />
            </div>
            <p className="text-xs text-stone-500 mt-1.5">
              <strong className="text-[#292524]">{formatBytes(user?.storageUsed || 0)}</strong> of{' '}
              {formatBytes(user?.storageQuota || 0)} used
            </p>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Edit Profile */}
          <form
            onSubmit={handleProfileSave}
            className="rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] p-6 shadow-sm space-y-4 animate-card-enter"
          >
            <div className="flex items-center gap-2 text-[#292524] font-bold">
              <User className="h-4 w-4 text-[#A16207]" />
              <h2>Personal Details</h2>
            </div>

            {profileErr && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-[#DC2626]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {profileErr}
              </div>
            )}
            {profileMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-[#FEF9C3] border border-[#EAB308]/40 p-3 text-xs text-[#292524]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#A16207]" />
                {profileMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                Display Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[#E7E5E4] px-3.5 py-2 text-sm text-[#292524] focus:border-[#EAB308] focus:outline-none focus:ring-2 focus:ring-[#FEF9C3]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="w-full rounded-xl border border-[#E7E5E4] bg-[#FFFEF5] px-3.5 py-2 text-sm text-stone-500"
              />
            </div>

            <button
              type="submit"
              className="btn-yellow rounded-xl px-4 py-2 text-sm cursor-pointer"
            >
              Save Changes
            </button>
          </form>

          {/* Change Password */}
          <form
            onSubmit={handlePasswordChange}
            className="rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] p-6 shadow-sm space-y-4 animate-card-enter"
            style={{ animationDelay: '60ms' }}
          >
            <div className="flex items-center gap-2 text-[#292524] font-bold">
              <KeyRound className="h-4 w-4 text-[#A16207]" />
              <h2>Change Password</h2>
            </div>

            {pwdErr && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-[#DC2626]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {pwdErr}
              </div>
            )}
            {pwdMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-[#FEF9C3] border border-[#EAB308]/40 p-3 text-xs text-[#292524]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#A16207]" />
                {pwdMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                Current Password
              </label>
              <input
                type={showPwd ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="w-full rounded-xl border border-[#E7E5E4] px-3.5 py-2 text-sm focus:border-[#EAB308] focus:outline-none focus:ring-2 focus:ring-[#FEF9C3]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  placeholder="Min 8 chars, letter + number"
                  className="w-full rounded-xl border border-[#E7E5E4] pl-3.5 pr-10 py-2 text-sm focus:border-[#EAB308] focus:outline-none focus:ring-2 focus:ring-[#FEF9C3]"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((p) => !p)}
                  className="absolute right-3 top-2 text-stone-400 hover:text-[#A16207]"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn-yellow rounded-xl px-4 py-2 text-sm cursor-pointer"
            >
              Update Password
            </button>
          </form>
        </div>

        {/* Active Sessions */}
        <div className="rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] shadow-sm overflow-hidden animate-card-enter">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-b border-[#FDE68A] bg-[#FEF9C3]/40">
            <div className="flex items-center gap-2 font-bold text-[#292524]">
              <Monitor className="h-4 w-4 text-[#A16207]" />
              <h2>Active Sessions ({sessions.length})</h2>
            </div>
            {sessions.length > 1 && (
              <button
                type="button"
                onClick={handleRevokeOthers}
                className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-100 cursor-pointer"
              >
                Sign Out Other Devices
              </button>
            )}
          </div>

          <div className="divide-y divide-[#FDE68A]">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-4 px-6 py-3.5 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-[#292524] truncate">
                    {s.userAgent || 'Browser Session'}
                  </p>
                  <p className="text-xs text-stone-500">
                    IP: {s.ipAddress || 'Unknown'} • Signed in {formatDateTime(s.createdAt)}
                  </p>
                </div>
                {s.isCurrent && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF9C3] border border-[#EAB308]/40 px-2.5 py-0.5 text-xs font-semibold text-[#A16207] shrink-0">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Current Session
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
