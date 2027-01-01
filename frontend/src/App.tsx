import { AlertTriangle, ArrowDown, Megaphone, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CaseStudyPage } from './components/CaseStudyPage';
import { ChapterRail } from './components/ChapterRail';
import { CommandPalette } from './components/CommandPalette';
import { ContactSection } from './components/ContactSection';
import { Footer } from './components/Footer';
import { ResumeModal } from './components/ResumeModal';
import { SystemsSection } from './components/SystemsSection';
import { CHAPTERS, TopBar, type ChapterId } from './components/TopBar';
import { WorkSection } from './components/WorkSection';
import { usePortfolioBootstrap } from './hooks/usePortfolioBootstrap';
import { AmbientDust } from './scene/AmbientDust';
import { WahidStage } from './scene/WahidStage';
import type { WahidSceneController } from './scene/WahidSceneController';

const MARQUEE_ITEMS = [
  'REACT 19 + TYPESCRIPT',
  'THREE.JS 0.180 WEBGL',
  'ASP.NET CORE 10',
  'POSTGRESQL 16',
  'SYSTEM DESIGN',
  'DOCKER & CI/CD',
];

function parseRoute(pathname: string): { kind: 'home' } | { kind: 'project'; slug: string } {
  const match = pathname.match(/^\/projects\/([^/]+)\/?$/);
  if (match) {
    return { kind: 'project', slug: decodeURIComponent(match[1]) };
  }
  return { kind: 'home' };
}

