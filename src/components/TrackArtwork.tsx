import React, { useState } from 'react';
import { Disc3, Music2, Tv } from 'lucide-react';
import { MediaSource } from '../types/media';

interface TrackArtworkProps {
  src?: string;
  alt: string;
  source?: MediaSource;
  className?: string;
  iconSize?: number;
}

export const TrackArtwork: React.FC<TrackArtworkProps> = ({
  src,
  alt,
  source = 'online',
  className = 'w-12 h-12 rounded-lg',
  iconSize = 20,
}) => {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    const gradientClass =
      source === 'youtube'
        ? 'from-zinc-800 via-neutral-900 to-zinc-950'
        : source === 'local'
        ? 'from-emerald-950/90 via-neutral-900 to-zinc-950'
        : 'from-neutral-800 via-neutral-900 to-black';

    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br ${gradientClass} text-neutral-400 shrink-0 ${className}`}
        aria-label={alt}
      >
        {source === 'youtube' ? (
          <Tv size={iconSize} className="text-neutral-300" />
        ) : source === 'local' ? (
          <Disc3 size={iconSize} className="text-[#1DB954]" />
        ) : (
          <Music2 size={iconSize} className="text-neutral-300" />
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setHasError(true)}
      className={`object-cover bg-neutral-900 shrink-0 ${className}`}
    />
  );
};
