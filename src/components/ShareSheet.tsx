import React, { useEffect, useState } from 'react';
import { X, Link as LinkIcon, Share2, Send, Check } from 'lucide-react';
import {
  ensureChatThread,
  listPublicUsers,
  recordPostShare,
  sendChatMessage,
} from '../lib/socialApi';
import type { Post, UserProfile } from '../types/social';
import { Avatar } from './MediaRenderer';

interface ShareSheetProps {
  post: Post | null;
  currentUser: UserProfile;
  onClose: () => void;
  onShared: (postId: string) => void;
}

export function ShareSheet({ post, currentUser, onClose, onShared }: ShareSheetProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [queryText, setQueryText] = useState('');
  const [copied, setCopied] = useState(false);
  const [sentToUid, setSentToUid] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!post) return;
    setCopied(false);
    setSentToUid(null);
    setError(null);
    listPublicUsers(30)
      .then((list) => setUsers(list.filter((u) => u.uid !== currentUser.uid)))
      .catch(() => {
        // ignore secondary fetch failure
      });
  }, [post, currentUser.uid]);

  if (!post) return null;

  const baseShareOrigin =
    (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)?.trim().replace(/\/+$/, '') ||
    window.location.origin;
  const shareUrl = `${baseShareOrigin}/?post=${encodeURIComponent(post.id)}&author=${encodeURIComponent(post.authorId)}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      await recordPostShare(post, currentUser);
      onShared(post.id);
    } catch {
      setError('Could not copy link to clipboard.');
    }
  };

  const handleNativeShare = async () => {
    if (!navigator.share) {
      await handleCopyLink();
      return;
    }
    try {
      await navigator.share({
        title: `WWLLDDD · @${post.authorUsername}`,
        text: post.caption || `Check out @${post.authorUsername} on WWLLDDD`,
        url: shareUrl,
      });
      await recordPostShare(post, currentUser);
      onShared(post.id);
    } catch {
      // User dismissed native share sheet
    }
  };

  const handleSendInChat = async (recipient: UserProfile) => {
    setBusyUid(recipient.uid);
    setError(null);
    try {
      const thread = await ensureChatThread(currentUser, recipient);
      await sendChatMessage({
        thread,
        sender: currentUser,
        text: `Shared a ${post.kind === 'reel' ? 'Reel' : 'post'} by @${post.authorUsername}`,
        sharedPost: post,
      });
      await recordPostShare(post, currentUser);
      onShared(post.id);
      setSentToUid(recipient.uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send post to chat.');
    } finally {
      setBusyUid(null);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = queryText.trim().toLowerCase();
    if (!q) return true;
    return u.username.includes(q) || u.displayName.toLowerCase().includes(q);
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[80vh] bg-neutral-950 border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 bg-white/25 rounded-full mx-auto mt-3" />

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <h2 className="font-display text-base font-bold text-white">Share</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share sheet"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto pb-safe">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleCopyLink}
              className="min-h-[48px] rounded-xl border border-white/20 bg-black text-white text-xs font-semibold flex items-center justify-center gap-2 hover:bg-white/5 transition-colors"
            >
              {copied ? <Check className="w-4 h-4" /> : <LinkIcon className="w-4 h-4" />}
              <span>{copied ? 'Link Copied' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={handleNativeShare}
              className="min-h-[48px] rounded-xl bg-white text-black text-xs font-semibold flex items-center justify-center gap-2 hover:bg-neutral-200 transition-colors"
            >
              <Share2 className="w-4 h-4" />
              <span>Share Externally</span>
            </button>
          </div>

          <div className="space-y-2 pt-2 border-t border-white/10">
            <p className="text-xs font-medium text-neutral-400">Send directly in WWLLDDD Chat</p>
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Filter people..."
              className="w-full min-h-[44px] bg-black border border-white/15 rounded-xl px-3.5 text-sm text-white placeholder:text-neutral-600 focus:border-white focus:outline-none"
            />
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <div className="space-y-2 max-h-56 overflow-y-auto">
            {filteredUsers.length === 0 ? (
              <p className="text-xs text-neutral-500 py-4 text-center">No matching users found.</p>
            ) : (
              filteredUsers.map((person) => {
                const isSent = sentToUid === person.uid;
                const isBusy = busyUid === person.uid;
                return (
                  <div
                    key={person.uid}
                    className="flex items-center justify-between gap-3 py-2 border-b border-white/5 last:border-b-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={person.photoUrl} alt={person.username} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {person.displayName}
                        </p>
                        <p className="text-xs text-neutral-500 truncate">@{person.username}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy || isSent}
                      onClick={() => void handleSendInChat(person)}
                      className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 ${
                        isSent
                          ? 'bg-neutral-900 text-neutral-400 border border-white/10'
                          : 'bg-white text-black hover:bg-neutral-200'
                      }`}
                    >
                      {isSent ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Sent</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>{isBusy ? 'Sending...' : 'Send'}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
