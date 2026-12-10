import React, { useState } from 'react';
import { ArrowRight, Check, Loader2, X } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';
import type { BillingCycle, PlanTier } from '../lib/boards';

interface AuthModalProps {
  open: boolean;
  selectedPlan?: PlanTier;
  selectedBilling?: BillingCycle;
  onClose: () => void;
  onSuccess: () => void;
  onContinueLocal: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  selectedPlan = 'free',
  selectedBilling = 'monthly',
  onClose,
  onSuccess,
  onContinueLocal,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      onSuccess();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to complete sign-in.';
      if (msg.includes('popup-closed-by-user')) {
        setErrorMsg('Sign-in popup was closed before completing.');
      } else if (msg.includes('popup-blocked')) {
        setErrorMsg('Please allow popups for this site to sign in with Google.');
      } else {
        setErrorMsg('Sign-in failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to SketchBoard"
      data-testid="auth-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#232329] border border-[#e7e7ee] dark:border-[#343440] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e7e7ee] dark:border-[#343440]">
          <h2 className="font-display text-base font-semibold text-[#1b1b1f] dark:text-[#f0f0f5]">
            Sign in to your workspace
          </h2>
          <button
            type="button"
            aria-label="Close sign-in dialog"
            disabled={loading}
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#5c5c6a] dark:text-[#a2a2b3] hover:bg-[#f5f5f9] dark:hover:bg-[#2e2d39] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="space-y-1.5">
            <h3 className="font-display text-xl font-bold text-[#1b1b1f] dark:text-[#f0f0f5]">
              Save and organize cloud boards
            </h3>
            <p className="text-sm text-[#5c5c6a] dark:text-[#a2a2b3]">
              {selectedPlan !== 'free'
                ? `Sign in with Google to activate your ${selectedPlan.toUpperCase()} (${selectedBilling}) workspace.`
                : 'Access your diagrams from any device with private cloud storage.'}
            </p>
          </div>

          <ul className="space-y-2 text-xs text-[#3c3c48] dark:text-[#d0d0de]">
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[#6965db]" />
              Automatic cloud sync when editing boards
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[#6965db]" />
              Folder categories, search, starring & starter templates
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[#6965db]" />
              PNG, SVG, and .excalidraw exports included
            </li>
          </ul>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-xs text-red-700 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              data-testid="google-signin-btn"
              disabled={loading}
              onClick={handleGoogleSignIn}
              className="w-full h-11 px-4 rounded-xl bg-[#1b1b1f] hover:bg-[#32323a] dark:bg-[#6965db] dark:hover:bg-[#5753d0] text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
                  />
                </svg>
              )}
              {loading ? 'Signing in...' : 'Continue with Google'}
            </button>

            <button
              type="button"
              data-testid="continue-local-btn"
              disabled={loading}
              onClick={() => {
                onClose();
                onContinueLocal();
              }}
              className="w-full h-10 px-4 rounded-xl border border-[#e7e7ee] dark:border-[#343440] hover:bg-[#f5f5f9] dark:hover:bg-[#2e2d39] text-[#1b1b1f] dark:text-[#e3e3e8] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              Continue without account (Free Local Canvas)
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
