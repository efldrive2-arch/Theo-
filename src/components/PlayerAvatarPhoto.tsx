import React, { useEffect, useState } from 'react';

const photoMemoryCache: Record<string, string | null> = {};

interface PlayerAvatarPhotoProps {
  name: string;
  clubName?: string;
  playerPhotoUrl?: string;
  number?: number;
  primaryColor?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const PlayerAvatarPhoto: React.FC<PlayerAvatarPhotoProps> = ({
  name,
  clubName = '',
  playerPhotoUrl,
  number,
  primaryColor = '#10b981',
  size = 'md',
}) => {
  const cacheKey = `${name.toLowerCase()}::${clubName.toLowerCase()}`;
  const [photoUrl, setPhotoUrl] = useState<string | null>(() => {
    if (playerPhotoUrl) return playerPhotoUrl;
    return cacheKey in photoMemoryCache ? photoMemoryCache[cacheKey] : null;
  });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);

    if (playerPhotoUrl) {
      setPhotoUrl(playerPhotoUrl);
      return;
    }

    if (cacheKey in photoMemoryCache) {
      setPhotoUrl(photoMemoryCache[cacheKey]);
      return;
    }

    const params = new URLSearchParams({ name });
    if (clubName) params.set('club', clubName);

    fetch(`/api/media/player-photo?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : { url: null }))
      .then((data: { url?: string | null }) => {
        if (cancelled) return;
        const resolved = data?.url || null;
        photoMemoryCache[cacheKey] = resolved;
        setPhotoUrl(resolved);
      })
      .catch(() => {
        if (!cancelled) photoMemoryCache[cacheKey] = null;
      });

    return () => {
      cancelled = true;
    };
  }, [cacheKey, name, clubName, playerPhotoUrl]);

  const dims =
    size === 'sm'
      ? 'w-9 h-9 text-xs'
      : size === 'lg'
      ? 'w-16 h-16 text-lg'
      : size === 'xl'
      ? 'w-20 h-20 text-xl'
      : 'w-12 h-12 text-sm';

  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-xl border border-white/15 bg-zinc-900 flex items-center justify-center font-bold text-white select-none ${dims}`}
      style={{
        background: `linear-gradient(135deg, ${primaryColor}55 0%, #090d16 100%)`,
      }}
      title={name}
    >
      {photoUrl && !failed ? (
        <img
          src={photoUrl}
          alt={name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top"
          onError={() => {
            if (playerPhotoUrl && photoUrl === playerPhotoUrl) {
              // Fall back cleanly to API lookup if custom playerPhotoUrl fails
              setPhotoUrl(null);
            } else {
              setFailed(true);
            }
          }}
          loading="lazy"
        />
      ) : (
        <span className="font-display tracking-wide">{initials}</span>
      )}
      {typeof number === 'number' && (
        <span className="absolute bottom-0 right-0 px-1 py-0.2 bg-black/80 text-[10px] font-bold text-amber-300 leading-tight rounded-tl">
          {number}
        </span>
      )}
    </div>
  );
};
