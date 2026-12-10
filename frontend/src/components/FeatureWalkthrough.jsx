import React, { useEffect, useRef, useState } from 'react';
import {
  UserPlus,
  UploadCloud,
  FolderKanban,
  MailCheck,
  SlidersHorizontal,
  Eye,
  ShieldOff,
  History,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react';

const WALKTHROUGH_STEPS = [
  {
    step: 1,
    title: 'Create Your Account',
    description: 'Sign up and securely access your personal workspace.',
    previewTip: 'Your personal drive stays tied to your email so your files are always waiting when you sign back in.',
    icon: UserPlus,
  },
  {
    step: 2,
    title: 'Upload Your Files',
    description: 'Upload documents, PDFs, images and videos.',
    previewTip: 'Drag and drop files from any device with clear upload progress.',
    icon: UploadCloud,
  },
  {
    step: 3,
    title: 'Organize Your Drive',
    description: 'Manage your files in one convenient dashboard.',
    previewTip: 'Search by name, sort by date or size, star favorites, and switch between grid or list views.',
    icon: FolderKanban,
  },
  {
    step: 4,
    title: 'Share Securely',
    description: 'Share files with specific users through their email addresses.',
    previewTip: 'Enter any valid email address directly — registered users get instant access and new recipients get an invitation.',
    icon: MailCheck,
  },
  {
    step: 5,
    title: 'Control Permissions',
    description: 'Choose VIEW or DOWNLOAD access.',
    previewTip: 'Keep sensitive files view-only or allow trusted collaborators to save a copy.',
    icon: SlidersHorizontal,
  },
  {
    step: 6,
    title: 'Preview Your Files',
    description: 'Preview supported documents, images and videos.',
    previewTip: 'Zoom into images, play videos smoothly, and read PDFs right inside your browser.',
    icon: Eye,
  },
  {
    step: 7,
    title: 'Revoke Access Anytime',
    description: 'Remove someone’s permission whenever required.',
    previewTip: 'One click immediately ends access for any collaborator or pending invitation.',
    icon: ShieldOff,
  },
  {
    step: 8,
    title: 'Track Activity',
    description: 'View the audit history of file-related activities.',
    previewTip: 'Review logins, uploads, shares, previews, downloads, and revocations in one clear timeline.',
    icon: History,
  },
];

export function FeatureWalkthrough() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [visibleCards, setVisibleCards] = useState(() => new Set());
  const sectionRef = useRef(null);

  useEffect(() => {
    const container = sectionRef.current;
    if (!container || typeof IntersectionObserver === 'undefined') {
      setVisibleCards(new Set(WALKTHROUGH_STEPS.map((s) => s.step)));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const stepNum = Number(entry.target.getAttribute('data-step'));
            if (stepNum) {
              setVisibleCards((prev) => {
                if (prev.has(stepNum)) return prev;
                const next = new Set(prev);
                next.add(stepNum);
                return next;
              });
            }
          }
        });
      },
      { threshold: 0.15 }
    );

    const cards = container.querySelectorAll('[data-step]');
    cards.forEach((card) => observer.observe(card));

    return () => observer.disconnect();
  }, []);

  const current = WALKTHROUGH_STEPS[activeIndex];
  const CurrentIcon = current.icon;
  const progressPercent = Math.round(((activeIndex + 1) / WALKTHROUGH_STEPS.length) * 100);

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
    >
      <div className="text-center max-w-3xl mx-auto mb-12">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] border border-[#EAB308]/50 px-3.5 py-1 text-xs font-bold text-[#A16207] mb-3">
          How TrustVault Works
        </span>
        <h2 className="text-3xl sm:text-4xl font-extrabold text-[#292524] tracking-tight">
          Everything You Need to Protect and Share Your Files
        </h2>
        <p className="text-stone-700 mt-3 text-sm sm:text-base">
          Click any step below to explore how TrustVault keeps your everyday files organized and under your control.
        </p>
      </div>

      {/* Interactive Walkthrough Spotlight Bar */}
      <div className="mb-10 rounded-2xl bg-[#FFFDF2] border border-[#FDE68A] shadow-md p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#FDE68A]">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FACC15] to-[#EAB308] text-[#292524] shadow-sm">
              <CurrentIcon className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#A16207]">
                Step {current.step} of {WALKTHROUGH_STEPS.length}
              </p>
              <h3 className="text-xl font-bold text-[#292524]">{current.title}</h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveIndex((i) => (i > 0 ? i - 1 : WALKTHROUGH_STEPS.length - 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-[#FDE68A] bg-[#FFF8D6] px-3 py-2 text-xs font-bold text-[#292524] hover:bg-[#FEF08A] cursor-pointer"
              aria-label="Previous step"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>
            <button
              type="button"
              onClick={() => setActiveIndex((i) => (i + 1) % WALKTHROUGH_STEPS.length)}
              className="btn-yellow inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs cursor-pointer"
              aria-label="Next step"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-5 grid md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-7 space-y-3">
            <p className="text-base font-semibold text-[#292524]">{current.description}</p>
            <p className="text-sm text-stone-600 leading-relaxed">{current.previewTip}</p>
          </div>

          <div className="md:col-span-5 rounded-xl bg-[#FFF8D6] border border-[#FDE68A] p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#A16207]">
              <span>Walkthrough Progress</span>
              <span>{progressPercent}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#FFFDF2] border border-[#FDE68A] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FACC15] to-[#A16207] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {WALKTHROUGH_STEPS.map((s, idx) => (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Jump to step ${s.step}: ${s.title}`}
                  className={`h-7 w-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    idx === activeIndex
                      ? 'bg-[#EAB308] text-[#292524] shadow-sm scale-105'
                      : idx < activeIndex
                      ? 'bg-[#FEF08A] text-[#A16207]'
                      : 'bg-[#FFFDF2] border border-[#FDE68A] text-stone-600 hover:bg-[#FEF08A]'
                  }`}
                >
                  {s.step}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 8-Step Visual Card Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {WALKTHROUGH_STEPS.map((item, idx) => {
          const Icon = item.icon;
          const isActive = idx === activeIndex;
          const isVisible = visibleCards.has(item.step);

          return (
            <button
              key={item.step}
              type="button"
              data-step={item.step}
              onClick={() => setActiveIndex(idx)}
              style={{ transitionDelay: `${Math.min(idx * 45, 280)}ms` }}
              className={`text-left rounded-2xl p-6 border transition-all duration-300 cursor-pointer card-hover-lift ${
                isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
              } ${
                isActive
                  ? 'bg-[#FEF9C3] border-[#EAB308] shadow-md ring-2 ring-[#FACC15]/60'
                  : 'bg-[#FFFDF2] border-[#FDE68A] shadow-sm hover:bg-[#FEF9C3]/65'
              }`}
            >
              <div className="flex items-center justify-between mb-4">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                    isActive
                      ? 'bg-gradient-to-br from-[#EAB308] to-[#A16207] text-white'
                      : 'bg-[#FEF08A] text-[#A16207]'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF8D6] border border-[#FDE68A] px-2.5 py-0.5 text-[11px] font-bold text-[#A16207]">
                  {isActive && <CheckCircle2 className="h-3 w-3" />}
                  Step {item.step}
                </span>
              </div>
              <h3 className="font-bold text-[#292524] text-base">{item.title}</h3>
              <p className="text-sm text-stone-600 mt-1.5 leading-relaxed">{item.description}</p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
