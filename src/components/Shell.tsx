// App chrome: custom title bar, collapsible sidebar (a drawer on phones), command palette,
// shortcut sheet, onboarding tour, background-task dock, global drag-and-drop, wallpaper and low-end hint.
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Gauge,
  Keyboard,
  Loader2,
  Menu,
  Minus,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings as SettingsIcon,
  Square,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cancelJob, clearFinishedJobs, pauseJob, resumeJob, setQueuePaused, useJobs, type Job } from '../store/jobs';
import { navigate, setPending, toast, useApp } from '../store/app';
import { setSettings, useSettings } from '../store/settings';
import { WALLPAPERS } from '../themes/themes';
import { GROUP_ORDER, allTools, type ToolDef } from '../tools/registry';
import { isLowEndDevice, formatDuration } from '../lib/util';
import { pushBackHandler } from '../lib/back';
import { isAndroid, isDesktop, isTouch } from '../lib/platform';
import { useIsPhone } from '../lib/media';
import { cn } from '../utils/cn';
import { Button, Kbd, Modal, ProgressBar } from './ui';

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="pdfcut-logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--accent)' }} />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#pdfcut-logo-g)" />
      <path d="M21 12h15l10 10v30H21z" fill="#fff" opacity="0.96" />
      <path d="M36 12v10h10" fill="none" stroke="#c4b5fd" strokeWidth="2" />
      <path d="M15 36h34" stroke="#fff" strokeWidth="2.5" strokeDasharray="4 3" />
      <circle cx="18" cy="36" r="3.5" fill="none" stroke="#fff" strokeWidth="2.5" />
      <circle cx="46" cy="36" r="3.5" fill="none" stroke="#fff" strokeWidth="2.5" />
    </svg>
  );
}

export function ViewSkeleton() {
  return (
    <div className="space-y-4 p-4 md:p-6" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-8 w-56 rounded-lg" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="skeleton h-28 rounded-card" />
        ))}
      </div>
    </div>
  );
}

export function Wallpaper() {
  const s = useSettings();
  const wp = WALLPAPERS.find((w) => w.id === s.wallpaper);
  const background = s.wallpaperImage ? `url(${s.wallpaperImage}) center / cover no-repeat` : wp?.css ?? 'none';
  if (!s.wallpaperImage && (!wp || wp.id === 'none')) return null;
  const animated = wp?.animated && !s.performanceMode && !s.reduceMotion && s.animations;
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div
        className="absolute inset-0 scale-105"
        style={{
          background,
          opacity: s.wallpaperOpacity / 100,
          filter: !s.performanceMode && s.wallpaperBlur > 0 ? `blur(${s.wallpaperBlur}px)` : undefined,
        }}
      />
      {animated && <div className="wallpaper-blob" />}
      <div className="absolute inset-0 bg-black" style={{ opacity: s.wallpaperDim / 100 }} />
    </div>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="btn btn-ghost btn-sm h-9 w-9 p-0 md:h-8 md:w-8">
      {children}
    </button>
  );
}

