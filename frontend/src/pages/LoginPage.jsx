import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, AlertCircle, Lock } from 'lucide-react';
import { Logo } from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api/client';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get('invite');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      if (inviteToken) {
        try {
          await apiRequest(`/invitations/${encodeURIComponent(inviteToken)}/accept`, {
            method: 'POST',
          });
        } catch {
          // If auto-accepted on login or mismatched, redirect to /invite/:token or /shared
        }
        navigate('/shared');
        return;
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF4B8] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md flex flex-col items-center animate-page-enter">
        <Link to="/" className="mb-6">
          <Logo />
        </Link>
        <h1 className="text-2xl font-bold text-[#292524] text-center">Sign in to TrustVault</h1>
        <p className="text-sm text-[#A16207] mt-1 text-center">
          Access your personal files and shared workspace
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md animate-card-enter">
        <div className="bg-[#FFFDF2] rounded-2xl border border-[#FDE68A] shadow-md p-6 sm:p-8">
          {error && (
            <div className="mb-5 flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div>
              <label htmlFor="email" className="block text-xs font-bold uppercase tracking-wide text-[#A16207] mb-1.5">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@company.com"
                className="w-full rounded-xl border border-[#FDE68A] bg-white px-4 py-2.5 text-sm text-[#292524] focus:border-[#EAB308] focus:outline-none focus:ring-2 focus:ring-[#FEF08A]"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-bold uppercase tracking-wide text-[#A16207] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-[#FDE68A] bg-white pl-4 pr-11 py-2.5 text-sm text-[#292524] focus:border-[#EAB308] focus:outline-none focus:ring-2 focus:ring-[#FEF08A]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-2.5 text-stone-500 hover:text-[#A16207]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-yellow w-full flex items-center justify-center gap-2 rounded-xl py-3 text-sm cursor-pointer"
            >
              <Lock className="h-4 w-4" />
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-stone-600">
            Don&apos;t have an account?{' '}
            <Link
              to={inviteToken ? `/register?invite=${encodeURIComponent(inviteToken)}` : '/register'}
              className="font-bold text-[#A16207] hover:underline"
            >
              Create account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
