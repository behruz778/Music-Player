import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Disc3,
  ListMusic,
  PlayCircle,
  Settings,
  Sliders,
  Upload,
  Youtube,
} from 'lucide-react';
import { UnifiedPlayerProvider, useUnifiedPlayer } from './context/UnifiedPlayerContext';
import { useSwipeDismiss } from './hooks/useSwipeDismiss';
import { NavTab } from './types/media';
import { YouTubeView } from './views/YouTubeView';
import { LibraryView } from './views/LibraryView';
import { PlaylistsView } from './views/PlaylistsView';
import { PlaylistDetailView } from './views/PlaylistDetailView';
import { SettingsView } from './views/SettingsView';
import { EqualizerSheet } from './components/EqualizerSheet';
import { GlobalPlayerBar } from './components/GlobalPlayerBar';
import { NowPlayingOverlay } from './components/NowPlayingOverlay';
import { VideoPlayerView } from './components/VideoPlayerView';
import { PersistentYouTubeViewport } from './components/PersistentYouTubeViewport';
import { QueueDrawer } from './components/QueueDrawer';
import { PlaylistModal } from './components/PlaylistModal';
import { ToastContainer } from './components/ToastContainer';
import {
  OfflineIndicator,
  PWAInstallButton,
  PWAInstallPrompt,
} from './components/PWAComponents';

type DockNavId = Exclude<NavTab, 'playlist'> | 'equalizer';

const NAV_ITEMS: {
  id: DockNavId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  accent: 'youtube' | 'music';
}[] = [
  { id: 'youtube', label: 'YouTube Video', shortLabel: 'YouTube', icon: Youtube, accent: 'youtube' },
  { id: 'library', label: 'Musiqa', shortLabel: 'Musiqa', icon: Disc3, accent: 'music' },
  { id: 'playlists', label: 'Pleylistlar', shortLabel: 'Pleylist', icon: ListMusic, accent: 'music' },
  { id: 'equalizer', label: 'Ekvalayzer', shortLabel: 'EQ', icon: Sliders, accent: 'music' },
  { id: 'settings', label: 'Sozlamalar', shortLabel: 'Sozlama', icon: Settings, accent: 'music' },
];

