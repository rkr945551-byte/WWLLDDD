import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  MessageSquarePlus,
  Send,
  X,
  Bell,
  MessageCircle,
} from 'lucide-react';
import {
  acceptFollowRequest,
  declineFollowRequest,
  ensureChatThread,
  listPublicUsers,
  markNotificationsRead,
  sendChatMessage,
  subscribeChatMessages,
  subscribeChatThreads,
} from '../lib/socialApi';
import { formatRelativeTime } from '../lib/media';
import {
  VALIDATION_LIMITS,
  type AppNotification,
  type ChatMessage,
  type ChatThread,
  type FollowRequest,
  type UserProfile,
} from '../types/social';
import { Avatar } from './MediaRenderer';

interface ChatNotificationsViewProps {
  currentUser: UserProfile;
  notifications: AppNotification[];
  followRequests: FollowRequest[];
  initialChatThread: ChatThread | null;
  onClearInitialThread: () => void;
  onSelectUser: (uid: string) => void;
}

export function ChatNotificationsView({
  currentUser,
  notifications,
  followRequests,
  initialChatThread,
  onClearInitialThread,
  onSelectUser,
}: ChatNotificationsViewProps) {
  const [section, setSection] = useState<'messages' | 'notifications'>(
    initialChatThread ? 'messages' : 'messages'
  );
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThread, setActiveThread] = useState<ChatThread | null>(initialChatThread);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [msgText, setMsgText] = useState('');
  const [sending, setSending] = useState(false);
  const [showNewChat, setShowNewChat] = useState(false);
  const [directory, setDirectory] = useState<UserProfile[]>([]);
  const [peopleFilter, setPeopleFilter] = useState('');
  const [busyReqId, setBusyReqId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialChatThread) {
      setSection('messages');
      setActiveThread(initialChatThread);
      onClearInitialThread();
    }
  }, [initialChatThread, onClearInitialThread]);

  useEffect(() => {
    const unsub = subscribeChatThreads(currentUser.uid, (loaded) => {
      setThreads(loaded);
    });
    return unsub;
  }, [currentUser.uid]);

  useEffect(() => {
    if (!activeThread) {
      setMessages([]);
      return;
    }
    const unsub = subscribeChatMessages(activeThread.id, (loaded) => {
      setMessages(loaded);
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    });
    return unsub;
  }, [activeThread]);

  useEffect(() => {
    if (section === 'notifications') {
      const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
      if (unreadIds.length > 0) {
        void markNotificationsRead(currentUser.uid, unreadIds);
      }
    }
  }, [section, notifications, currentUser.uid]);

  const openNewChatPicker = async () => {
    setShowNewChat(true);
    try {
      const users = await listPublicUsers(40);
      setDirectory(users.filter((u) => u.uid !== currentUser.uid));
    } catch {
      // handled in socialApi
    }
  };

  const handleStartChat = async (other: UserProfile) => {
    const thread = await ensureChatThread(currentUser, other);
    setShowNewChat(false);
    setActiveThread(thread);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !msgText.trim()) return;
    setSending(true);
    try {
      const draft = msgText;
      setMsgText('');
      await sendChatMessage({
        thread: activeThread,
        sender: currentUser,
        text: draft,
      });
    } finally {
      setSending(false);
    }
  };

  const getPeer = (thread: ChatThread) => {
    const isA = thread.userAId === currentUser.uid;
    return {
      uid: isA ? thread.userBId : thread.userAId,
      username: isA ? thread.userBUsername : thread.userAUsername,
      displayName: isA ? thread.userBDisplayName : thread.userADisplayName,
      photoUrl: isA ? thread.userBPhotoUrl : thread.userAPhotoUrl,
    };
  };

  const unreadNotifCount = notifications.filter((n) => !n.read).length;

  // Active Chat Conversation View
  if (section === 'messages' && activeThread) {
    const peer = getPeer(activeThread);
    return (
      <div className="max-w-3xl mx-auto h-[calc(100vh-140px)] lg:h-[calc(100vh-32px)] flex flex-col border-x border-white/10 bg-black">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-neutral-950">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setActiveThread(null)}
              aria-label="Back to messages"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-white hover:opacity-75"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => onSelectUser(peer.uid)}
              className="flex items-center gap-3 min-w-0 text-left"
            >
              <Avatar src={peer.photoUrl} alt={peer.username} size="sm" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{peer.displayName}</p>
                <p className="text-xs text-neutral-400 truncate">@{peer.username}</p>
              </div>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <div className="py-12 text-center text-xs text-neutral-500">
              Send the first message to @{peer.username}.
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.senderId === currentUser.uid;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[80%] sm:max-w-md rounded-2xl px-4 py-2.5 text-sm leading-relaxed space-y-2 ${
                      isMine
                        ? 'bg-white text-black'
                        : 'bg-neutral-950 text-white border border-white/15'
                    }`}
                  >
                    {msg.sharedPostMediaUrl && (
                      <div className="rounded-xl overflow-hidden border border-black/15">
                        <img
                          src={msg.sharedPostMediaUrl}
                          alt={msg.sharedPostCaption || 'Shared post'}
                          referrerPolicy="no-referrer"
                          className="w-full max-h-48 object-cover"
                        />
                        {msg.sharedPostCaption && (
                          <p
                            className={`px-2.5 py-1.5 text-xs ${
                              isMine ? 'bg-neutral-100 text-neutral-800' : 'bg-black text-neutral-300'
                            }`}
                          >
                            {msg.sharedPostCaption}
                          </p>
                        )}
                      </div>
                    )}
                    <p className="break-words">{msg.text}</p>
                  </div>
                  <span className="text-[10px] text-neutral-600 mt-1 px-1">
                    {formatRelativeTime(msg.createdAt)}
                  </span>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        <form
          onSubmit={handleSendMessage}
          className="p-3 sm:p-4 border-t border-white/10 bg-neutral-950 flex items-center gap-2.5"
        >
          <input
            type="text"
            value={msgText}
            onChange={(e) => setMsgText(e.target.value.slice(0, VALIDATION_LIMITS.MESSAGE_MAX))}
            maxLength={VALIDATION_LIMITS.MESSAGE_MAX}
            placeholder={`Message @${peer.username}...`}
            className="flex-1 min-h-[46px] bg-black border border-white/15 rounded-xl px-4 text-sm text-white placeholder:text-neutral-600 focus:border-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !msgText.trim()}
            aria-label="Send message"
            className="min-h-[46px] min-w-[46px] rounded-xl bg-white text-black flex items-center justify-center hover:bg-neutral-200 transition-colors disabled:opacity-40"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-4 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="grid grid-cols-2 p-1 bg-neutral-950 border border-white/15 rounded-xl flex-1 max-w-xs">
          <button
            type="button"
            onClick={() => setSection('messages')}
            className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              section === 'messages' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Chat</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('notifications')}
            className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              section === 'notifications'
                ? 'bg-white text-black'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>
              Activity{unreadNotifCount + followRequests.length > 0 ? ` (${unreadNotifCount + followRequests.length})` : ''}
            </span>
          </button>
        </div>

        {section === 'messages' && (
          <button
            type="button"
            onClick={() => void openNewChatPicker()}
            className="min-h-[44px] px-4 rounded-xl bg-white text-black text-xs font-semibold flex items-center gap-1.5 hover:bg-neutral-200 transition-colors shrink-0"
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>New Chat</span>
          </button>
        )}
      </div>

      {section === 'messages' ? (
        threads.length === 0 ? (
          <div className="border border-white/15 bg-neutral-950 rounded-3xl p-8 text-center space-y-4">
            <h2 className="font-display text-lg font-bold text-white">No direct chats yet</h2>
            <p className="text-sm text-neutral-400">
              Start a 1-on-1 conversation with any WWLLDDD creator.
            </p>
            <button
              type="button"
              onClick={() => void openNewChatPicker()}
              className="min-h-[44px] px-5 rounded-xl bg-white text-black text-xs font-semibold hover:bg-neutral-200 transition-colors"
            >
              Message Someone
            </button>
          </div>
        ) : (
          <div className="border border-white/12 bg-neutral-950 rounded-2xl divide-y divide-white/10">
            {threads.map((thread) => {
              const peer = getPeer(thread);
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => setActiveThread(thread)}
                  className="w-full min-h-[70px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={peer.photoUrl} alt={peer.username} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {peer.displayName}{' '}
                        <span className="text-neutral-500 font-normal">@{peer.username}</span>
                      </p>
                      <p className="text-xs text-neutral-400 truncate mt-0.5">
                        {thread.lastMessage || 'Conversation opened'}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-neutral-500 shrink-0">
                    {formatRelativeTime(thread.updatedAt)}
                  </span>
                </button>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-6">
          {/* Private Profile Follow Requests */}
          {followRequests.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-neutral-400 px-1">Follow Requests</h3>
              <div className="border border-white/12 bg-neutral-950 rounded-2xl divide-y divide-white/10">
                {followRequests.map((req) => (
                  <div
                    key={req.requesterId}
                    className="px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectUser(req.requesterId)}
                      className="flex items-center gap-3 min-w-0 text-left"
                    >
                      <Avatar src={req.requesterPhotoUrl} alt={req.requesterUsername} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {req.requesterDisplayName}
                        </p>
                        <p className="text-xs text-neutral-500 truncate">@{req.requesterUsername}</p>
                      </div>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyReqId === req.requesterId}
                        onClick={async () => {
                          setBusyReqId(req.requesterId);
                          try {
                            await acceptFollowRequest(currentUser, req);
                          } finally {
                            setBusyReqId(null);
                          }
                        }}
                        className="min-h-[40px] px-3.5 rounded-xl bg-white text-black text-xs font-semibold flex items-center gap-1 hover:bg-neutral-200"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyReqId === req.requesterId}
                        onClick={async () => {
                          setBusyReqId(req.requesterId);
                          try {
                            await declineFollowRequest(currentUser.uid, req.requesterId);
                          } finally {
                            setBusyReqId(null);
                          }
                        }}
                        className="min-h-[40px] px-3 rounded-xl border border-white/20 text-xs text-neutral-300 hover:bg-white/5"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Notifications Feed */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-neutral-400 px-1">Recent Notifications</h3>
            {notifications.length === 0 ? (
              <div className="border border-white/15 bg-neutral-950 rounded-3xl p-8 text-center space-y-1">
                <p className="text-sm font-semibold text-white">No notifications yet</p>
                <p className="text-xs text-neutral-500">
                  Likes, comments, follows, shares, and messages appear here.
                </p>
              </div>
            ) : (
              <div className="border border-white/12 bg-neutral-950 rounded-2xl divide-y divide-white/10">
                {notifications.map((item) => {
                  const verb =
                    item.type === 'like'
                      ? 'liked your post'
                      : item.type === 'comment'
                        ? 'commented on your post'
                        : item.type === 'follow'
                          ? 'started following you'
                          : item.type === 'follow_request'
                            ? 'requested to follow you'
                            : item.type === 'follow_accept'
                              ? 'accepted your follow request'
                              : item.type === 'share'
                                ? 'shared your post'
                                : 'sent you a message';

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectUser(item.actorId)}
                      className="w-full min-h-[64px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar src={item.actorPhotoUrl} alt={item.actorUsername} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm text-neutral-200 leading-snug">
                            <span className="font-semibold text-white">@{item.actorUsername}</span>{' '}
                            {verb}
                          </p>
                          {item.previewText && (
                            <p className="text-xs text-neutral-500 truncate mt-0.5">
                              {item.previewText}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="text-xs text-neutral-500 shrink-0">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* New Chat Picker Modal */}
      {showNewChat && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center"
          onClick={() => setShowNewChat(false)}
        >
          <div
            className="w-full sm:max-w-md max-h-[80vh] bg-neutral-950 border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <h2 className="font-display text-base font-bold text-white">New Message</h2>
              <button
                type="button"
                onClick={() => setShowNewChat(false)}
                aria-label="Close"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 space-y-3 overflow-y-auto pb-safe">
              <input
                type="text"
                value={peopleFilter}
                onChange={(e) => setPeopleFilter(e.target.value)}
                placeholder="Search @username..."
                className="w-full min-h-[44px] bg-black border border-white/15 rounded-xl px-3.5 text-sm text-white placeholder:text-neutral-600 focus:border-white focus:outline-none"
              />
              <div className="divide-y divide-white/10">
                {directory
                  .filter(
                    (u) =>
                      !peopleFilter.trim() ||
                      u.username.includes(peopleFilter.trim().toLowerCase()) ||
                      u.displayName.toLowerCase().includes(peopleFilter.trim().toLowerCase())
                  )
                  .map((person) => (
                    <button
                      key={person.uid}
                      type="button"
                      onClick={() => void handleStartChat(person)}
                      className="w-full min-h-[60px] py-2.5 flex items-center gap-3 text-left hover:bg-white/[0.03]"
                    >
                      <Avatar src={person.photoUrl} alt={person.username} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {person.displayName}
                        </p>
                        <p className="text-xs text-neutral-500 truncate">@{person.username}</p>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