/** Minimize / maximize / close for the frameless desktop window. Not rendered in the browser or on Android. */
function WindowControls() {
  const bridge = typeof window === 'undefined' ? undefined : window.pdfcut;
  const [maximized, setMaximized] = useState(false);
  useEffect(() => {
    if (!bridge) return;
    void bridge.window.isMaximized().then(setMaximized);
    return bridge.window.onMaximizeChange(setMaximized);
  }, [bridge]);
  if (!bridge) return null;
  return (
    <div className="ms-1 flex items-center gap-0.5 border-s border-line ps-2">
      <button type="button" className="win-btn" aria-label="Minimize window" title="Minimize" onClick={() => bridge.window.minimize()}>
        <Minus className="h-4 w-4" />
      </button>
      <button
        type="button"
        className="win-btn"
        aria-label={maximized ? 'Restore window' : 'Maximize window'}
        title={maximized ? 'Restore' : 'Maximize'}
        onClick={() => bridge.window.toggleMaximize()}
      >
        <Square className="h-3.5 w-3.5" />
      </button>
      <button type="button" className="win-btn win-close" aria-label="Close window" title="Close" onClick={() => bridge.window.close()}>
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function TitleBar() {
  const { t } = useTranslation();
  const phone = useIsPhone();
  const jobsActive = useJobs((s) => s.jobs.filter((j) => j.status === 'running' || j.status === 'queued' || j.status === 'paused').length);
  // Subscribing to the theme setting re-renders the bar when the mode changes.
  useSettings((s) => s.themeMode);
  const mode = document.documentElement.dataset.mode ?? 'light';
  const openSearch = (): void => {
    useApp.setState({ paletteOpen: true });
  };
  return (
    <header className="app-titlebar glass relative z-20 flex h-12 shrink-0 select-none items-center gap-2 border-b border-line px-2 md:gap-3 md:px-3">
      {phone && (
        <IconBtn label={t('nav.menu')} onClick={() => useApp.setState({ navOpen: true })}>
          <Menu className="h-5 w-5" />
        </IconBtn>
      )}
      <button type="button" onClick={() => navigate('home')} className="flex items-center gap-2 rounded-lg px-1 py-1" aria-label={t('nav.home')}>
        <Logo className="h-7 w-7" />
        <span className="font-semibold tracking-tight">{t('app.name')} <small className="text-xs text-muted">v4.0</small></span>
      </button>
      {phone ? (
        <div className="ms-auto flex items-center gap-1">
          {jobsActive > 0 && <span className="badge">{jobsActive}</span>}
          <IconBtn label={t('app.search')} onClick={openSearch}>
            <Search className="h-4 w-4" />
          </IconBtn>
          <IconBtn label={t('theme.toggle')} onClick={() => setSettings({ themeMode: mode === 'light' ? 'dark' : 'light' })}>
            {mode === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </IconBtn>
          <IconBtn label={t('nav.settings')} onClick={() => navigate('settings')}>
            <SettingsIcon className="h-4 w-4" />
          </IconBtn>
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={openSearch}
            className="input mx-auto flex max-w-md flex-1 items-center gap-2 text-start text-muted"
            aria-label={t('app.search')}
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="flex-1 truncate">{t('app.search')}</span>
            {!isTouch() && <Kbd>Ctrl K</Kbd>}
          </button>
          <div className="flex items-center gap-1">
            {jobsActive > 0 && <span className="badge">{jobsActive}</span>}
            <IconBtn label={t('theme.toggle')} onClick={() => setSettings({ themeMode: mode === 'light' ? 'dark' : 'light' })}>
              {mode === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </IconBtn>
            <IconBtn label={t('nav.help')} onClick={() => useApp.setState({ shortcutsOpen: true })}>
              <Keyboard className="h-4 w-4" />
            </IconBtn>
            <IconBtn label={t('nav.settings')} onClick={() => navigate('settings')}>
              <SettingsIcon className="h-4 w-4" />
            </IconBtn>
            {isDesktop() && <WindowControls />}
          </div>
        </>
      )}
    </header>
  );
}

export function Sidebar() {
  const { t } = useTranslation();
  const phone = useIsPhone();
  const route = useApp((s) => s.route);
  const open = useApp((s) => s.navOpen);
  const collapsed = useSettings((s) => s.sidebarCollapsed) && !phone;
  const close = (): void => {
    useApp.setState({ navOpen: false });
  };
  const rtl = document.documentElement.dir === 'rtl';

  // The Android back button closes the drawer.
  useEffect(() => {
    if (!phone || !open) return;
    return pushBackHandler(() => {
      close();
      return true;
    });
  }, [phone, open]);

  const content = (
    <aside
      aria-label="Main navigation"
      className={cn(
        'glass relative z-10 flex h-full shrink-0 flex-col overflow-y-auto border-e border-line py-3',
        collapsed ? 'w-16 px-2' : 'w-60 px-3',
        phone && 'surface-solid w-72 max-w-[85vw]',
      )}
    >
      {phone && (
        <div className="mb-2 flex items-center justify-between px-2 pb-2">
          <div className="flex items-center gap-2">
            <Logo className="h-7 w-7" />
            <span className="font-semibold tracking-tight">{t('app.name')} <small className="text-xs text-muted">v4.0</small></span>
          </div>
          <button type="button" className="btn btn-ghost btn-sm h-9 w-9 p-0" aria-label={t('common.close')} onClick={close}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {GROUP_ORDER.map((group) => {
        const items = allTools().filter((x) => x.group === group);
        if (items.length === 0) return null;
        return (
          <nav key={group} className="mb-2" aria-label={t(`nav.group.${group}`)}>
            {!collapsed && (
              <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
                {t(`nav.group.${group}`)}
              </div>
            )}
            {items.map((tool) => (
              <NavItem key={tool.id} tool={tool} active={route === tool.id} collapsed={collapsed} label={t(`nav.${tool.id}`, { defaultValue: tool.id })} />
            ))}
          </nav>
        );
      })}
      {!phone && (
        <div className="mt-auto space-y-1 pt-2">
          <button
            type="button"
            onClick={() => setSettings({ sidebarCollapsed: !collapsed })}
            className={cn('btn btn-ghost w-full', collapsed ? 'justify-center px-0' : 'justify-start')}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      )}
    </aside>
  );

  if (!phone) return content;
  const offscreen = rtl ? '100%' : '-100%';
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="drawer"
          className="fixed inset-0 z-40 flex"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <div className="absolute inset-0 bg-black/40" onClick={close} aria-hidden="true" />
          <motion.div
            className="relative z-10 h-full"
            initial={{ x: offscreen }}
            animate={{ x: 0 }}
            exit={{ x: offscreen }}
            transition={{ type: 'spring', stiffness: 420, damping: 38 }}
          >
            {content}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function NavItem({ tool, active, collapsed, label }: { tool: ToolDef; active: boolean; collapsed: boolean; label: string }) {
  const Icon = tool.icon;
  return (
    <button
      type="button"
      onClick={() => navigate(tool.id)}
      aria-current={active ? 'page' : undefined}
      title={label}
      className={cn(
        'relative flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors',
        active ? 'text-accent-fg' : 'text-fg hover:bg-line/60',
        collapsed && 'justify-center px-0',
      )}
    >
      {active && (
        <motion.span
          layoutId="nav-active"
          className="absolute inset-0 rounded-xl bg-accent bg-linear-to-r from-accent to-violet-600"
          transition={{ type: 'spring', stiffness: 520, damping: 40 }}
        />
      )}
      <Icon className="relative h-[18px] w-[18px] shrink-0" aria-hidden="true" />
      <span className={cn('relative truncate', collapsed && 'sr-only')}>{label}</span>
    </button>
  );
}

interface Command {
  id: string;
  label: string;
  icon: ReactNode;
  run: () => void;
}

export function CommandPalette() {
  const { t } = useTranslation();
  const open = useApp((s) => s.paletteOpen);
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const close = (): void => {
    useApp.setState({ paletteOpen: false });
  };

  const commands = useMemo<Command[]>(() => {
    const toolCmds: Command[] = allTools().map((tool) => {
      const Icon = tool.icon;
      return { id: tool.id, label: t(`nav.${tool.id}`, { defaultValue: tool.id }), icon: <Icon className="h-4 w-4" />, run: () => navigate(tool.id) };
    });
    return [
      ...toolCmds,
      { id: 'open', label: t('common.open'), icon: <Search className="h-4 w-4" />, run: () => { navigate('viewer'); window.dispatchEvent(new Event('pdfcut:open-file')); } },
      { id: 'theme', label: t('theme.toggle'), icon: <Sun className="h-4 w-4" />, run: () => setSettings({ themeMode: document.documentElement.dataset.mode === 'light' ? 'dark' : 'light' }) },
      { id: 'perf', label: 'Toggle performance mode', icon: <Gauge className="h-4 w-4" />, run: () => setSettings({ performanceMode: !useSettings.getState().performanceMode }) },
      { id: 'shortcuts', label: t('nav.help'), icon: <Keyboard className="h-4 w-4" />, run: () => useApp.setState({ shortcutsOpen: true }) },
    ];
  }, [t]);

  const needle = q.trim().toLowerCase();
  const results = commands.filter((c) => c.label.toLowerCase().includes(needle) || c.id.includes(needle));

  useEffect(() => {
    if (open) {
      setQ('');
      setIdx(0);
    }
  }, [open]);

  const runAt = (i: number): void => {
    const cmd = results[i];
    if (!cmd) return;
    close();
    cmd.run();
  };

  return (
    <Modal open={open} onClose={close} title={t('app.search')} width="max-w-xl">
      <input
        autoFocus
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setIdx(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setIdx((i) => Math.min(results.length - 1, i + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setIdx((i) => Math.max(0, i - 1));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            runAt(idx);
          }
        }}
        placeholder={t('palette.placeholder')}
        className="input mb-3 w-full"
        aria-label={t('palette.placeholder')}
        role="combobox"
        aria-expanded="true"
        aria-controls="palette-list"
      />
      <ul id="palette-list" role="listbox" className="space-y-1">
        {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">{t('palette.empty')}</li>}
        {results.map((c, i) => (
          <li key={c.id} role="option" aria-selected={i === idx}>
            <button
              type="button"
              onMouseEnter={() => setIdx(i)}
              onClick={() => runAt(i)}
              className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2 text-start text-sm', i === idx ? 'bg-accent text-accent-fg' : 'hover:bg-line/60')}
            >
              {c.icon}
              <span className="flex-1">{c.label}</span>
            </button>
          </li>
        ))}
      </ul>
      {!isTouch() && <p className="mt-3 text-center text-xs text-muted">{t('palette.hint')}</p>}
    </Modal>
  );
}

const SHORTCUTS: Array<[string, string]> = [
  ['Ctrl + K', 'Command palette'],
  ['Ctrl + O', 'Open a PDF'],
  ['Ctrl + ,', 'Settings'],
  ['Ctrl + Z / Ctrl + Shift + Z', 'Undo / redo (page editor, annotations)'],
  ['Ctrl + P', 'Print the current PDF'],
  ['← → / PageUp PageDown', 'Previous / next page (viewer)'],
  ['Ctrl + + / Ctrl + -', 'Zoom in / out (viewer)'],
  ['F', 'Focus mode (viewer)'],
  ['P', 'Presentation mode (viewer)'],
  ['Delete', 'Delete selected item (annotations)'],
  ['?', 'This cheat sheet'],
  ['Esc', 'Close dialogs and panels'],
];

const TOUCH_TIPS: Array<[string, string]> = [
  ['Tap a tool', 'Choose a PDF from your device, or open one from another app with PDFCut'],
  ['Menu', 'All tools, settings and help'],
  ['Search', 'Find any tool by name'],
  ['Viewer toolbar', 'Page number, zoom, view mode, search, read-aloud, presentation, print'],
  ['Page editor', 'Drag a page by its handle, or use the move buttons, to reorder'],
  ['Annotate', 'Draw, highlight and place text with your finger; drag the handles to resize'],
  ['Back gesture', 'Closes a dialog or panel, then returns to Home; press again to leave'],
];

export function ShortcutsModal() {
  const { t } = useTranslation();
  const open = useApp((s) => s.shortcutsOpen);
  const touch = isTouch();
  const close = (): void => {
    useApp.setState({ shortcutsOpen: false });
  };
  const rows = touch ? TOUCH_TIPS : SHORTCUTS;
  return (
    <Modal open={open} onClose={close} title={touch ? t('help.touch_title') : 'Keyboard shortcuts'}>
      <dl className="grid gap-2">
        {rows.map(([keys, what]) => (
          <div key={keys} className="flex items-center justify-between gap-4 rounded-xl px-3 py-2 odd:bg-line/30">
            <dt className="text-sm">{what}</dt>
            <dd className="shrink-0">
              {touch ? <span className="text-sm font-medium">{keys}</span> : <Kbd>{keys}</Kbd>}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-muted">
        {isAndroid()
          ? 'Everything runs on this device. Files are never uploaded. More help is in Help & support.'
          : 'Everything runs on this computer. Files are never uploaded.'}
      </p>
      <div className="mt-3 flex justify-end">
        <Button size="sm" variant="ghost" onClick={() => { close(); navigate('help'); }}>
          {t('nav.help')}
        </Button>
      </div>
    </Modal>
  );
}

const TOUR_DESKTOP = [
  { title: 'Welcome to PDFCut', text: 'Split, merge, compress, convert, OCR, annotate and secure PDFs. Free, private and offline.' },
  { title: 'Drop files anywhere', text: 'Drag a PDF onto any screen to open it in the viewer. Your files never leave this computer.' },
  { title: 'Work in the background', text: 'Long jobs run in the task dock. You can keep working, pause, resume or cancel them.' },
  { title: 'Make it yours', text: 'Pick a theme, wallpaper, language and motion settings in Settings. Press Ctrl+K to jump anywhere.' },
];

const TOUR_ANDROID = [
  { title: 'Welcome to PDFCut', text: 'Split, merge, compress, convert, OCR, annotate and secure PDFs. Free, private and offline.' },
  { title: 'Open a PDF', text: 'Tap any tool to choose a PDF, or open a file from another app with PDFCut. Your files never leave this device.' },
  { title: 'Save and share', text: 'Results are saved to Documents/PDFCut. From there you can share them with any app or pick another folder.' },
  { title: 'Work in the background', text: 'Long jobs keep running while you look around. Pause, resume or cancel them from the task bar.' },
  { title: 'Make it yours', text: 'Pick a theme, language and motion settings in Settings. Help, FAQ and legal notes are in Help & support.' },
];

export function OnboardingModal() {
  const done = useSettings((s) => s.onboardingDone);
  const [step, setStep] = useState(0);
  const tour = isAndroid() ? TOUR_ANDROID : TOUR_DESKTOP;
  const finish = (): void => setSettings({ onboardingDone: true });
  const last = step === tour.length - 1;
  return (
    <Modal
      open={!done}
      onClose={finish}
      title={tour[step].title}
      footer={
        <>
          <Button variant="ghost" onClick={finish}>
            Skip
          </Button>
          {step > 0 && <Button onClick={() => setStep(step - 1)}>Back</Button>}
          <Button variant="primary" onClick={() => (last ? finish() : setStep(step + 1))}>
            {last ? 'Finish' : 'Next'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-muted">{tour[step].text}</p>
        <div className="flex justify-center gap-1.5" aria-label={`Step ${step + 1} of ${tour.length}`}>
          {tour.map((_, i) => (
            <span key={i} className={cn('h-1.5 rounded-full transition-all duration-300', i === step ? 'w-6 bg-accent' : 'w-1.5 bg-line')} />
          ))}
        </div>
      </div>
    </Modal>
  );
}

function JobRow({ job }: { job: Job }) {
  const { t } = useTranslation();
  const active = job.status === 'running' || job.status === 'paused' || job.status === 'queued';
  const statusText: Record<Job['status'], string> = {
    queued: 'Waiting',
    running: job.message || 'Working',
    paused: 'Paused',
    done: 'Finished',
    error: job.error ?? 'Failed',
    cancelled: 'Cancelled',
  };
  return (
    <li className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="truncate font-medium">{job.title}</span>
        <span className="shrink-0 text-xs tabular-nums text-muted">{Math.round(job.progress * 100)}%</span>
      </div>
      <ProgressBar value={job.progress} indeterminate={job.status === 'queued'} />
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <span className="truncate">{statusText[job.status]}</span>
        <span className="flex shrink-0 items-center gap-1">
          {job.eta !== undefined && job.status === 'running' && <span>{t('jobs.eta', { time: formatDuration(job.eta) })}</span>}
          {job.status === 'running' && (
            <button type="button" className="btn btn-ghost btn-sm h-6 px-2" onClick={() => pauseJob(job.id)}>
              {t('common.pause')}
            </button>
          )}
          {job.status === 'paused' && (
            <button type="button" className="btn btn-ghost btn-sm h-6 px-2" onClick={() => resumeJob(job.id)}>
              {t('common.resume')}
            </button>
          )}
          {active && (
            <button type="button" className="btn btn-ghost btn-sm h-6 px-2 text-red-500" onClick={() => cancelJob(job.id)}>
              Cancel
            </button>
          )}
        </span>
      </div>
    </li>
  );
}

export function JobsDock() {
  const { t } = useTranslation();
  const phone = useIsPhone();
  const jobs = useJobs((s) => s.jobs);
  const queuePaused = useJobs((s) => s.queuePaused);
  // Phones start with the dock folded down so it does not cover the tool that is running.
  const [expanded, setExpanded] = useState(!phone);
  const [, setTick] = useState(0);
  const now = Date.now();
  // Automatic checks (page analysis, reading form fields) finish in a moment and are reported inline
  // by the tool that started them, so they only reach the dock while they run or if they fail.
  const visible = jobs.filter((j) => j.status !== 'done' || (!j.quiet && j.finishedAt !== undefined && now - j.finishedAt < 8000));
  const running = visible.find((j) => j.status === 'running');
  const open = visible.length > 0;

  // Finished jobs leave the dock after eight seconds; re-render when the next one is due.
  useEffect(() => {
    const finished = jobs.map((j) => j.finishedAt).filter((v): v is number => v !== undefined && now - v < 8000);
    if (finished.length === 0) return;
    const id = window.setTimeout(() => setTick((x) => x + 1), 8000 - (now - Math.max(...finished)) + 50);
    return () => window.clearTimeout(id);
  }, [jobs, now]);

  // Reserve room at the bottom of every scroll area (see .dock-pad in index.css) so the dock never
  // hides the last controls of a screen.
  useEffect(() => {
    const height = !open ? '0px' : phone ? (expanded ? '60vh' : '4.5rem') : expanded ? '22rem' : '5.5rem';
    document.documentElement.style.setProperty('--dock-h', height);
    return () => {
      document.documentElement.style.removeProperty('--dock-h');
    };
  }, [open, phone, expanded]);

  // The Android back button folds an expanded phone task sheet before leaving the screen.
  useEffect(() => {
    if (!phone || !open || !expanded) return;
    return pushBackHandler(() => {
      setExpanded(false);
      return true;
    });
  }, [phone, open, expanded]);

  return (
    <AnimatePresence>
      {open && phone && !expanded && (
        <motion.button
          key="dock-pill"
          type="button"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          aria-label={t('jobs.title')}
          title={t('jobs.title')}
          onClick={() => setExpanded(true)}
          className="glass fixed end-3 z-40 flex h-11 items-center gap-2 rounded-full px-3.5 shadow-xl"
          style={{ bottom: 'calc(1rem + var(--inset-bottom))' }}
        >
          {running ? (
            <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-accent" aria-hidden="true" />
          )}
          <span className="text-sm font-semibold tabular-nums">
            {running ? `${Math.round(running.progress * 100)}%` : visible.length}
          </span>
        </motion.button>
      )}
      {open && !(phone && !expanded) && (
        <motion.section
          key="dock"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          aria-label={t('jobs.title')}
          className={cn(
            'glass fixed z-40 p-3 shadow-xl',
            phone
              ? 'surface-solid inset-x-0 bottom-0 max-h-[60vh] rounded-t-card'
              : 'bottom-4 end-4 w-80 max-w-[calc(100vw-1.5rem)] rounded-card',
          )}
          style={phone ? { paddingBottom: 'calc(0.75rem + var(--inset-bottom))' } : undefined}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-2 text-start"
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
            >
              <span className="truncate text-sm font-semibold">
                {t('jobs.title')}
                {visible.length > 1 ? ` (${visible.length})` : ''}
              </span>
              {!expanded && running && <span className="shrink-0 text-xs tabular-nums text-muted">{Math.round(running.progress * 100)}%</span>}
              {expanded ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronUp className="h-4 w-4 shrink-0" />}
            </button>
            {expanded && (
              <div className="flex shrink-0 gap-1">
                <button type="button" className="btn btn-ghost btn-sm h-6 px-2" onClick={() => setQueuePaused(!queuePaused)}>
                  {queuePaused ? t('common.resume') : t('common.pause')}
                </button>
                <button type="button" className="btn btn-ghost btn-sm h-6 px-2" onClick={clearFinishedJobs}>
                  {t('jobs.clear')}
                </button>
              </div>
            )}
          </div>
          {!expanded && running && <ProgressBar value={running.progress} className="mt-2" />}
          {expanded && (
            <ul className={cn('mt-2 space-y-3 overflow-auto', phone ? 'max-h-[45vh]' : 'max-h-72')}>
              {visible.slice(0, 6).map((j) => (
                <JobRow key={j.id} job={j} />
              ))}
            </ul>
          )}
          {phone && expanded && <p className="mt-2 text-[11px] text-muted">Tap the title to fold this panel.</p>}
        </motion.section>
      )}
    </AnimatePresence>
  );
}

export function DropOverlay() {
  const { t } = useTranslation();
  const [over, setOver] = useState(false);
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent): boolean => Array.from(e.dataTransfer?.types ?? []).includes('Files');
    const onEnter = (e: DragEvent): void => {
      if (!hasFiles(e)) return;
      depth++;
      setOver(true);
    };
    const onLeave = (): void => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) setOver(false);
    };
    const onOver = (e: DragEvent): void => {
      if (hasFiles(e)) e.preventDefault();
    };
    const onDrop = (e: DragEvent): void => {
      depth = 0;
      setOver(false);
      if (e.defaultPrevented || !e.dataTransfer?.files.length) return;
      e.preventDefault();
      const files = Array.from(e.dataTransfer.files);
      const pdfs = files.filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
      if (pdfs.length === 0) {
        toast({ kind: 'info', title: 'Only PDF files open here', message: 'Use Convert to turn images or text into PDF.' });
        return;
      }
      setPending(pdfs);
      navigate('viewer');
    };
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('dragover', onOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('drop', onDrop);
    };
  }, []);
  return (
    <AnimatePresence>
      {over && (
        <motion.div
          key="drop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="pointer-events-none fixed inset-0 z-[55] grid place-items-center bg-accent/10 backdrop-blur-sm"
        >
          <div className="glass rounded-card px-8 py-6 text-lg font-semibold shadow-2xl">{t('drop.overlay')}</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function LowEndBanner() {
  const s = useSettings();
  const phone = useIsPhone();
  // On Android the first run already turns performance mode on for slower devices, so the hint is not shown.
  if (isAndroid() || s.performanceMode || s.lowEndHintDismissed || !isLowEndDevice()) return null;
  return (
    <div
      className={cn(
        'glass z-30 flex max-w-md items-center gap-3 rounded-card px-4 py-3 text-sm shadow-lg',
        phone ? 'fixed start-4' : 'absolute bottom-4 start-4',
      )}
      style={phone ? { bottom: 'calc(1rem + var(--inset-bottom, 0px) + min(var(--dock-h, 0px), 4.5rem))' } : undefined}
    >
      <Gauge className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
      <span>This computer looks low-powered. Performance mode keeps things smooth.</span>
      <Button size="sm" variant="primary" onClick={() => setSettings({ performanceMode: true, lowEndHintDismissed: true })}>
        Enable
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setSettings({ lowEndHintDismissed: true })}>
        Later
      </Button>
    </div>
  );
}
