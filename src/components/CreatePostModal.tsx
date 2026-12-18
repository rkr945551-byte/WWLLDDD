import React, { useEffect, useState } from 'react';
import { X, Upload, Film, Image as ImageIcon, MapPin, Link as LinkIcon } from 'lucide-react';
import { CURATED_MONOCHROME_MEDIA, isValidMediaUrl, uploadMediaFile } from '../lib/media';
import { createPost } from '../lib/socialApi';
import {
  VALIDATION_LIMITS,
  type MediaType,
  type Post,
  type PostKind,
  type UserProfile,
} from '../types/social';
import { MediaRenderer } from './MediaRenderer';

interface CreatePostModalProps {
  open: boolean;
  currentUser: UserProfile;
  defaultKind?: PostKind;
  onClose: () => void;
  onCreated: (post: Post) => void;
}

export function CreatePostModal({
  open,
  currentUser,
  defaultKind = 'post',
  onClose,
  onCreated,
}: CreatePostModalProps) {
  const [kind, setKind] = useState<PostKind>(defaultKind);
  const [mediaType, setMediaType] = useState<MediaType>(defaultKind === 'reel' ? 'video' : 'image');
  const [mediaUrl, setMediaUrl] = useState<string>(CURATED_MONOCHROME_MEDIA[0].url);
  const [urlInput, setUrlInput] = useState('');
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setKind(defaultKind);
    setMediaType(defaultKind === 'reel' ? 'video' : 'image');
    setMediaUrl(defaultKind === 'reel' ? '' : CURATED_MONOCHROME_MEDIA[0].url);
    setUrlInput('');
    setError(null);
  }, [open, defaultKind]);

  if (!open) return null;

  const handleKindChange = (nextKind: PostKind) => {
    setKind(nextKind);
    setError(null);
    if (nextKind === 'reel') {
      setMediaType('video');
      if (mediaUrl.startsWith('/src/assets/images/')) {
        setMediaUrl('');
      }
    } else if (!mediaUrl) {
      setMediaType('image');
      setMediaUrl(CURATED_MONOCHROME_MEDIA[0].url);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const uploaded = await uploadMediaFile(file);
      setMediaUrl(uploaded.url);
      setMediaType(uploaded.mediaType);
      setUrlInput('');
      if (uploaded.mediaType === 'image' && kind === 'reel') {
        setKind('post');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (!isValidMediaUrl(trimmed)) {
      setError('Enter a valid http:// or https:// image or video URL.');
      return;
    }
    setError(null);
    const looksLikeVideo = /\.(mp4|webm|mov)(\?.*)?$/i.test(trimmed);
    setMediaType(kind === 'reel' || looksLikeVideo ? 'video' : 'image');
    setMediaUrl(trimmed);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!mediaUrl || !isValidMediaUrl(mediaUrl)) {
      setError(
        kind === 'reel'
          ? 'Upload a video file (MP4, WebM, MOV) or paste a direct video URL for your Reel.'
          : 'Select, upload, or paste a valid photo or video URL.'
      );
      return;
    }
    if (kind === 'reel' && mediaType !== 'video') {
      setError('Reels require a video file or video URL.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createPost(currentUser, {
        kind,
        mediaType,
        mediaUrl,
        caption,
        location,
      });
      onCreated(created);
      setCaption('');
      setLocation('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[90vh] bg-neutral-950 border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 bg-white/25 rounded-full mx-auto mt-3" />

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <h2 className="font-display text-base font-bold text-white">
            {kind === 'reel' ? 'New Reel' : 'New Post'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close composer"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5 pb-safe">
          {/* Format selector */}
          <div className="grid grid-cols-2 p-1 bg-black border border-white/15 rounded-xl">
            <button
              type="button"
              onClick={() => handleKindChange('post')}
              className={`min-h-[44px] rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                kind === 'post' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>Photo / Video Post</span>
            </button>
            <button
              type="button"
              onClick={() => handleKindChange('reel')}
              className={`min-h-[44px] rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                kind === 'reel' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Film className="w-4 h-4" />
              <span>Vertical Reel</span>
            </button>
          </div>

          {/* Upload or URL input */}
          <div className="space-y-3">
            <label className="w-full min-h-[52px] rounded-xl border border-dashed border-white/25 bg-black flex items-center justify-center gap-2.5 text-xs font-semibold text-white cursor-pointer hover:border-white/50 transition-colors">
              <Upload className="w-4 h-4" />
              <span>
                {uploading
                  ? 'Uploading media...'
                  : kind === 'reel'
                    ? 'Upload Video (MP4, WebM, MOV · max 25 MB)'
                    : 'Upload Photo or Video (max 25 MB)'}
              </span>
              <input
                type="file"
                accept={kind === 'reel' ? 'video/*' : 'image/*,video/*'}
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            <div className="flex items-center gap-2">
              <div className="flex-1 flex items-center bg-black border border-white/15 rounded-xl px-3">
                <LinkIcon className="w-4 h-4 text-neutral-500 mr-2 shrink-0" />
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder={kind === 'reel' ? 'Or paste direct MP4/WebM URL...' : 'Or paste direct image/video URL...'}
                  className="w-full min-h-[44px] bg-transparent text-xs text-white placeholder:text-neutral-600 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleApplyUrl}
                className="min-h-[44px] px-4 rounded-xl border border-white/20 text-xs font-semibold text-white hover:bg-white/5 transition-colors shrink-0"
              >
                Use URL
              </button>
            </div>

            {kind === 'post' && (
              <div className="space-y-1.5">
                <p className="text-[11px] text-neutral-500">Or select a curated monochrome frame:</p>
                <div className="grid grid-cols-4 gap-2">
                  {CURATED_MONOCHROME_MEDIA.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setMediaUrl(preset.url);
                        setMediaType('image');
                        setError(null);
                      }}
                      className={`relative aspect-square rounded-xl overflow-hidden border transition-all ${
                        mediaUrl === preset.url
                          ? 'border-white ring-1 ring-white'
                          : 'border-white/15 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Media preview */}
          {mediaUrl && (
            <div className="rounded-2xl overflow-hidden border border-white/15 bg-black">
              <MediaRenderer
                src={mediaUrl}
                mediaType={mediaType}
                alt="Post preview"
                aspectClass={kind === 'reel' ? 'aspect-[9/16] max-h-72 mx-auto' : 'aspect-[4/3] max-h-72'}
                autoPlay={mediaType === 'video'}
              />
            </div>
          )}

          {/* Caption & Location */}
          <div className="space-y-3">
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value.slice(0, VALIDATION_LIMITS.CAPTION_MAX))}
              maxLength={VALIDATION_LIMITS.CAPTION_MAX}
              placeholder="Write a caption..."
              className="w-full bg-black border border-white/15 rounded-xl p-3.5 text-sm text-white placeholder:text-neutral-600 focus:border-white focus:outline-none resize-none"
            />
            <div className="flex items-center bg-black border border-white/15 rounded-xl px-3.5">
              <MapPin className="w-4 h-4 text-neutral-500 mr-2 shrink-0" />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value.slice(0, VALIDATION_LIMITS.LOCATION_MAX))}
                maxLength={VALIDATION_LIMITS.LOCATION_MAX}
                placeholder="Location (optional)"
                className="w-full min-h-[44px] bg-transparent text-sm text-white placeholder:text-neutral-600 focus:outline-none"
              />
            </div>
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={submitting || uploading || !mediaUrl}
            className="w-full min-h-[48px] rounded-xl bg-white text-black text-sm font-semibold hover:bg-neutral-200 transition-colors disabled:opacity-40"
          >
            {submitting ? 'Publishing...' : kind === 'reel' ? 'Publish Reel' : 'Publish Post'}
          </button>
        </form>
      </div>
    </div>
  );
}
