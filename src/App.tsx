import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Disc3,
  Heart,
  Home,
  Library,
  ListMusic,
  Plus,
  Search,
  Settings,
  Tv,
  Upload,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GlobalPlayerBar } from './components/GlobalPlayerBar';
import { GoogleYouTubeSignInButton } from './components/GoogleYouTubeSignInButton';
import { NowPlayingOverlay } from './components/NowPlayingOverlay';
import { PersistentYouTubeViewport } from './components/PersistentYouTubeViewport';
import { PlaylistModal } from './components/PlaylistModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAComponents';
import { QueueDrawer } from './components/QueueDrawer';
import { SettingsModal } from './components/SettingsModal';
import { ToastContainer } from './components/ToastContainer';
import { UnifiedPlayerProvider, useUnifiedPlayer } from './context/UnifiedPlayerContext';
import { LibrarySubTab, NavTab } from './types/media';
import { HomeView } from './views/HomeView';
import { LibraryView } from './views/LibraryView';
import { PlaylistDetailView } from './views/PlaylistDetailView';
import { SearchView } from './views/SearchView';
import { YouTubeView } from './views/YouTubeView';

const SadoLogoMark: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <rect width="64" height="64" rx="16" fill="#1DB954" />
    <path
      d="M17 26C25 22 39 22 47 26"
      stroke="#0A0A0A"
      strokeWidth="4.5"
      strokeLinecap="round"
    />
    <path
      d="M21 34.5C27 31.5 37 31.5 43 34.5"
      stroke="#0A0A0A"
      strokeWidth="4"
      strokeLinecap="round"
    />
    <path
      d="M25 42.5C29 40.5 35 40.5 39 42.5"
      stroke="#0A0A0A"
      strokeWidth="3.5"
      strokeLinecap="round"
    />
  </svg>
);

