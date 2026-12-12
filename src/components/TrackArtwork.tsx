import React, { useEffect, useState } from 'react';
import { Music2 } from 'lucide-react';

interface TrackArtworkProps {
  src?: string;
  alt: string;
  className?: string;
  iconSize?: number;
}

export const TrackArtwork: React.FC<TrackArtworkProps> = React.memo(
  ({ src, alt, className = 'w-12 h-12 rounded-xl', iconSize = 18 }) => {
    const [failed, setFailed] = useState(false);

    useEffect(() => {
      setFailed(false);
    }, [src]);

    if (!src || failed) {
      return (
        <div
          className={`flex items-center justify-center bg-gradient-to-br from-[#232329] to-[#131317] border border-white/[0.08] text-neutral-400 shrink-0 ${className}`}
          aria-label={alt}
        >
          <Music2 size={iconSize} />
        </div>
      );
    }

    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={`object-cover bg-[#18181C] shrink-0 ${className}`}
      />
    );
  }
);

TrackArtwork.displayName = 'TrackArtwork';
