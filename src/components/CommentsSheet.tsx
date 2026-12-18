import React, { useEffect, useState } from 'react';
import { X, Send, Trash2 } from 'lucide-react';
import { addPostComment, deletePostComment, listPostComments } from '../lib/socialApi';
import { formatRelativeTime } from '../lib/media';
import { VALIDATION_LIMITS, type Post, type PostComment, type UserProfile } from '../types/social';
import { Avatar } from './MediaRenderer';

interface CommentsSheetProps {
  post: Post | null;
  currentUser: UserProfile;
  onClose: () => void;
  onCommentCountChange: (postId: string, delta: number) => void;
  onSelectUser: (uid: string) => void;
}

export function CommentsSheet({
  post,
  currentUser,
  onClose,
  onCommentCountChange,
  onSelectUser,
}: CommentsSheetProps) {
  const [comments, setComments] = useState<PostComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!post) return;
    let active = true;
    setLoading(true);
    setError(null);
    listPostComments(post.authorId, post.id)
      .then((items) => {
        if (active) setComments(items);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load comments.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [post]);

  if (!post) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await addPostComment(post, currentUser, trimmed);
      setComments((prev) => [created, ...prev]);
      setText('');
      onCommentCountChange(post.id, 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (comment: PostComment) => {
    setError(null);
    try {
      await deletePostComment(post, comment.id);
      setComments((prev) => prev.filter((c) => c.id !== comment.id));
      onCommentCountChange(post.id, -1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete comment.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[82vh] bg-neutral-950 border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 bg-white/25 rounded-full mx-auto mt-3" />

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <h2 className="font-display text-base font-bold text-white">Comments</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {loading ? (
            <div className="py-10 text-center text-xs text-neutral-400">Loading comments...</div>
          ) : comments.length === 0 ? (
            <div className="py-10 text-center space-y-1">
              <p className="text-sm font-medium text-white">No comments yet</p>
              <p className="text-xs text-neutral-500">Start the conversation below.</p>
            </div>
          ) : (
            comments.map((comment) => {
              const canDelete =
                comment.authorId === currentUser.uid || post.authorId === currentUser.uid;
              return (
                <div key={comment.id} className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectUser(comment.authorId);
                    }}
                    className="shrink-0"
                  >
                    <Avatar src={comment.authorPhotoUrl} alt={comment.authorUsername} size="sm" />
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectUser(comment.authorId);
                        }}
                        className="font-semibold text-white hover:underline truncate"
                      >
                        @{comment.authorUsername}
                      </button>
                      <span aria-hidden="true" className="text-neutral-600">
                        ·
                      </span>
                      <span className="text-neutral-500">
                        {formatRelativeTime(comment.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-neutral-200 mt-1 break-words leading-relaxed">
                      {comment.text}
                    </p>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(comment)}
                      aria-label="Delete comment"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-500 hover:text-red-400 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {error && <div className="px-5 py-2 text-xs text-red-400">{error}</div>}

        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-white/10 bg-black flex items-center gap-2.5 pb-safe"
        >
          <Avatar src={currentUser.photoUrl} alt={currentUser.username} size="xs" />
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, VALIDATION_LIMITS.COMMENT_MAX))}
            maxLength={VALIDATION_LIMITS.COMMENT_MAX}
            placeholder="Write a comment..."
            className="flex-1 min-h-[44px] bg-neutral-950 border border-white/15 rounded-xl px-3.5 text-sm text-white placeholder:text-neutral-500 focus:border-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting || !text.trim()}
            aria-label="Post comment"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white text-black flex items-center justify-center hover:bg-neutral-200 transition-colors disabled:opacity-40"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