const AppShell: React.FC = () => {
  const {
    playlists,
    localTracks,
    likedTracks,
    history,
    queue,
    currentTrack,
    togglePlay,
    uploadLocalFiles,
    playTrack,
    createPlaylist,
    setIsQueueOpen,
    setIsSettingsOpen,
  } = useUnifiedPlayer();

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [librarySubTab, setLibrarySubTab] = useState<LibrarySubTab>('playlists');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const mainScrollRef = useRef<HTMLDivElement | null>(null);
  const sidebarFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab, selectedPlaylistId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !currentTrack) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'BUTTON' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      togglePlay();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentTrack, togglePlay]);

  const handleOpenLibrarySubTab = (sub: LibrarySubTab) => {
    setLibrarySubTab(sub);
    setSelectedPlaylistId(null);
    setActiveTab('library');
  };

  const handleOpenPlaylist = (playlistId: string) => {
    setSelectedPlaylistId(playlistId);
    setActiveTab('playlist');
  };

  const handleQuickCreatePlaylist = () => {
    const created = createPlaylist(`Mening pleylistim #${playlists.length + 1}`);
    handleOpenPlaylist(created.id);
  };

  const handleSidebarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const saved = await uploadLocalFiles(files);
    if (saved.length > 0) {
      playTrack(saved[0], saved);
      handleOpenLibrarySubTab('local');
    }
    e.target.value = '';
  };

  const navItems: { id: Exclude<NavTab, 'playlist'>; label: string; icon: React.ElementType }[] = [
    { id: 'home', label: 'Asosiy', icon: Home },
    { id: 'search', label: 'Qidiruv', icon: Search },
    { id: 'youtube', label: 'YouTube', icon: Tv },
    { id: 'library', label: 'Kutubxona', icon: Library },
  ];

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#0A0A0A] text-[#F5F5F5] flex">
      <input
        ref={sidebarFileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg"
        multiple
        onChange={handleSidebarUpload}
        className="hidden"
      />

      {/* Desktop Left Sidebar */}
      <aside
        className="hidden lg:flex flex-col shrink-0 h-dvh sticky top-0 bg-[#0D0D0D] border-r border-white/8"
        style={{
          width: 'var(--sidebar-w)',
          paddingBottom: 'var(--desktop-player-h)',
        }}
      >
        <div className="px-5 pt-5 pb-4 flex items-center justify-between">
          <button
            onClick={() => {
              setActiveTab('home');
              setSelectedPlaylistId(null);
            }}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <SadoLogoMark className="w-8 h-8" />
            <span className="text-xl font-extrabold font-display tracking-tight text-white">
              Sado
            </span>
          </button>

          <button
            onClick={() => setIsSettingsOpen(true)}
            className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
            title="Sozlamalar"
            aria-label="Sozlamalar"
          >
            <Settings size={17} />
          </button>
        </div>

        <nav className="px-3 space-y-1" aria-label="Asosiy navigatsiya">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              activeTab === item.id || (activeTab === 'playlist' && item.id === 'library');
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id !== 'library') setSelectedPlaylistId(null);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white/10 text-white'
                    : 'text-neutral-400 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <Icon size={19} className={active ? 'text-[#1DB954]' : ''} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="px-3 pt-4">
          <button
            onClick={() => sidebarFileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#181818] hover:bg-[#222222] border border-white/8 text-xs font-semibold text-neutral-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload size={15} className="text-[#1DB954]" />
            Mahalliy audio yuklash
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pt-5 space-y-4">
          <div className="space-y-1">
            <button
              onClick={() => handleOpenLibrarySubTab('liked')}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Heart size={15} className="text-[#1DB954]" />
                Sevimlilar
              </span>
              <span className="font-mono tabular-nums text-neutral-500">{likedTracks.length}</span>
            </button>
            <button
              onClick={() => handleOpenLibrarySubTab('local')}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Disc3 size={15} className="text-neutral-400" />
                Yuklanganlar
              </span>
              <span className="font-mono tabular-nums text-neutral-500">{localTracks.length}</span>
            </button>
            <button
              onClick={() => handleOpenLibrarySubTab('history')}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Clock size={15} className="text-neutral-400" />
                Tarix
              </span>
              <span className="font-mono tabular-nums text-neutral-500">{history.length}</span>
            </button>
          </div>

          <div className="pt-3 border-t border-white/8 space-y-1.5">
            <div className="flex items-center justify-between px-3">
              <span className="text-xs font-semibold text-neutral-400">Pleylistlar</span>
              <button
                onClick={handleQuickCreatePlaylist}
                className="p-1 rounded-md text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Yangi pleylist yaratish"
                aria-label="Yangi pleylist yaratish"
              >
                <Plus size={15} />
              </button>
            </div>

            <div className="space-y-0.5">
              {playlists.map((pl) => {
                const isSelected = activeTab === 'playlist' && selectedPlaylistId === pl.id;
                return (
                  <button
                    key={pl.id}
                    onClick={() => handleOpenPlaylist(pl.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer text-left ${
                      isSelected
                        ? 'bg-white/10 text-[#1DB954] font-semibold'
                        : 'text-neutral-400 hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    <span className="truncate">{pl.name}</span>
                    <span className="font-mono tabular-nums text-[11px] text-neutral-500 shrink-0">
                      {pl.tracks.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sidebar Footer: YouTube Account + Phone Install */}
        <div className="p-3 border-t border-white/6 space-y-2">
          <div className="w-full overflow-hidden">
            <GoogleYouTubeSignInButton compact />
          </div>
          <PWAInstallButton compact alwaysShow />
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-dvh bg-[#121212]">
        {/* Mobile Compact Top Bar */}
        <header
          className="lg:hidden sticky top-0 z-30 px-3 bg-[#121212]/92 backdrop-blur-xl border-b border-white/8 flex items-center justify-between gap-2"
          style={{ height: 'var(--topbar-h)' }}
        >
          <button
            onClick={() => {
              setActiveTab('home');
              setSelectedPlaylistId(null);
            }}
            className="flex items-center gap-2 cursor-pointer shrink-0 min-h-[44px]"
          >
            <SadoLogoMark className="w-7 h-7" />
            <span className="text-lg font-extrabold font-display tracking-tight text-white">
              Sado
            </span>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <PWAInstallButton alwaysShow />
            <button
              onClick={() => setIsQueueOpen(true)}
              className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-neutral-300 hover:text-white hover:bg-white/8 transition-colors cursor-pointer relative"
              aria-label="Ijro navbati"
            >
              <ListMusic size={20} />
              {queue.length > 0 && (
                <span className="absolute top-1.5 right-1 text-[10px] font-mono tabular-nums font-bold text-[#1DB954]">
                  {queue.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-neutral-300 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
              aria-label="Sozlamalar"
            >
              <Settings size={20} />
            </button>
          </div>
        </header>

        {/* Scrollable View Viewport */}
        <main
          ref={mainScrollRef}
          className={`flex-1 overflow-y-auto sado-main-viewport ${
            currentTrack ? 'has-player' : ''
          }`}
        >
          <div className="max-w-[1440px] mx-auto">
            {activeTab === 'home' && (
              <HomeView
                onNavigate={setActiveTab}
                onOpenLibrarySubTab={handleOpenLibrarySubTab}
                onOpenPlaylist={handleOpenPlaylist}
              />
            )}

            {activeTab === 'search' && <SearchView />}

            {activeTab === 'youtube' && <YouTubeView />}

            {activeTab === 'library' && (
              <LibraryView
                activeSubTab={librarySubTab}
                onChangeSubTab={setLibrarySubTab}
                onOpenPlaylist={handleOpenPlaylist}
              />
            )}

            {activeTab === 'playlist' && selectedPlaylistId && (
              <PlaylistDetailView
                playlistId={selectedPlaylistId}
                onBack={() => handleOpenLibrarySubTab('playlists')}
                onNavigate={setActiveTab}
              />
            )}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#0D0D0D]/96 backdrop-blur-xl border-t border-white/8 grid grid-cols-4 items-center pb-safe"
        style={{ minHeight: 'var(--bottom-nav-h)' }}
        aria-label="Mobil navigatsiya"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            activeTab === item.id || (activeTab === 'playlist' && item.id === 'library');
          return (
            <button
              key={item.id}
              onClick={() => {
                setActiveTab(item.id);
                if (item.id !== 'library') setSelectedPlaylistId(null);
              }}
              className={`min-h-[54px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active ? 'text-[#1DB954]' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Icon size={20} />
              <span className="text-[11px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Single Persistent Unified Media Overlays & Global Player */}
      <PersistentYouTubeViewport />
      <GlobalPlayerBar />
      <NowPlayingOverlay />
      <QueueDrawer />
      <PlaylistModal />
      <SettingsModal />
      <OfflineIndicator />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <UnifiedPlayerProvider>
        <AppShell />
      </UnifiedPlayerProvider>
    </ErrorBoundary>
  );
}
