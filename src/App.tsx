import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Home,
  Search,
  Film,
  MessageCircle,
  User as UserIcon,
  PlusSquare,
  Settings,
} from 'lucide-react';
import { auth } from './lib/firebase';
import {
  getUserProfile,
  subscribeFollowRequests,
  subscribeNotifications,
} from './lib/socialApi';
import type {
  AppNotification,
  AppTab,
  ChatThread,
  FollowRequest,
  Post,
  PostKind,
  UserProfile,
} from './types/social';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { FeedView } from './components/FeedView';
import { ExploreView } from './components/ExploreView';
import { ReelsView } from './components/ReelsView';
import { ChatNotificationsView } from './components/ChatNotificationsView';
import { ProfileView } from './components/ProfileView';
import { CreatePostModal } from './components/CreatePostModal';
import { CommentsSheet } from './components/CommentsSheet';
import { ShareSheet } from './components/ShareSheet';
import { SettingsModal } from './components/SettingsModal';
import { Avatar } from './components/MediaRenderer';

function AppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [viewedUserId, setViewedUserId] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [followRequests, setFollowRequests] = useState<FollowRequest[]>([]);
  const [pendingChatThread, setPendingChatThread] = useState<ChatThread | null>(null);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createDefaultKind, setCreateDefaultKind] = useState<PostKind>('post');
  const [commentsPost, setCommentsPost] = useState<Post | null>(null);
  const [sharePost, setSharePost] = useState<Post | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setCurrentUser(null);
        setNotifications([]);
        setFollowRequests([]);
        setViewedUserId(null);
        setAuthReady(true);
        return;
      }

      if (!user.emailVerified) {
        setCurrentUser(null);
        setAuthReady(true);
        return;
      }

      setProfileLoading(true);
      try {
        const profile = await getUserProfile(user.uid);
        setCurrentUser(profile);
      } finally {
        setProfileLoading(false);
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser?.emailVerified || !currentUser?.uid) return;
    const unsubNotifs = subscribeNotifications(currentUser.uid, setNotifications);
    const unsubReqs = subscribeFollowRequests(currentUser.uid, setFollowRequests);
    return () => {
      unsubNotifs();
      unsubReqs();
    };
  }, [authReady, firebaseUser?.emailVerified, currentUser?.uid]);

  const handleSelectUser = useCallback((uid: string) => {
    setViewedUserId(uid);
    setActiveTab('profile');
  }, []);

  const handleOpenCreate = useCallback((kind: PostKind = 'post') => {
    setCreateDefaultKind(kind);
    setCreateModalOpen(true);
  }, []);

  const handleClearInitialThread = useCallback(() => {
    setPendingChatThread(null);
  }, []);

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center gap-3">
        <div className="font-display text-2xl font-extrabold tracking-tight">WWLLDDD</div>
        <div className="w-6 h-6 border-2 border-white/25 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  if (!firebaseUser || !firebaseUser.emailVerified || !currentUser) {
    return (
      <AuthScreen
        firebaseUser={firebaseUser}
        needsOnboarding={Boolean(firebaseUser && firebaseUser.emailVerified && !currentUser)}
        onProfileCreated={(profile) => {
          setCurrentUser(profile);
          setActiveTab('home');
        }}
      />
    );
  }

  const unreadCount =
    notifications.filter((n) => !n.read).length + followRequests.length;

  const navItems: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Explore', icon: Search },
    { id: 'reels', label: 'Reels', icon: Film },
    { id: 'inbox', label: 'Inbox', icon: MessageCircle },
    { id: 'profile', label: 'Profile', icon: UserIcon },
  ];

  return (
    <div className="min-h-screen bg-black text-white flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-white/10 bg-black p-5 justify-between">
        <div className="space-y-8">
          <button
            type="button"
            onClick={() => {
              setViewedUserId(null);
              setActiveTab('home');
            }}
            className="font-display text-2xl font-extrabold tracking-tight text-white text-left px-2"
          >
            WWLLDDD
          </button>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                activeTab === item.id && (item.id !== 'profile' || !viewedUserId || viewedUserId === currentUser.uid);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'profile') setViewedUserId(currentUser.uid);
                    else setViewedUserId(null);
                    setActiveTab(item.id);
                  }}
                  className={`w-full min-h-[48px] px-3.5 rounded-xl flex items-center justify-between text-sm transition-colors ${
                    isActive
                      ? 'bg-white text-black font-semibold'
                      : 'text-neutral-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'inbox' && unreadCount > 0 && (
                    <span
                      className={`font-mono-num text-xs font-bold ${
                        isActive ? 'text-black' : 'text-white'
                      }`}
                    >
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => handleOpenCreate('post')}
              className="w-full min-h-[48px] px-3.5 rounded-xl flex items-center gap-3 text-sm text-neutral-300 hover:bg-white/5 hover:text-white transition-colors"
            >
              <PlusSquare className="w-5 h-5" />
              <span>Create</span>
            </button>
          </nav>
        </div>

        <div className="space-y-2 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => {
              setViewedUserId(currentUser.uid);
              setActiveTab('profile');
            }}
            className="w-full min-h-[52px] px-2 rounded-xl flex items-center gap-3 hover:bg-white/5 transition-colors text-left"
          >
            <Avatar src={currentUser.photoUrl} alt={currentUser.username} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">{currentUser.displayName}</p>
              <p className="text-xs text-neutral-500 truncate">@{currentUser.username}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-xs font-medium text-neutral-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <Settings className="w-4 h-4" />
            <span>Settings & Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header (52px) */}
      <header className="lg:hidden sticky top-0 z-30 h-[52px] px-4 bg-black/90 backdrop-blur-md border-b border-white/10 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setViewedUserId(null);
            setActiveTab('home');
          }}
          className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          WWLLDDD
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleOpenCreate(activeTab === 'reels' ? 'reel' : 'post')}
            aria-label="Create post or reel"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-white"
          >
            <PlusSquare className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open settings"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-white"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-20 lg:pb-8">
        {activeTab === 'home' && (
          <FeedView
            currentUser={currentUser}
            refreshTrigger={refreshTrigger}
            onOpenCreate={() => handleOpenCreate('post')}
            onOpenComments={setCommentsPost}
            onOpenShare={setSharePost}
            onSelectUser={handleSelectUser}
            onOpenReels={() => setActiveTab('reels')}
          />
        )}

        {activeTab === 'explore' && (
          <ExploreView
            currentUser={currentUser}
            refreshTrigger={refreshTrigger}
            onSelectUser={handleSelectUser}
            onOpenComments={setCommentsPost}
            onOpenShare={setSharePost}
          />
        )}

        {activeTab === 'reels' && (
          <ReelsView
            currentUser={currentUser}
            refreshTrigger={refreshTrigger}
            onOpenCreateReel={() => handleOpenCreate('reel')}
            onOpenComments={setCommentsPost}
            onOpenShare={setSharePost}
            onSelectUser={handleSelectUser}
          />
        )}

        {activeTab === 'inbox' && (
          <ChatNotificationsView
            currentUser={currentUser}
            notifications={notifications}
            followRequests={followRequests}
            initialChatThread={pendingChatThread}
            onClearInitialThread={handleClearInitialThread}
            onSelectUser={handleSelectUser}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            currentUser={currentUser}
            targetUserId={viewedUserId ?? currentUser.uid}
            refreshTrigger={refreshTrigger}
            onBack={
              viewedUserId && viewedUserId !== currentUser.uid
                ? () => {
                    setViewedUserId(null);
                    setActiveTab('explore');
                  }
                : undefined
            }
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenCreate={() => handleOpenCreate('post')}
            onOpenComments={setCommentsPost}
            onOpenShare={setSharePost}
            onOpenChatThread={(thread) => {
              setPendingChatThread(thread);
              setActiveTab('inbox');
            }}
            onSelectUser={handleSelectUser}
            onUserUpdated={setCurrentUser}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation (64px) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-black/95 backdrop-blur-md border-t border-white/10 pb-safe">
        <div className="grid grid-cols-5 h-16 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'profile') setViewedUserId(currentUser.uid);
                  else setViewedUserId(null);
                  setActiveTab(item.id);
                }}
                className="relative min-h-[48px] flex flex-col items-center justify-center gap-1"
              >
                <div className="relative">
                  <Icon
                    className={`w-[22px] h-[22px] transition-colors ${
                      isActive ? 'text-white stroke-[2.4]' : 'text-neutral-500'
                    }`}
                  />
                  {item.id === 'inbox' && unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 font-mono-num text-[10px] font-bold text-black bg-white rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] font-medium tracking-tight ${
                    isActive ? 'text-white' : 'text-neutral-500'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Sheets */}
      <CreatePostModal
        open={createModalOpen}
        currentUser={currentUser}
        defaultKind={createDefaultKind}
        onClose={() => setCreateModalOpen(false)}
        onCreated={(post) => {
          setCurrentUser((prev) =>
            prev ? { ...prev, postsCount: prev.postsCount + 1 } : prev
          );
          setRefreshTrigger((n) => n + 1);
          if (post.kind === 'reel') {
            setActiveTab('reels');
          } else {
            setActiveTab('home');
          }
        }}
      />

      <CommentsSheet
        post={commentsPost}
        currentUser={currentUser}
        onClose={() => setCommentsPost(null)}
        onCommentCountChange={() => setRefreshTrigger((n) => n + 1)}
        onSelectUser={handleSelectUser}
      />

      <ShareSheet
        post={sharePost}
        currentUser={currentUser}
        onClose={() => setSharePost(null)}
        onShared={() => setRefreshTrigger((n) => n + 1)}
      />

      <SettingsModal
        open={settingsOpen}
        currentUser={currentUser}
        userEmail={firebaseUser.email ?? ''}
        onClose={() => setSettingsOpen(false)}
        onUpdated={(updated) => {
          setCurrentUser(updated);
          setRefreshTrigger((n) => n + 1);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
