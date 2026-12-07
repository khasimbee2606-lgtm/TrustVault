import React, { useEffect, useState } from 'react';
import { KeyRound, User, Monitor, ShieldCheck, AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatBytes, formatDateTime } from '../utils/format';

export function SettingsPage() {
  const { user, refreshUser } = useAuth();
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
    setName(user?.name || '');
    loadSessions();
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
      setPwdMsg('Password changed and other active sessions revoked.');
      loadSessions();
    } catch (err) {
      setPwdErr(err.message);
    }
  };

  const handleRevokeOthers = async () => {
    await apiRequest('/auth/sessions/other', { method: 'DELETE' });
    loadSessions();
  };

  return (
    <AppLayout>
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="text-2xl font-bold text-[#064E3B]">Account & Security Settings</h1>
          <p className="text-sm text-gray-600 mt-0.5">
            Manage your profile, password credentials, and active server-side sessions.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Profile */}
          <form
            onSubmit={handleProfileSave}
            className="rounded-2xl bg-white border border-[#E5E7EB] p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2 text-[#064E3B] font-bold">
              <User className="h-4 w-4 text-[#047857]" />
              <h2>Profile Information</h2>
            </div>

            {profileErr && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-[#DC2626]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {profileErr}
              </div>
            )}
            {profileMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-[#D1FAE5]/60 p-3 text-xs text-[#064E3B]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                {profileMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">
                Display Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] px-3.5 py-2 text-sm focus:border-[#047857] focus:outline-none focus:ring-2 focus:ring-[#D1FAE5]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F8F0] px-3.5 py-2 text-sm text-gray-500"
              />
            </div>

            <div className="pt-1 text-xs text-gray-500">
              Storage Used: <strong className="text-[#1F2937]">{formatBytes(user?.storageUsed || 0)}</strong> of{' '}
              {formatBytes(user?.storageQuota || 0)}
            </div>

            <button
              type="submit"
              className="btn-emerald rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer"
            >
              Save Changes
            </button>
          </form>

          {/* Change Password */}
          <form
            onSubmit={handlePasswordChange}
            className="rounded-2xl bg-white border border-[#E5E7EB] p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2 text-[#064E3B] font-bold">
              <KeyRound className="h-4 w-4 text-[#047857]" />
              <h2>Change Password</h2>
            </div>

            {pwdErr && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-[#DC2626]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {pwdErr}
              </div>
            )}
            {pwdMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-[#D1FAE5]/60 p-3 text-xs text-[#064E3B]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                {pwdMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">
                Current Password
              </label>
              <input
                type={showPwd ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="w-full rounded-xl border border-[#E5E7EB] px-3.5 py-2 text-sm focus:border-[#047857] focus:outline-none focus:ring-2 focus:ring-[#D1FAE5]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  placeholder="Min 8 chars, letter + number"
                  className="w-full rounded-xl border border-[#E5E7EB] pl-3.5 pr-10 py-2 text-sm focus:border-[#047857] focus:outline-none focus:ring-2 focus:ring-[#D1FAE5]"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((p) => !p)}
                  className="absolute right-3 top-2 text-gray-400 hover:text-[#047857]"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn-emerald rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer"
            >
              Update Password
            </button>
          </form>
        </div>

        {/* Active Sessions */}
        <div className="rounded-2xl bg-white border border-[#E5E7EB] shadow-sm overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2 font-bold text-[#064E3B]">
              <Monitor className="h-4 w-4 text-[#047857]" />
              <h2>Active HTTP-Only Sessions ({sessions.length})</h2>
            </div>
            {sessions.length > 1 && (
              <button
                type="button"
                onClick={handleRevokeOthers}
                className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-100 cursor-pointer"
              >
                Revoke All Other Sessions
              </button>
            )}
          </div>

          <div className="divide-y divide-[#E5E7EB]">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-4 px-6 py-3.5 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-[#1F2937] truncate">
                    {s.userAgent || 'Unknown Client'}
                  </p>
                  <p className="text-xs text-gray-500">
                    IP: {s.ipAddress || 'Unknown'} • Created {formatDateTime(s.createdAt)}
                  </p>
                </div>
                {s.isCurrent && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-xs font-semibold text-[#064E3B] shrink-0">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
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