const AppShell: React.FC = () => {
  const {
    playlists,
    uploadLocalFiles,
    currentTrack,
    videoPlayerMode,
    minimizeVideoToPiP,
    isNowPlayingOpen,
    setIsNowPlayingOpen,
    isQueueOpen,
    setIsQueueOpen,
    playlistModalTrack,
    setPlaylistModalTrack,
    togglePlay,
    nextTrack,
    prevTrack,
    eqSettings,
    isEqOpen,
    setIsEqOpen,
  } = useUnifiedPlayer();

  const [activeTab, setActiveTab] = useState<NavTab>('youtube');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const mainScrollRef = useRef<HTMLDivElement | null>(null);
  const sidebarFileInputRef = useRef<HTMLInputElement | null>(null);
  const lastTabRef = useRef<NavTab>('youtube');

  const handleNavigate = useCallback((tab: NavTab) => {
    setActiveTab((prev) => {
      if (prev !== tab && prev !== 'playlist') {
        lastTabRef.current = prev;
      }
      return tab;
    });
    if (tab !== 'playlist') {
      setSelectedPlaylistId(null);
    }
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleDockItemClick = useCallback(
    (id: DockNavId) => {
      if (id === 'equalizer') {
        setIsEqOpen(!isEqOpen);
        return;
      }
      handleNavigate(id);
    },
    [handleNavigate, isEqOpen, setIsEqOpen]
  );

  const handleOpenPlaylist = useCallback((playlistId: string) => {
    setSelectedPlaylistId(playlistId);
    setActiveTab('playlist');
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Android Hardware / System Back Button (popstate) closes open overlays/players instead of exiting app
  const activeLayerKey = playlistModalTrack
    ? 'playlistModal'
    : isQueueOpen
    ? 'queue'
    : isEqOpen
    ? 'eq'
    : isNowPlayingOpen
    ? 'nowPlaying'
    : videoPlayerMode === 'full'
    ? 'videoFull'
    : activeTab === 'playlist'
    ? 'playlistDetail'
    : null;

  const pushedHistoryKeyRef = useRef<string | null>(null);
  const activeLayerRef = useRef<string | null>(null);
  activeLayerRef.current = activeLayerKey;

  useEffect(() => {
    if (activeLayerKey && pushedHistoryKeyRef.current !== activeLayerKey) {
      try {
        window.history.pushState({ sadoLayer: activeLayerKey }, '');
        pushedHistoryKeyRef.current = activeLayerKey;
      } catch {
        // Ignore restricted history contexts
      }
    } else if (!activeLayerKey) {
      pushedHistoryKeyRef.current = null;
    }
  }, [activeLayerKey]);

  useEffect(() => {
    const onPopState = () => {
      const layer = activeLayerRef.current;
      if (!layer) return;
      pushedHistoryKeyRef.current = null;
      if (layer === 'playlistModal') {
        setPlaylistModalTrack(null);
      } else if (layer === 'queue') {
        setIsQueueOpen(false);
      } else if (layer === 'eq') {
        setIsEqOpen(false);
      } else if (layer === 'nowPlaying') {
        setIsNowPlayingOpen(false);
      } else if (layer === 'videoFull') {
        minimizeVideoToPiP();
      } else if (layer === 'playlistDetail') {
        handleNavigate('playlists');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [
    handleNavigate,
    minimizeVideoToPiP,
    setIsEqOpen,
    setIsNowPlayingOpen,
    setIsQueueOpen,
    setPlaylistModalTrack,
  ]);

  // iOS Left-Edge Swipe Right on secondary tabs (Settings / Playlists / Library) returns to previous tab
  const hasBlockingOverlay = Boolean(
    playlistModalTrack || isQueueOpen || isEqOpen || isNowPlayingOpen || videoPlayerMode === 'full'
  );
  const { bindSwipeHandlers: bindTabEdgeSwipe } = useSwipeDismiss({
    enabled: !hasBlockingOverlay && activeTab !== 'youtube' && activeTab !== 'playlist',
    onSwipeBack: () => handleNavigate(lastTabRef.current !== activeTab ? lastTabRef.current : 'youtube'),
  });

  // Desktop keyboard shortcuts (Space play/pause, Shift+Arrow next/prev)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space' && currentTrack) {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowRight' && e.shiftKey) {
        e.preventDefault();
        nextTrack();
      } else if (e.code === 'ArrowLeft' && e.shiftKey) {
        e.preventDefault();
        prevTrack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentTrack, nextTrack, prevTrack, togglePlay]);

  const handleSidebarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await uploadLocalFiles(files);
      handleNavigate('library');
    }
    e.target.value = '';
  };

  const hasFloatingMusicMini = Boolean(currentTrack && videoPlayerMode === 'none');

  return (
    <div className="min-h-[100dvh] h-[100dvh] bg-[#0A0A0C] text-[#F5F5F7] flex overflow-hidden relative">
      <input
        ref={sidebarFileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg"
        multiple
        onChange={handleSidebarUpload}
        className="hidden"
      />

      {/* ================================================================
          DESKTOP (>= 1024px): Translucent Liquid Glass Left Sidebar
         ================================================================ */}
      <aside className="hidden lg:flex w-[256px] shrink-0 h-full p-3 pr-0 flex-col z-30">
        <div className="flex-1 rounded-3xl liquid-glass-strong p-4 flex flex-col gap-5 overflow-hidden">
          {/* App Brand */}
          <button
            type="button"
            onClick={() => handleNavigate('youtube')}
            className="flex items-center gap-3 px-1.5 text-left cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FF2D55] via-[#FF5E3A] to-[#FF9F0A] flex items-center justify-center text-white shadow-lg shadow-[#FF9F0A]/25 shrink-0">
              <PlayCircle size={22} />
            </div>
            <div className="min-w-0">
              <p className="text-base font-extrabold font-display tracking-tight text-white">
                Sado
              </p>
              <p className="text-[11px] text-neutral-400 truncate">Musiqa va Video</p>
            </div>
          </button>

          {/* Main 5 Navigation Items (EQ opens Liquid Glass Sheet over current screen) */}
          <nav className="space-y-1" aria-label="Asosiy navigatsiya">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isEqItem = item.id === 'equalizer';
              const isEqCustomized =
                eqSettings.enabled && (eqSettings.preset !== 'flat' || (eqSettings.reverb ?? 0) > 0);
              const isActive = isEqItem
                ? isEqOpen
                : activeTab === item.id ||
                  (activeTab === 'playlist' && item.id === 'playlists');
              const activeClasses =
                item.accent === 'youtube'
                  ? 'bg-[#FF2D55]/20 text-white border border-[#FF2D55]/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                  : 'bg-[#FF9F0A]/20 text-white border border-[#FF9F0A]/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]';
              const activeIconColor =
                item.accent === 'youtube' ? 'text-[#FF2D55]' : 'text-[#FF9F0A]';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleDockItemClick(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-[13px] font-semibold transition-all cursor-pointer ${
                    isActive
                      ? activeClasses
                      : 'text-neutral-400 hover:text-white hover:bg-white/[0.06] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon size={18} strokeWidth={isActive ? 2.3 : 1.9} />
                    <span>{item.label}</span>
                  </span>
                  {isEqItem && isEqCustomized && !isActive && (
                    <span className="w-2 h-2 rounded-full bg-[#FF9F0A]" />
                  )}
                  {isActive && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        item.accent === 'youtube' ? 'bg-[#FF2D55]' : 'bg-[#FF9F0A]'
                      } ${activeIconColor}`}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Local Audio Quick Upload */}
          <button
            type="button"
            onClick={() => sidebarFileInputRef.current?.click()}
            className="w-full py-2.5 px-3.5 rounded-2xl bg-[#FF9F0A]/15 hover:bg-[#FF9F0A]/25 border border-[#FF9F0A]/30 text-[#FF9F0A] text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Upload size={14} />
            <span>MP3 / Audio yuklash</span>
          </button>

          {/* Quick Playlists List */}
          <div className="flex-1 min-h-0 flex flex-col border-t border-white/[0.08] pt-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 px-2 mb-2">
              Pleylistlarim
            </p>
            <div className="flex-1 overflow-y-auto space-y-1 pr-1">
              {playlists.map((pl) => {
                const isSelected = activeTab === 'playlist' && selectedPlaylistId === pl.id;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => handleOpenPlaylist(pl.id)}
                    className={`w-full px-2.5 py-2 rounded-xl text-left text-xs font-medium truncate transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white/[0.12] text-white font-semibold'
                        : 'text-neutral-400 hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    {pl.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Install App Footer */}
          <div className="pt-2 border-t border-white/[0.08]">
            <PWAInstallButton compact />
          </div>
        </div>
      </aside>

      {/* ================================================================
          MAIN CONTENT SCROLL VIEWPORT
         ================================================================ */}
      <main
        ref={mainScrollRef}
        {...bindTabEdgeSwipe}
        className={`flex-1 min-w-0 h-full overflow-y-auto overflow-x-hidden px-4 sm:px-6 pt-0 ${
          hasFloatingMusicMini ? 'pb-48 lg:pb-28' : 'pb-32 lg:pb-12'
        }`}
      >
        <div className="max-w-[1280px] mx-auto w-full">
          {activeTab === 'youtube' && <YouTubeView />}
          {activeTab === 'library' && (
            <LibraryView onOpenPlaylist={handleOpenPlaylist} />
          )}
          {activeTab === 'playlists' && (
            <PlaylistsView onOpenPlaylist={handleOpenPlaylist} />
          )}
          {activeTab === 'playlist' && selectedPlaylistId && (
            <PlaylistDetailView
              playlistId={selectedPlaylistId}
              onBack={() => handleNavigate('playlists')}
              onNavigate={handleNavigate}
            />
          )}
          {activeTab === 'settings' && <SettingsView />}
        </div>
      </main>

      {/* ================================================================
          MOBILE & TABLET (< 1024px): Floating Pill-Shaped Liquid Glass Dock
         ================================================================ */}
      <nav
        aria-label="Mobil navigatsiya"
        className="lg:hidden fixed left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[460px] bottom-dock-offset z-40"
      >
        <div className="rounded-full liquid-glass-pill px-1.5 py-1.5 grid grid-cols-5 items-center gap-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isEqItem = item.id === 'equalizer';
            const isEqCustomized =
              eqSettings.enabled && (eqSettings.preset !== 'flat' || (eqSettings.reverb ?? 0) > 0);
            const isActive = isEqItem
              ? isEqOpen
              : activeTab === item.id ||
                (activeTab === 'playlist' && item.id === 'playlists');
            const activePill =
              item.accent === 'youtube'
                ? 'bg-[#FF2D55]/25 text-[#FF2D55] border border-[#FF2D55]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                : 'bg-[#FF9F0A]/25 text-[#FF9F0A] border border-[#FF9F0A]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleDockItemClick(item.id)}
                className={`relative flex flex-col items-center justify-center py-1.5 px-1 rounded-full transition-all duration-200 cursor-pointer ${
                  isActive
                    ? activePill
                    : 'text-neutral-400 hover:text-white border border-transparent'
                }`}
              >
                <Icon size={18} strokeWidth={isActive ? 2.3 : 1.9} />
                <span className="text-[10px] font-semibold mt-0.5 leading-none truncate max-w-full">
                  {item.shortLabel}
                </span>
                {isEqItem && isEqCustomized && !isActive && (
                  <span className="absolute top-1.5 right-3 w-1.5 h-1.5 rounded-full bg-[#FF9F0A]" />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* ================================================================
          GLOBAL PERSISTENT MEDIA PLAYERS & OVERLAYS (Mutually Exclusive)
         ================================================================ */}
      <PersistentYouTubeViewport />
      <VideoPlayerView />
      <GlobalPlayerBar />
      <NowPlayingOverlay />
      <EqualizerSheet />
      <QueueDrawer />
      <PlaylistModal />
      <ToastContainer />
      <OfflineIndicator />
      <PWAInstallPrompt />
    </div>
  );
};

export function App() {
  return (
    <UnifiedPlayerProvider>
      <AppShell />
    </UnifiedPlayerProvider>
  );
}

export default App;
