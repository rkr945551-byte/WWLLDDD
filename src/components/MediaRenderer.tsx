import React, { useRef, useState } from 'react';
import { ImageOff, Play, Pause, Volume2, VolumeX, User as UserIcon } from 'lucide-react';
import type { MediaType } from '../types/social';

interface AvatarProps {
  src?: string;
  alt: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-11 h-11',
  lg: 'w-16 h-16',
  xl: 'w-20 h-20',
};

export function Avatar({ src, alt, size = 'sm', className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`${SIZE_CLASSES[size]} rounded-full overflow-hidden bg-neutral-900 border border-white/15 shrink-0 flex items-center justify-center ${className}`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <UserIcon className="w-1/2 h-1/2 text-neutral-400" aria-hidden="true" />
      )}
    </div>
  );
}

interface MediaRendererProps {
  src: string;
  mediaType: MediaType;
  alt: string;
  aspectClass?: string;
  autoPlay?: boolean;
  loop?: boolean;
  compact?: boolean;
}

export function MediaRenderer({
  src,
  mediaType,
  alt,
  aspectClass = 'aspect-[4/5]',
  autoPlay = false,
  loop = true,
  compact = false,
}: MediaRendererProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play();
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setIsMuted(el.muted);
  };

  if (mediaType === 'video') {
    if (videoFailed || !src) {
      return (
        <div
          className={`${aspectClass} w-full bg-neutral-950 border border-white/10 flex flex-col items-center justify-center gap-2 text-neutral-400 p-4 text-center`}
        >
          <ImageOff className="w-6 h-6 text-neutral-500" />
          <span className="text-xs text-neutral-400">Video unavailable</span>
        </div>
      );
    }

    return (
      <div
        className={`relative ${aspectClass} w-full bg-black overflow-hidden select-none cursor-pointer`}
        onClick={compact ? undefined : togglePlay}
      >
        <video
          ref={videoRef}
          src={src}
          muted={isMuted}
          autoPlay={autoPlay}
          loop={loop}
          playsInline
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onError={() => setVideoFailed(true)}
          className="w-full h-full object-cover"
        />
        {!compact && (
          <>
            {!isPlaying && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/30 pointer-events-none">
                <div className="w-14 h-14 rounded-full bg-black/70 border border-white/25 flex items-center justify-center">
                  <Play className="w-6 h-6 text-white fill-white ml-0.5" />
                </div>
              </div>
            )}
            <div className="absolute bottom-3 right-3 flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlay();
                }}
                aria-label={isPlaying ? 'Pause video' : 'Play video'}
                className="min-h-[44px] min-w-[44px] rounded-full bg-black/70 border border-white/20 flex items-center justify-center text-white hover:bg-black transition-colors"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                className="min-h-[44px] min-w-[44px] rounded-full bg-black/70 border border-white/20 flex items-center justify-center text-white hover:bg-black transition-colors"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  if (imgFailed || !src) {
    return (
      <div
        className={`${aspectClass} w-full bg-neutral-950 border border-white/10 flex flex-col items-center justify-center gap-2 text-neutral-400 p-4 text-center`}
      >
        <ImageOff className="w-6 h-6 text-neutral-500" />
        <span className="text-xs text-neutral-400 max-w-[200px] truncate">{alt}</span>
      </div>
    );
  }

  return (
    <div className={`${aspectClass} w-full bg-neutral-950 overflow-hidden`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
