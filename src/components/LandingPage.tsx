import React, { useState } from 'react';
import { ArrowRight, Check, Layers, Lock, PenTool, Share2 } from 'lucide-react';
import type { BillingCycle, PlanTier } from '../lib/boards';

interface LandingPageProps {
  isAuthenticated: boolean;
  userEmail?: string | null;
  onStartFreeCanvas: () => void;
  onOpenAuth: (selectedPlan?: PlanTier, selectedBilling?: BillingCycle) => void;
  onOpenDashboard: () => void;
}

const HERO_IMAGE = '/src/assets/images/hero_sketchboard_studio_1796843301015.jpg';

export const LandingPage: React.FC<LandingPageProps> = ({
  isAuthenticated,
  userEmail,
  onStartFreeCanvas,
  onOpenAuth,
  onOpenDashboard,
}) => {
  const [billing, setBilling] = useState<BillingCycle>('annual');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const proPrice = billing === 'annual' ? 9 : 12;
  const teamPrice = billing === 'annual' ? 22 : 28;

  return (
    <div className="min-h-screen bg-[#fcfcfd] text-[#1b1b1f]">
      {/* Top Bar: strict 3-zone contract */}
      <header className="sticky top-0 z-30 bg-[#fcfcfd]/90 backdrop-blur-md border-b border-[#e7e7ee]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#1b1b1f] whitespace-nowrap shrink-0"
          >
            SketchBoard
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#525260]"
          >
            <a
              href="#capabilities"
              className="hover:text-[#1b1b1f] transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#workflow"
              className="hover:text-[#1b1b1f] transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#pricing"
              className="hover:text-[#1b1b1f] transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
            <a
              href="#security"
              className="hover:text-[#1b1b1f] transition-colors whitespace-nowrap shrink-0"
            >
              Security
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            {isAuthenticated ? (
              <button
                type="button"
                data-testid="nav-workspace-btn"
                onClick={onOpenDashboard}
                className="px-4 py-2 rounded-lg bg-[#6965db] hover:bg-[#5753d0] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Open Workspace
              </button>
            ) : (
              <button
                type="button"
                data-testid="nav-signin-btn"
                onClick={() => onOpenAuth()}
                className="px-4 py-2 rounded-lg bg-[#1b1b1f] hover:bg-[#32323a] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Split */}
        <section className="max-w-6xl mx-auto px-6 pt-14 pb-12 lg:pt-20 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-xs font-medium text-[#6965db]">
                Hand-drawn diagramming workspace
              </p>

              <h1
                className="font-display font-bold tracking-tight text-[#1b1b1f] leading-[1.08]"
                style={{
                  fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
                  textWrap: 'balance',
                }}
              >
                Sketch systems, wireframes, and flows that feel human.
              </h1>

              <p className="text-base leading-relaxed text-[#525260] max-w-xl">
                Draw on an infinite canvas with crisp RoughJS strokes, snap-bound arrows, and
                reusable stencil libraries. Start immediately for free, or sign in to organize
                and sync boards across your workspace.
              </p>

              <div className="flex flex-wrap items-center gap-5 pt-2">
                <button
                  type="button"
                  data-testid="hero-start-canvas-btn"
                  onClick={onStartFreeCanvas}
                  className="px-6 py-3 rounded-xl bg-[#6965db] hover:bg-[#5753d0] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-[0_2px_10px_rgba(105,101,219,0.28)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Start sketching free
                  <ArrowRight className="w-4 h-4" />
                </button>

                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={onOpenDashboard}
                    className="text-sm font-medium text-[#1b1b1f] hover:text-[#6965db] underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Go to my boards ({userEmail || 'Signed in'})
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="hero-signin-btn"
                    onClick={() => onOpenAuth()}
                    className="text-sm font-medium text-[#1b1b1f] hover:text-[#6965db] underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Sign in to cloud workspace
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-2xl border border-[#e7e7ee] bg-[#f4f4f8] overflow-hidden shadow-[0_12px_36px_rgba(20,20,40,0.06)] flex items-stretch min-h-[280px]">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE}
                    alt="SketchBoard workspace showing hand-drawn system architecture diagram"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#f6f6fb] to-[#ececfb]">
                    <PenTool className="w-10 h-10 text-[#6965db] mb-3" />
                    <p className="font-hand text-2xl text-[#1b1b1f]">
                      SketchBoard Studio Canvas
                    </p>
                    <p className="text-xs text-[#6e6e7c] mt-1">
                      Hand-drawn diagrams, arrows, and wireframes
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4-column Proof / Metric Strip */}
          <div className="mt-14 pt-8 border-t border-[#e7e7ee] grid grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#1b1b1f]">
                100%
              </div>
              <p className="text-sm text-[#5c5c6a] mt-1">
                Lossless SVG & high-DPI PNG export
              </p>
            </div>
            <div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#1b1b1f]">
                &lt; 16ms
              </div>
              <p className="text-sm text-[#5c5c6a] mt-1">
                Zero-latency local Canvas2D stroke input
              </p>
            </div>
            <div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#1b1b1f]">
                11 Tools
              </div>
              <p className="text-sm text-[#5c5c6a] mt-1">
                Shapes, bound arrows, ink, text & images
              </p>
            </div>
            <div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#1b1b1f]">
                $0
              </div>
              <p className="text-sm text-[#5c5c6a] mt-1">
                Free local canvas with .excalidraw compatibility
              </p>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Grid */}
        <section
          id="capabilities"
          className="max-w-6xl mx-auto px-6 py-16 border-t border-[#e7e7ee]"
        >
          <div className="max-w-2xl mb-10 space-y-2">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#1b1b1f]">
              Built for clear technical thinking
            </h2>
            <p className="text-base text-[#525260]">
              Every canvas interaction stays fast and uncluttered while giving teams structured
              cloud organization.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 rounded-2xl border border-[#e7e7ee] bg-white p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-2.5">
                <h3 className="font-display text-xl font-semibold text-[#1b1b1f]">
                  01. Hand-drawn RoughJS Engine
                </h3>
                <p className="text-sm leading-relaxed text-[#525260] max-w-xl">
                  Switch effortlessly between Architect precision and Artist sketch styles.
                  Arrows automatically bind to rectangles, diamonds, and ellipses and follow
                  shapes smoothly when you rearrange layouts.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#6e6e7c]">
                <span>Hachure & cross-hatch fills</span>
                <span aria-hidden="true">·</span>
                <span>Smart alignment guides</span>
                <span aria-hidden="true">·</span>
                <span>Pressure-smoothed freehand ink</span>
              </div>
            </div>

            <div className="md:col-span-1 rounded-2xl border border-[#e7e7ee] bg-white p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-2.5">
                <h3 className="font-display text-xl font-semibold text-[#1b1b1f]">
                  02. Cloud Board Workspace
                </h3>
                <p className="text-sm leading-relaxed text-[#525260]">
                  Sign in once to organize boards by category, star active architecture docs,
                  search across projects, and keep every diagram synced.
                </p>
              </div>
              <div className="text-xs text-[#6e6e7c]">
                Private owner-scoped storage
              </div>
            </div>

            <div className="md:col-span-1 rounded-2xl border border-[#e7e7ee] bg-white p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-2.5">
                <h3 className="font-display text-xl font-semibold text-[#1b1b1f]">
                  03. Dark Mode & Export
                </h3>
                <p className="text-sm leading-relaxed text-[#525260]">
                  Adaptive lightness inversion keeps diagrams legible in dark mode. Export
                  transparent or themed 1x–3x PNGs, crisp SVGs, or `.excalidraw` files.
                </p>
              </div>
              <div className="text-xs text-[#6e6e7c]">
                1x / 2x / 3x high-DPI rendering
              </div>
            </div>

            <div className="md:col-span-2 rounded-2xl border border-[#e7e7ee] bg-white p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-2.5">
                <h3 className="font-display text-xl font-semibold text-[#1b1b1f]">
                  04. Reusable Shape Stencils & Templates
                </h3>
                <p className="text-sm leading-relaxed text-[#525260] max-w-xl">
                  Drop pre-built microservices, database nodes, wireframe frames, or sticky
                  notes straight onto your canvas—or save any selected group into your own
                  reusable library.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#6e6e7c]">
                <span>Architecture starters</span>
                <span aria-hidden="true">·</span>
                <span>Custom saved kits</span>
                <span aria-hidden="true">·</span>
                <span>Keyboard-first shortcuts</span>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow Section */}
        <section
          id="workflow"
          className="max-w-6xl mx-auto px-6 py-16 border-t border-[#e7e7ee]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[#f1f0ff] text-[#6965db] flex items-center justify-center mb-3">
                <PenTool className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#1b1b1f]">
                Draft in seconds
              </h3>
              <p className="text-sm text-[#525260] leading-relaxed">
                Press 1–9 to jump between tools, double-click anywhere to label shapes, and
                hold Space to pan across an infinite canvas.
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[#f1f0ff] text-[#6965db] flex items-center justify-center mb-3">
                <Layers className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#1b1b1f]">
                Organize in the cloud
              </h3>
              <p className="text-sm text-[#525260] leading-relaxed">
                Create separate boards for architecture reviews, product wireframes, and
                sprint flowcharts inside your personal workspace.
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[#f1f0ff] text-[#6965db] flex items-center justify-center mb-3">
                <Share2 className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#1b1b1f]">
                Ship anywhere
              </h3>
              <p className="text-sm text-[#525260] leading-relaxed">
                Copy PNGs straight to docs and PRs, download editable SVG vectors, or archive
                open `.excalidraw` JSON files.
              </p>
            </div>
          </div>
        </section>

        {/* SaaS Pricing Section */}
        <section
          id="pricing"
          className="max-w-6xl mx-auto px-6 py-16 border-t border-[#e7e7ee]"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="space-y-2 max-w-xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#1b1b1f]">
                Simple, transparent workspace plans
              </h2>
              <p className="text-base text-[#525260]">
                The whiteboard editor is free forever locally. Upgrade when you want unlimited
                cloud boards and team kits.
              </p>
            </div>

            <div
              role="group"
              aria-label="Billing cycle"
              className="inline-flex items-center p-1 rounded-xl bg-[#f0f0f6] border border-[#e7e7ee] self-start"
            >
              <button
                type="button"
                onClick={() => setBilling('monthly')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  billing === 'monthly'
                    ? 'bg-white text-[#1b1b1f] shadow-xs'
                    : 'text-[#5c5c6a] hover:text-[#1b1b1f]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBilling('annual')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  billing === 'annual'
                    ? 'bg-white text-[#1b1b1f] shadow-xs'
                    : 'text-[#5c5c6a] hover:text-[#1b1b1f]'
                }`}
              >
                Annual (Save 25%)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Free Tier */}
            <div className="rounded-2xl border border-[#e7e7ee] bg-white p-7 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#1b1b1f]">
                    For individual sketchers
                  </h3>
                  <p className="text-xs text-[#6e6e7c] mt-0.5">Starter</p>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-bold font-mono tabular-nums text-[#1b1b1f]">
                    $0
                  </span>
                  <span className="text-xs text-[#6e6e7c]">forever</span>
                </div>
                <ul className="space-y-2.5 text-sm text-[#3c3c48]">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#6965db] shrink-0" />
                    Unlimited local boards & .excalidraw files
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#6965db] shrink-0" />
                    Up to 3 cloud-synced workspace boards
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#6965db] shrink-0" />
                    PNG, SVG & dark mode export
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={onStartFreeCanvas}
                className="w-full py-2.5 px-4 rounded-xl border border-[#e7e7ee] hover:bg-[#f5f5f9] text-sm font-medium text-[#1b1b1f] transition-colors cursor-pointer"
              >
                Open free canvas
              </button>
            </div>

            {/* Pro Tier */}
            <div className="rounded-2xl border-2 border-[#6965db] bg-white p-7 flex flex-col justify-between space-y-6 shadow-[0_8px_28px_rgba(105,101,219,0.08)]">
              <div className="space-y-4">
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#1b1b1f]">
                    For daily builders & engineers
                  </h3>
                  <p className="text-xs text-[#6965db] font-medium mt-0.5">
                    Pro Workspace
                  </p>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-bold font-mono tabular-nums text-[#1b1b1f]">
                    ${proPrice}
                  </span>
                  <span className="text-xs text-[#6e6e7c]">
                    / month {billing === 'annual' ? 'billed annually' : ''}
                  </span>
                </div>
                <ul className="space-y-2.5 text-sm text-[#3c3c48]">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#6965db] shrink-0" />
                    Unlimited cloud-synced boards
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#6965db] shrink-0" />
                    3x ultra-crisp presentation exports
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#6965db] shrink-0" />
                    Custom reusable stencil libraries
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() =>
                  isAuthenticated
                    ? onOpenDashboard()
                    : onOpenAuth('pro', billing)
                }
                className="w-full py-2.5 px-4 rounded-xl bg-[#6965db] hover:bg-[#5753d0] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {isAuthenticated ? 'Manage in workspace' : 'Start Pro workspace'}
              </button>
            </div>

            {/* Team Tier */}
            <div className="rounded-2xl border border-[#e7e7ee] bg-white p-7 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#1b1b1f]">
                    For product & architecture teams
                  </h3>
                  <p className="text-xs text-[#6e6e7c] mt-0.5">Team Studio</p>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-bold font-mono tabular-nums text-[#1b1b1f]">
                    ${teamPrice}
                  </span>
                  <span className="text-xs text-[#6e6e7c]">
                    / seat / month {billing === 'annual' ? 'billed annually' : ''}
                  </span>
                </div>
                <ul className="space-y-2.5 text-sm text-[#3c3c48]">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#6965db] shrink-0" />
                    Everything in Pro Workspace
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#6965db] shrink-0" />
                    Shared architecture & wireframe kits
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#6965db] shrink-0" />
                    Priority support & workspace controls
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() =>
                  isAuthenticated
                    ? onOpenDashboard()
                    : onOpenAuth('team', billing)
                }
                className="w-full py-2.5 px-4 rounded-xl border border-[#e7e7ee] hover:bg-[#f5f5f9] text-sm font-medium text-[#1b1b1f] transition-colors cursor-pointer"
              >
                {isAuthenticated ? 'Manage in workspace' : 'Start Team studio'}
              </button>
            </div>
          </div>
        </section>

        {/* Security Section */}
        <section
          id="security"
          className="max-w-6xl mx-auto px-6 py-14 border-t border-[#e7e7ee]"
        >
          <div className="rounded-2xl border border-[#e7e7ee] bg-white p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#6965db]">
                <Lock className="w-3.5 h-3.5" />
                Private by default
              </div>
              <h2 className="font-display text-2xl font-bold text-[#1b1b1f]">
                Your drawings stay strictly yours
              </h2>
              <p className="text-sm text-[#525260] leading-relaxed">
                Local scratchpad boards never leave your browser. Cloud workspace boards are
                authenticated with Google sign-in and isolated per account so only you can
                read or modify your diagrams.
              </p>
            </div>
            <button
              type="button"
              onClick={() => (isAuthenticated ? onOpenDashboard() : onOpenAuth())}
              className="px-5 py-2.5 rounded-xl bg-[#1b1b1f] hover:bg-[#32323a] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start md:self-center"
            >
              {isAuthenticated ? 'Open Workspace' : 'Sign in with Google'}
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e7e7ee] bg-white">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6e6e7c]">
          <span className="font-display font-semibold text-[#1b1b1f] text-sm">
            SketchBoard
          </span>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={onStartFreeCanvas}
              className="hover:text-[#1b1b1f] cursor-pointer"
            >
              Free Canvas
            </button>
            <a href="#pricing" className="hover:text-[#1b1b1f]">
              Pricing
            </a>
            <button
              type="button"
              onClick={() => (isAuthenticated ? onOpenDashboard() : onOpenAuth())}
              className="hover:text-[#1b1b1f] cursor-pointer"
            >
              {isAuthenticated ? 'Workspace' : 'Sign in'}
            </button>
          </div>
          <span>© {new Date().getFullYear()} SketchBoard</span>
        </div>
      </footer>
    </div>
  );
};
