import React from 'react';
import { Link } from 'react-router-dom';
import {
  FolderLock,
  MailCheck,
  Eye,
  ShieldOff,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { Scene } from '../components/KageScene';

export function LandingPage() {
  const features = [
    {
      icon: FolderLock,
      title: 'Private Cloud Storage',
      desc: 'Keep your documents, photos, and videos organized in a private drive built around your account.',
    },
    {
      icon: MailCheck,
      title: 'Simple Email Sharing',
      desc: 'Share files with colleagues or invite new collaborators directly using their email address.',
    },
    {
      icon: Eye,
      title: 'View or Download Control',
      desc: 'Decide whether recipients can preview files online or download copies to their own devices.',
    },
    {
      icon: ShieldOff,
      title: 'Instant Access Removal',
      desc: 'Change your mind anytime. Remove a collaborator in one click and access stops immediately.',
    },
  ];

  const highlights = [
    'Store PDFs, Office documents, images, and videos in one organized workspace',
    'See everyone who has access to each file at a glance',
    'Invite anyone by email — access activates when they sign in',
    'Sign in from anywhere and pick up right where you left off',
  ];

  return (
    <div className="min-h-screen bg-[#FFF4B8] text-[#292524] flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#FFFDF2]/95 backdrop-blur border-b border-[#FDE68A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/">
            <Logo />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="rounded-xl px-4 py-2 text-sm font-semibold text-[#292524] hover:bg-[#FEF08A] transition-colors"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="btn-yellow rounded-xl px-4 py-2 text-sm"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Interactive Kage Three.js Scene */}
      <section aria-label="Interactive 3D Temple Experience" className="w-full border-b border-[#FDE68A]">
        <Scene />
      </section>

      {/* Hero Section */}
      <section className="bg-gradient-to-b from-[#FFF8D6] to-[#FFF4B8] border-b border-[#FDE68A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6 animate-page-enter">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FEF08A] border border-[#EAB308]/50 px-3.5 py-1.5 text-xs font-bold text-[#A16207]">
                ✨ Simple, Private Cloud File Sharing
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#292524] leading-[1.1]">
                Your Files. Your Control.
              </h1>

              <p className="text-base sm:text-lg text-stone-700 max-w-2xl leading-relaxed">
                Store your important documents, images, and videos in one warm, organized cloud drive. Share safely by email, choose who can view or download, and remove access whenever you need.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to="/register"
                  className="btn-yellow inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm shadow-sm"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFDF2] px-6 py-3.5 text-sm font-bold text-[#292524] hover:bg-[#FEF08A] transition-colors"
                >
                  Login
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 animate-card-enter">
              <div className="rounded-2xl bg-[#FFFDF2] p-6 sm:p-8 border border-[#FDE68A] shadow-lg space-y-4">
                <div className="flex items-center justify-between border-b border-[#FDE68A] pb-4">
                  <span className="font-bold text-sm text-[#292524]">
                    Why People Choose TrustVault
                  </span>
                  <span className="rounded-full bg-[#FEF08A] border border-[#EAB308]/40 px-2.5 py-0.5 text-[11px] font-bold text-[#A16207]">
                    Always Yours
                  </span>
                </div>

                <div className="space-y-3">
                  {highlights.map((text) => (
                    <div
                      key={text}
                      className="flex items-start gap-3 rounded-xl bg-[#FFF8D6] p-3.5 border border-[#FDE68A]"
                    >
                      <CheckCircle2 className="h-5 w-5 text-[#A16207] shrink-0 mt-0.5" />
                      <span className="text-sm font-medium text-[#292524]">{text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-3xl font-bold text-[#292524]">
            Everything you need to share with confidence
          </h2>
          <p className="text-stone-700 mt-3 text-sm sm:text-base">
            Clean file organization combined with clear sharing controls for everyday work.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                style={{ animationDelay: `${idx * 60}ms` }}
                className="rounded-2xl bg-[#FFFDF2] p-6 border border-[#FDE68A] shadow-sm card-hover-lift hover:bg-[#FEF9C3]/70 animate-card-enter"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FEF08A] text-[#A16207] mb-4">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-[#292524] text-base">{feat.title}</h3>
                <p className="text-sm text-stone-600 mt-2 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto bg-[#FACC15] border-t border-[#A16207]/25 text-[#292524] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo />
          <p className="text-xs font-semibold text-[#292524]/85">
            © {new Date().getFullYear()} TrustVault. Your Files. Your Control.
          </p>
        </div>
      </footer>
    </div>
  );
}
