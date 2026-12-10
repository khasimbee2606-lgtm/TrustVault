import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, PlayCircle } from 'lucide-react';
import { Logo } from '../components/Logo';
import { VantaWavesBackground } from '../components/VantaWavesBackground';
import { FeatureWalkthrough } from '../components/FeatureWalkthrough';

export function LandingPage() {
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
            <Logo size="sm" />
          </Link>
          <div className="flex items-center gap-3">
            <a
              href="#how-it-works"
              className="hidden sm:inline-flex rounded-xl px-3.5 py-2 text-sm font-semibold text-[#A16207] hover:bg-[#FEF08A] transition-colors"
            >
              How It Works
            </a>
            <Link
              to="/login"
              className="rounded-xl px-4 py-2 text-sm font-semibold text-[#292524] hover:bg-[#FEF08A] transition-colors"
            >
              Login
            </Link>
            <Link to="/register" className="btn-yellow rounded-xl px-4 py-2 text-sm">
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Animated Vanta Waves Hero Section */}
      <VantaWavesBackground className="border-b border-[#FDE68A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 lg:py-24">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 rounded-3xl bg-[#FFFDF2]/92 backdrop-blur-sm border border-[#FDE68A] p-7 sm:p-10 shadow-xl space-y-6 animate-page-enter">
              <Logo size="lg" />

              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#292524] leading-[1.1]">
                Your Files. Your Control.
              </h1>

              <p className="text-base sm:text-lg text-stone-700 max-w-2xl leading-relaxed">
                Store your important documents, images, and videos in one warm, organized cloud drive. Share safely by email, choose who can view or download, and remove access whenever you need.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <Link
                  to="/register"
                  className="btn-yellow inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm shadow-sm"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FFF8D6] px-6 py-3.5 text-sm font-bold text-[#292524] hover:bg-[#FEF08A] transition-colors"
                >
                  Login
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-3 text-sm font-bold text-[#A16207] hover:bg-[#FEF08A]/70 transition-colors"
                >
                  <PlayCircle className="h-4 w-4" />
                  Explore Features
                </a>
              </div>
            </div>

            <div className="lg:col-span-5 animate-card-enter">
              <div className="rounded-3xl bg-[#FFFDF2]/92 backdrop-blur-sm p-6 sm:p-8 border border-[#FDE68A] shadow-xl space-y-4">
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
      </VantaWavesBackground>

      {/* Interactive Feature Walkthrough */}
      <FeatureWalkthrough />

      {/* Footer */}
      <footer className="mt-auto bg-[#FACC15] border-t border-[#A16207]/25 text-[#292524] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo size="sm" />
          <p className="text-xs font-semibold text-[#292524]/85">
            © {new Date().getFullYear()} TrustVault. Your Files. Your Control.
          </p>
        </div>
      </footer>
    </div>
  );
}
