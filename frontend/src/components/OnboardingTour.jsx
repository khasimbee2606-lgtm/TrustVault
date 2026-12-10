import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  UploadCloud,
  FolderOpen,
  Share2,
  Users,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';

const TOUR_STEPS = [
  {
    id: 'welcome',
    target: null,
    title: 'Welcome to TrustVault',
    description:
      'Your files stay private and organized here. Take a quick 6-step tour to learn how uploads, email sharing, permissions, and activity logs work.',
    icon: Sparkles,
  },
  {
    id: 'upload',
    target: 'quick-upload',
    title: 'Upload Your Files',
    description:
      'Click Quick Upload (or Upload File in the sidebar) anytime to add PDFs, Office documents, images, or videos to your personal vault.',
    icon: UploadCloud,
  },
  {
    id: 'drive',
    target: 'nav-drive',
    title: 'Organize in My Drive',
    description:
      'Open My Drive to search, sort, star, preview, rename, download, or manage every file you own in grid or list view.',
    icon: FolderOpen,
  },
  {
    id: 'share',
    target: 'share-info',
    title: 'Share & Control Permissions',
    description:
      'Click the Share icon on any file to enter a recipient’s email address, pick VIEW (preview only) or DOWNLOAD access, update roles, or revoke access immediately.',
    icon: Share2,
  },
  {
    id: 'shared',
    target: 'nav-shared',
    title: 'Shared With Me',
    description:
      'Files shared with your email by other TrustVault users appear here automatically according to the permission they granted.',
    icon: Users,
  },
  {
    id: 'audit',
    target: 'nav-audit-logs',
    title: 'Track Activity & Audit Logs',
    description:
      'Visit Security & Audit Logs anytime to inspect logins, uploads, shares, previews, downloads, and revocations.',
    icon: ShieldCheck,
  },
];

export function getOnboardingStorageKey(userId) {
  return `trustvault_onboarding_done_${userId}`;
}

export function OnboardingTour({ userId, forceOpen = false, onFinished }) {
  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (!userId) return;
    const key = getOnboardingStorageKey(userId);
    const alreadyDone = localStorage.getItem(key) === '1';
    if (forceOpen || !alreadyDone) {
      setStepIndex(0);
      setOpen(true);
    }
  }, [userId, forceOpen]);

  useEffect(() => {
    if (!open) return undefined;

    const currentTarget = TOUR_STEPS[stepIndex]?.target;
    if (!currentTarget) return undefined;

    const el = document.querySelector(`[data-tour="${currentTarget}"]`);
    if (!el) return undefined;

    const highlightClasses = [
      'ring-4',
      'ring-[#292524]',
      'shadow-lg',
      'z-20',
      'transition-all',
    ];
    el.classList.add(...highlightClasses);
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    return () => {
      el.classList.remove(...highlightClasses);
    };
  }, [open, stepIndex]);

  if (!open || !userId) return null;

  const completeTour = () => {
    localStorage.setItem(getOnboardingStorageKey(userId), '1');
    setOpen(false);
    onFinished?.();
  };

  const current = TOUR_STEPS[stepIndex];
  const Icon = current.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const progressPct = Math.round(((stepIndex + 1) / TOUR_STEPS.length) * 100);

  return (
    <aside
      aria-label="TrustVault Onboarding Tour"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-40 rounded-2xl bg-[#FFFDF2] border-2 border-[#EAB308] shadow-2xl p-5 animate-modal-enter"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FACC15] to-[#EAB308] text-[#292524] shadow-sm">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#A16207]">
              Tour • Step {stepIndex + 1} of {TOUR_STEPS.length}
            </p>
            <h3 className="text-base font-bold text-[#292524]">{current.title}</h3>
          </div>
        </div>
        <button
          type="button"
          onClick={completeTour}
          className="rounded-lg p-1 text-stone-500 hover:bg-[#FEF08A] hover:text-[#292524] cursor-pointer"
          aria-label="Skip tour"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-3 text-sm text-stone-700 leading-relaxed">{current.description}</p>

      <div className="mt-4 h-1.5 w-full rounded-full bg-[#FFF8D6] border border-[#FDE68A] overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#FACC15] to-[#A16207] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={completeTour}
          className="text-xs font-semibold text-stone-500 hover:text-[#292524] px-2 py-1.5 rounded-lg hover:bg-[#FEF08A]/50 cursor-pointer"
        >
          Skip
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-[#FDE68A] bg-[#FFF8D6] px-3 py-1.5 text-xs font-bold text-[#292524] hover:bg-[#FEF08A] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Previous
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={completeTour}
              className="btn-yellow inline-flex items-center gap-1 rounded-xl px-4 py-1.5 text-xs cursor-pointer"
            >
              Finish
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
              className="btn-yellow inline-flex items-center gap-1 rounded-xl px-4 py-1.5 text-xs cursor-pointer"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
