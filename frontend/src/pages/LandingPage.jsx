import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Lock,
  UserCheck,
  FileKey2,
  History,
  Zap,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { Logo } from '../components/Logo';

export function LandingPage() {
  const features = [
    {
      icon: FileKey2,
      title: 'Private Cloud Vault',
      desc: 'Uploaded documents are stored outside public URLs and streamed exclusively after server-side session and permission verification.',
    },
    {
      icon: UserCheck,
      title: 'Granular VIEW & DOWNLOAD Roles',
      desc: 'Share documents with strict VIEW-only preview permissions or full DOWNLOAD privileges tailored per collaborator.',
    },
    {
      icon: Zap,
      title: 'Immediate Access Revocation',
      desc: 'Revoke collaborator access in one click. Every file request checks live PostgreSQL permissions with zero stale signed URLs.',
    },
    {
      icon: History,
      title: 'Tamper-Evident Audit Chain',
      desc: 'Every login, upload, share, preview, download, revocation, and deletion is chained with SHA-256 cryptographic hashes.',
    },
  ];

  const securityHighlights = [
    'Server-side authorization enforced on every API and file stream request',
    'Append-only PostgreSQL audit ledger protected by database triggers',
    'SHA-256 hash chaining detects unauthorized record modification',
    'HTTP-only session cookies paired with bcrypt password hashing',
  ];

  return (
    <div className="min-h-screen bg-[#F8F8F0] text-[#1F2937] flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/">
            <Logo />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="rounded-xl px-4 py-2 text-sm font-semibold text-[#064E3B] hover:bg-[#D1FAE5]/50 transition-colors"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="btn-emerald rounded-xl px-4 py-2 text-sm font-semibold"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-white border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#D1FAE5] px-3.5 py-1.5 text-xs font-semibold text-[#064E3B]">
                <ShieldCheck className="h-4 w-4 text-[#047857]" />
                Zero-Trust Document Governance & Auditability
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#064E3B] leading-[1.1]">
                Your Documents. Your Control. Your Security.
              </h1>

              <p className="text-base sm:text-lg text-gray-600 max-w-2xl leading-relaxed">
                TrustVault is a secure cloud drive built for teams and individuals who refuse to compromise on document privacy. Store files in private storage, share with enforceable VIEW or DOWNLOAD permissions, revoke access instantaneously, and verify every action on a SHA-256 hash-chained audit ledger.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to="/register"
                  className="btn-emerald inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold shadow-sm"
                >
                  Get Started Free
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-6 py-3.5 text-sm font-semibold text-[#1F2937] hover:border-[#047857] hover:text-[#047857] transition-colors"
                >
                  Login to Vault
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-[#064E3B] p-6 sm:p-8 text-white shadow-xl border border-[#047857]">
                <div className="flex items-center justify-between border-b border-white/15 pb-4 mb-5">
                  <div className="flex items-center gap-2.5">
                    <Lock className="h-5 w-5 text-[#D1FAE5]" />
                    <span className="font-semibold text-sm">Active Security Guarantees</span>
                  </div>
                  <span className="rounded-full bg-[#16A34A]/25 border border-[#16A34A]/50 px-2.5 py-0.5 text-[11px] font-semibold text-[#D1FAE5]">
                    ENFORCED
                  </span>
                </div>

                <div className="space-y-4">
                  {[
                    {
                      label: 'Authorization Check',
                      value: 'Live PostgreSQL lookup on every byte',
                    },
                    {
                      label: 'Permission Revocation',
                      value: 'Immediate (< 5ms) — zero cached tokens',
                    },
                    {
                      label: 'Audit Ledger Integrity',
                      value: 'SHA-256 hash-chained & append-only',
                    },
                    {
                      label: 'File Storage Isolation',
                      value: 'Private disk keys — zero public URLs',
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl bg-white/10 px-4 py-3 border border-white/10"
                    >
                      <p className="text-xs uppercase tracking-wider text-[#D1FAE5]/80 font-semibold">
                        {item.label}
                      </p>
                      <p className="text-sm font-medium text-white mt-0.5">{item.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-3xl font-bold text-[#064E3B]">
            Cloud Drive Simplicity Meets Security Engineering
          </h2>
          <p className="text-gray-600 mt-3 text-sm sm:text-base">
            Designed like a modern workspace while enforcing strict backend access control and cryptographic accountability.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl bg-white p-6 border border-[#E5E7EB] shadow-sm hover:shadow-md hover:border-[#047857]/40 transition-all"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#047857] mb-4">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-[#1F2937] text-base">{feat.title}</h3>
                <p className="text-sm text-gray-600 mt-2 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Security Section */}
      <section className="bg-white border-t border-[#E5E7EB] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-[#F8F8F0] border border-[#E5E7EB] p-8 sm:p-10 grid lg:grid-cols-2 gap-8 items-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#047857]">
                Defense-in-Depth Architecture
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#064E3B] mt-2">
                Security verified at every layer
              </h2>
              <p className="text-sm text-gray-600 mt-3 leading-relaxed">
                Frontend controls improve clarity, but TrustVault relies exclusively on backend enforcement, PostgreSQL constraints, and SHA-256 chaining to protect sensitive documents.
              </p>
            </div>
            <div className="space-y-3">
              {securityHighlights.map((text) => (
                <div
                  key={text}
                  className="flex items-start gap-3 rounded-xl bg-white p-3.5 border border-[#E5E7EB]"
                >
                  <CheckCircle2 className="h-5 w-5 text-[#16A34A] shrink-0 mt-0.5" />
                  <span className="text-sm font-medium text-[#1F2937]">{text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto bg-[#064E3B] text-[#D1FAE5] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo light />
          <p className="text-xs text-[#D1FAE5]/80">
            © {new Date().getFullYear()} TrustVault. Secure Cloud Document Management System.
          </p>
        </div>
      </footer>
    </div>
  );
}