export default function App() {
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname));
  const [activeChapter, setActiveChapter] = useState<ChapterId>('intro');
  const [scrollPhase, setScrollPhase] = useState(0);
  const [scrollPercent, setScrollPercent] = useState(0);
  const [motionEnabled, setMotionEnabled] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [resumeSource, setResumeSource] = useState('header');
  const [dismissedAnnouncement, setDismissedAnnouncement] = useState<string | null>(null);

  const stageControllerRef = useRef<WahidSceneController | null>(null);
  const bootstrap = usePortfolioBootstrap();

  // Apply reduced motion class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('motion-reduced', !motionEnabled);
  }, [motionEnabled]);

  // Listen to browser history back/forward
  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname));
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Scroll choreography synced to the single persistent Three.js stage
  useEffect(() => {
    if (route.kind !== 'home') {
      setScrollPercent(0);
      return;
    }

    const updateScroll = () => {
      const y = window.scrollY;
      const sectionEls = CHAPTERS.map((c) => document.getElementById(c.id));
      let phase = 0;

      for (let i = 0; i < 3; i++) {
        const current = sectionEls[i];
        const next = sectionEls[i + 1];
        if (!current || !next) continue;
        const span = Math.max(1, next.offsetTop - current.offsetTop);
        phase += Math.min(1, Math.max(0, (y - current.offsetTop) / span));
      }

      const part = Math.round(phase);
      setActiveChapter(CHAPTERS[Math.min(3, Math.max(0, part))].id);
      setScrollPhase(motionEnabled ? phase : part);

      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollPercent(Math.min(100, Math.max(0, Math.round((y / maxScroll) * 100))));
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll);
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, [motionEnabled, route.kind]);

  // Global Cmd/Ctrl + K command palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setResumeOpen(false);
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigateChapter = useCallback(
    (id: ChapterId) => {
      const scrollToTarget = () => {
        const el = document.getElementById(id);
        el?.scrollIntoView({ behavior: motionEnabled ? 'smooth' : 'auto', block: 'start' });
      };

      if (route.kind !== 'home') {
        window.history.pushState({}, '', `/#${id}`);
        setRoute({ kind: 'home' });
        window.setTimeout(scrollToTarget, 60);
      } else {
        window.history.replaceState({}, '', `/#${id}`);
        scrollToTarget();
      }
    },
    [motionEnabled, route.kind],
  );

  const goHome = useCallback(() => {
    if (route.kind !== 'home') {
      window.history.pushState({}, '', '/');
      setRoute({ kind: 'home' });
    }
    window.scrollTo({ top: 0, behavior: motionEnabled ? 'smooth' : 'auto' });
  }, [motionEnabled, route.kind]);

  const openProject = useCallback((slug: string) => {
    stageControllerRef.current?.stopVoice();
    window.history.pushState({}, '', `/projects/${encodeURIComponent(slug)}`);
    setRoute({ kind: 'project', slug });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openResume = useCallback((source: string) => {
    stageControllerRef.current?.stopVoice();
    setResumeSource(source);
    setResumeOpen(true);
  }, []);

  const handleFormDisabledByServer = useCallback(() => {
    bootstrap.setSettings((prev) => ({ ...prev, contactFormEnabled: false }));
  }, [bootstrap]);

  const showAnnouncement =
    Boolean(bootstrap.settings.announcementText) &&
    dismissedAnnouncement !== bootstrap.settings.announcementText;

  return (
    <div className="relative min-h-[100svh]">
      <AmbientDust motionEnabled={motionEnabled} />

      <TopBar
        activeChapter={route.kind === 'project' ? 'work' : activeChapter}
        scrollPercent={scrollPercent}
        motionEnabled={motionEnabled}
        onToggleMotion={() => setMotionEnabled((prev) => !prev)}
        onOpenPalette={() => setPaletteOpen(true)}
        onOpenResume={() => openResume('header')}
        onNavigateChapter={navigateChapter}
        onGoHome={goHome}
      />

      {/* Public Settings Banners (Maintenance Mode / Announcement) */}
      {(bootstrap.settings.maintenanceMode || showAnnouncement) && (
        <div className="no-print fixed inset-x-0 top-[74px] z-20 mx-auto flex w-[min(92%,780px)] flex-col gap-2 px-2 pt-2">
          {bootstrap.settings.maintenanceMode && (
            <div
              role="status"
              className="flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50/95 px-4 py-2 text-xs text-amber-950 shadow-sm backdrop-blur-md"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Maintenance mode is active — portfolio content remains readable while updates or
                submissions may be paused.
              </span>
            </div>
          )}
          {showAnnouncement && (
            <div
              role="status"
              className="flex items-center justify-between gap-2.5 rounded-xl border border-[rgba(85,67,232,0.28)] bg-[#f3f2ff]/95 px-4 py-2 text-xs text-[#2b2468] shadow-sm backdrop-blur-md"
            >
              <span className="inline-flex items-center gap-2">
                <Megaphone className="h-3.5 w-3.5 shrink-0 text-[var(--purple)]" />
                {bootstrap.settings.announcementText}
              </span>
              <button
                type="button"
                aria-label="Dismiss announcement"
                onClick={() => setDismissedAnnouncement(bootstrap.settings.announcementText)}
                className="cursor-pointer rounded-full p-0.5 hover:bg-white/70"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {route.kind === 'project' && (
        <CaseStudyPage
          slug={route.slug}
          allProjects={bootstrap.allProjects}
          onBack={() => navigateChapter('work')}
          onOpenProject={openProject}
        />
      )}

      {/* Keep home mounted while viewing a case study so the single persistent Three.js stage never unmounts (ADR-003). */}
      <main
        className={
          route.kind === 'project' ? 'hidden' : 'mx-auto w-[min(90%,1240px)]'
        }
        aria-hidden={route.kind === 'project'}
      >
          {/* Chapter 01: Intro */}
          <section
            id="intro"
            className="flex min-h-[100svh] scroll-mt-20 flex-col justify-center pt-28 pb-6 lg:py-24"
          >
            <div className="w-full lg:w-[50%]">
              <div className="eyebrow-pill max-w-full overflow-hidden">
                <span
                  className="h-2 w-2 shrink-0 rounded-full bg-[var(--mint)]"
                  aria-hidden="true"
                />
                <span className="truncate">
                  B.Tech CSE · Full-Stack &amp; AI · Kashmir
                  {bootstrap.settings.openToWork ? ' · Open to Work' : ''}
                </span>
              </div>

              <h1 className="mt-5 text-[clamp(2.75rem,5.2vw,4.7rem)] font-bold leading-[1.01] tracking-[-0.06em] text-[var(--ink)]">
                Building systems
                <br />
                that feel <em className="font-semibold text-[var(--purple)] italic">alive.</em>
              </h1>

              <p className="mt-5 max-w-[48ch] text-[clamp(1rem,1.28vw,1.18rem)] leading-[1.68] text-[var(--muted)]">
                I’m <strong className="font-semibold text-[var(--ink)]">Sheikh Abdul Wahid</strong>{' '}
                — designing resilient backend architectures, applied AI pipelines, and calm
                interactive 3D web experiences.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigateChapter('work')}
                  className="btn-pill btn-solid min-h-[48px] px-6 text-[15px]"
                >
                  Explore Selected Work
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateChapter('systems')}
                  className="btn-pill min-h-[48px] px-6 text-[15px]"
                >
                  View Architecture
                </button>
              </div>

              <div className="ticker" aria-label="Core stack marquee">
                <div className="reel">
                  {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
                    <span key={`${item}-${idx}`} className="reel-item">
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Single persistent Three.js 0.180 stage placed inline after Hero on mobile and fixed right-column on desktop */}
            <div className="lg:contents">
              <WahidStage
                phase={scrollPhase}
                motionEnabled={motionEnabled}
                paused={paletteOpen || resumeOpen || route.kind === 'project'}
                docked={route.kind === 'project'}
                onControllerReady={(ctrl) => {
                  stageControllerRef.current = ctrl;
                }}
              />
            </div>
          </section>

          <WorkSection
            allProjects={bootstrap.allProjects}
            technologies={bootstrap.technologies}
            bootstrapSource={bootstrap.projectsSource}
            isBootstrapping={bootstrap.isLoading}
            onRetryBootstrap={bootstrap.retryAll}
            onOpenProject={openProject}
          />

          <SystemsSection
            profile={bootstrap.profile}
            technologies={bootstrap.technologies}
            profileSource={bootstrap.profileSource}
            technologiesSource={bootstrap.technologiesSource}
          />

          <ContactSection
            contactFormEnabled={bootstrap.settings.contactFormEnabled}
            openToWork={bootstrap.settings.openToWork}
            onFormDisabledByServer={handleFormDisabledByServer}
            onOpenResumeFromContact={() => openResume('contact')}
          />
      </main>

      {route.kind === 'home' && (
        <ChapterRail
          activeChapter={activeChapter}
          scrollPercent={scrollPercent}
          dataSource={bootstrap.overallSource}
          maintenanceMode={bootstrap.settings.maintenanceMode}
          onNavigateChapter={navigateChapter}
        />
      )}

      <Footer onNavigateChapter={navigateChapter} onOpenResume={() => openResume('footer')} />

      <CommandPalette
        open={paletteOpen}
        projects={bootstrap.allProjects}
        motionEnabled={motionEnabled}
        onClose={() => setPaletteOpen(false)}
        onNavigateChapter={navigateChapter}
        onOpenProject={openProject}
        onToggleMotion={() => setMotionEnabled((prev) => !prev)}
        onOpenResume={() => openResume('palette')}
        onPlayIntro={() => stageControllerRef.current?.trigger(0)}
      />

      <ResumeModal
        open={resumeOpen}
        source={resumeSource}
        profile={bootstrap.profile}
        projects={bootstrap.allProjects}
        technologies={bootstrap.technologies}
        dataSource={bootstrap.profileSource}
        onClose={() => setResumeOpen(false)}
      />
    </div>
  );
}
