import React, { useEffect, useState } from 'react';
import { Club, CrestEmblemIcon } from '../types/football';
import {
  buildOfficialClubCrestImageUrl,
  getShieldPathString,
  isCustomVectorCrestActive,
  isLightColorHex,
  resolveClubCrestConfig,
} from '../data/customCrestKitUtils';

const crestMemoryCache: Record<string, string | null> = {};

interface ClubCrestProps {
  club: Club;
  size?: number;
  className?: string;
}

const CrestEmblemVector: React.FC<{
  icon: CrestEmblemIcon;
  fillColor: string;
  accentColor: string;
  cy: number;
}> = ({ icon, fillColor, accentColor, cy }) => {
  switch (icon) {
    case 'star':
      return (
        <polygon
          points={`50,${cy - 13} 53.8,${cy - 4} 63.5,${cy - 3.5} 56,${cy + 2.5} 58.6,${cy + 12} 50,${cy + 6.5} 41.4,${cy + 12} 44,${cy + 2.5} 36.5,${cy - 3.5} 46.2,${cy - 4}`}
          fill={fillColor}
          stroke={accentColor}
          strokeWidth="1.3"
        />
      );
    case 'crown':
      return (
        <g>
          <path
            d={`M34,${cy + 8} L36,${cy - 5} L43,${cy + 2} L50,${cy - 10} L57,${cy + 2} L64,${cy - 5} L66,${cy + 8} Z`}
            fill={fillColor}
            stroke={accentColor}
            strokeWidth="1.3"
          />
          <rect x="35" y={cy + 9} width="30" height="3.2" rx="1" fill={accentColor} />
        </g>
      );
    case 'ball':
      return (
        <g>
          <circle cx="50" cy={cy} r="12" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.6" />
          <polygon
            points={`50,${cy - 5} 54.8,${cy - 1.5} 53,${cy + 4.2} 47,${cy + 4.2} 45.2,${cy - 1.5}`}
            fill="#0f172a"
          />
          <line x1="50" y1={cy - 5} x2="50" y2={cy - 12} stroke="#0f172a" strokeWidth="1.3" />
          <line x1="54.8" y1={cy - 1.5} x2="61" y2={cy - 4} stroke="#0f172a" strokeWidth="1.3" />
          <line x1="45.2" y1={cy - 1.5} x2="39" y2={cy - 4} stroke="#0f172a" strokeWidth="1.3" />
          <line x1="53" y1={cy + 4.2} x2="57.5" y2={cy + 10} stroke="#0f172a" strokeWidth="1.3" />
          <line x1="47" y1={cy + 4.2} x2="42.5" y2={cy + 10} stroke="#0f172a" strokeWidth="1.3" />
        </g>
      );
    case 'flame':
      return (
        <path
          d={`M50,${cy - 14} C57,${cy - 7} 61,${cy + 1} 58,${cy + 8} C56,${cy + 13} 52,${cy + 14} 50,${cy + 14} C45,${cy + 14} 40,${cy + 10} 41,${cy + 3} C41,${cy - 2} 45,${cy - 7} 46,${cy - 11} C47,${cy - 8} 49,${cy - 10} 50,${cy - 14} Z`}
          fill={fillColor}
          stroke={accentColor}
          strokeWidth="1.3"
        />
      );
    case 'lightning':
      return (
        <polygon
          points={`52,${cy - 13} 39,${cy + 1} 49,${cy + 1} 46,${cy + 14} 61,${cy - 2} 51,${cy - 2}`}
          fill={fillColor}
          stroke={accentColor}
          strokeWidth="1.2"
        />
      );
    case 'wings':
      return (
        <g>
          <path
            d={`M50,${cy + 4} C43,${cy - 10} 31,${cy - 11} 26,${cy - 6} C31,${cy - 3} 36,${cy + 1} 42,${cy + 5} Z M50,${cy + 4} C57,${cy - 10} 69,${cy - 11} 74,${cy - 6} C69,${cy - 3} 64,${cy + 1} 58,${cy + 5} Z`}
            fill={fillColor}
            stroke={accentColor}
            strokeWidth="1.2"
          />
          <circle cx="50" cy={cy + 2} r="4.5" fill={accentColor} />
        </g>
      );
    case 'anchor':
      return (
        <g>
          <line x1="50" y1={cy - 11} x2="50" y2={cy + 10} stroke={fillColor} strokeWidth="2.6" />
          <line x1="41" y1={cy - 4} x2="59" y2={cy - 4} stroke={fillColor} strokeWidth="2.4" />
          <path d={`M37,${cy + 4} Q50,${cy + 16} 63,${cy + 4}`} fill="none" stroke={fillColor} strokeWidth="2.6" />
          <circle cx="50" cy={cy - 11} r="2.8" fill="none" stroke={accentColor} strokeWidth="1.8" />
        </g>
      );
    default:
      return null;
  }
};

export const ClubCrest: React.FC<ClubCrestProps> = ({ club, size = 40, className = '' }) => {
  const useVectorCustomCrest = isCustomVectorCrestActive(club);
  const officialSourceId = club.customCrest?.officialSourceClubId || club.id;
  const officialSourceName = club.customCrest?.officialSourceClubName || club.name;
  const directCrestUrl = useVectorCustomCrest
    ? ''
    : club.customCrest?.officialCrestUrl ||
      (club.customCrest?.officialSourceClubId
        ? buildOfficialClubCrestImageUrl(club.customCrest.officialSourceClubId, officialSourceName)
        : club.crestUrl && !club.crestUrl.startsWith('data:image/svg+xml')
        ? club.crestUrl
        : '');
  const cacheKey = `v5:${officialSourceId}::${officialSourceName.toLowerCase()}`;
  const [crestUrl, setCrestUrl] = useState<string | null>(() => {
    if (useVectorCustomCrest) return null;
    if (directCrestUrl) return directCrestUrl;
    return cacheKey in crestMemoryCache ? crestMemoryCache[cacheKey] : null;
  });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    if (useVectorCustomCrest) {
      setCrestUrl(null);
      return;
    }
    if (directCrestUrl) {
      setCrestUrl(directCrestUrl);
      return;
    }
    if (
      (club.isCustomClub || club.id.startsWith('custom_club_')) &&
      !club.customCrest?.officialSourceClubId &&
      !club.customCrest?.officialCrestUrl
    ) {
      setCrestUrl(null);
      return;
    }
    if (cacheKey in crestMemoryCache) {
      setCrestUrl(crestMemoryCache[cacheKey]);
      return;
    }

    const params = new URLSearchParams({ id: officialSourceId, name: officialSourceName });
    fetch(`/api/media/club-crest?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : { url: null }))
      .then((data: { url?: string | null }) => {
        if (cancelled) return;
        const resolved = data?.url || null;
        if (resolved) crestMemoryCache[cacheKey] = resolved;
        setCrestUrl(resolved);
      })
      .catch(() => {
        // leave fallback SVG active
      });

    return () => {
      cancelled = true;
    };
  }, [
    cacheKey,
    officialSourceId,
    officialSourceName,
    club.id,
    club.isCustomClub,
    club.customCrest?.officialSourceClubId,
    club.customCrest?.officialCrestUrl,
    directCrestUrl,
    useVectorCustomCrest,
  ]);

  if (!useVectorCustomCrest && crestUrl && !failed) {
    return (
      <div
        className={`shrink-0 flex items-center justify-center select-none ${className}`}
        style={{ width: size, height: size }}
        title={club.name}
      >
        <img
          src={crestUrl}
          alt={club.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]"
          onError={() => setFailed(true)}
          loading="lazy"
        />
      </div>
    );
  }

  // Fallback SVG autêntico específico para FC Barcelona (caso sem rede externa e sem customCrest desenhado)
  if (!useVectorCustomCrest && officialSourceId === 'barcelona') {
    const fcbClip = `crest-fcb-${size}`;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        className={`shrink-0 ${className}`}
        aria-label={club.name}
      >
        <defs>
          <clipPath id={fcbClip}>
            <path d="M16,14 C30,8 42,10 50,15 C58,10 70,8 84,14 L88,42 C88,68 68,85 50,94 C32,85 12,68 12,42 Z" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${fcbClip})`}>
          <rect x="0" y="0" width="50" height="44" fill="#ffffff" />
          <rect x="20" y="0" width="10" height="44" fill="#dc2626" />
          <rect x="0" y="17" width="50" height="10" fill="#dc2626" />
          <rect x="50" y="0" width="10" height="44" fill="#facc15" />
          <rect x="60" y="0" width="10" height="44" fill="#dc2626" />
          <rect x="70" y="0" width="10" height="44" fill="#facc15" />
          <rect x="80" y="0" width="10" height="44" fill="#dc2626" />
          <rect x="0" y="42" width="100" height="12" fill="#facc15" />
          <rect x="0" y="54" width="100" height="46" fill="#004d98" />
          <rect x="20" y="54" width="14" height="46" fill="#a50044" />
          <rect x="44" y="54" width="12" height="46" fill="#a50044" />
          <rect x="66" y="54" width="14" height="46" fill="#a50044" />
          <circle cx="50" cy="73" r="10" fill="#facc15" stroke="#78350f" strokeWidth="1.8" />
        </g>
        <path
          d="M16,14 C30,8 42,10 50,15 C58,10 70,8 84,14 L88,42 C88,68 68,85 50,94 C32,85 12,68 12,42 Z"
          fill="none"
          stroke="#facc15"
          strokeWidth="4.5"
        />
        <text
          x="50"
          y="48.5"
          textAnchor="middle"
          dominantBaseline="central"
          fill="#0f172a"
          fontSize="11"
          fontWeight="900"
          fontFamily="Barlow Condensed, sans-serif"
        >
          FCB
        </text>
      </svg>
    );
  }

  const cfg = resolveClubCrestConfig(club);
  const clipId = `crest-clip-${club.id}-${size}-${cfg.shape}`;
  const pathD = getShieldPathString(cfg.shape);
  const hasStars = cfg.starsCount > 0;
  const viewTop = hasStars ? -8 : 0;
  const bandY = cfg.icon !== 'none' ? 44 : 36;
  const emblemCy = cfg.ribbonStyle === 'band' ? 25 : cfg.ribbonStyle === 'bottom' ? 37 : 44;
  const iconFill =
    cfg.icon === 'star' || cfg.icon === 'crown'
      ? cfg.accentColor
      : isLightColorHex(cfg.primaryColor) && cfg.pattern === 'solid'
      ? '#0f172a'
      : '#ffffff';

  const starPoints = (cx: number, cy: number) => {
    const pts: string[] = [];
    for (let k = 0; k < 10; k++) {
      const ang = -Math.PI / 2 + (k * Math.PI) / 5;
      const r = k % 2 === 0 ? 4.2 : 1.8;
      pts.push(`${(cx + r * Math.cos(ang)).toFixed(1)},${(cy + r * Math.sin(ang)).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 ${viewTop} 100 ${100 - viewTop}`}
      className={`shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)] ${className}`}
      aria-label={club.name}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={pathD} />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="100" height="100" fill={cfg.primaryColor} />
        {cfg.pattern === 'stripes' && (
          <>
            <rect x="18" y="0" width="14" height="100" fill={cfg.secondaryColor} />
            <rect x="44" y="0" width="14" height="100" fill={cfg.secondaryColor} />
            <rect x="70" y="0" width="14" height="100" fill={cfg.secondaryColor} />
          </>
        )}
        {(cfg.pattern === 'hoops' || cfg.pattern === 'band') && (
          <>
            <rect x="0" y="20" width="100" height="15" fill={cfg.secondaryColor} />
            <rect x="0" y="48" width="100" height="15" fill={cfg.secondaryColor} />
            <rect x="0" y="76" width="100" height="15" fill={cfg.secondaryColor} />
          </>
        )}
        {cfg.pattern === 'sash' && (
          <polygon points="0,12 22,0 100,78 78,100" fill={cfg.secondaryColor} />
        )}
        {cfg.pattern === 'half' && (
          <rect x="50" y="0" width="50" height="100" fill={cfg.secondaryColor} />
        )}

        {cfg.icon !== 'none' && (
          <CrestEmblemVector
            icon={cfg.icon}
            fillColor={iconFill}
            accentColor={cfg.accentColor}
            cy={emblemCy}
          />
        )}

        {cfg.ribbonStyle === 'band' && (
          <>
            <rect x="0" y={bandY} width="100" height="25" fill="rgba(7, 11, 14, 0.86)" />
            <rect x="0" y={bandY} width="100" height="2.2" fill={cfg.accentColor} />
            <rect x="0" y={bandY + 22.8} width="100" height="2.2" fill={cfg.accentColor} />
            <text
              x="50"
              y={bandY + 12.8}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#ffffff"
              fontSize={club.shortName.length > 3 ? 17 : 20}
              fontWeight="800"
              fontFamily="Barlow Condensed, sans-serif"
              letterSpacing="1"
            >
              {club.shortName}
            </text>
          </>
        )}

        {cfg.ribbonStyle === 'bottom' && (
          <>
            <rect x="0" y="60" width="100" height="22" fill="rgba(7, 11, 14, 0.9)" />
            <rect x="0" y="60" width="100" height="2" fill={cfg.accentColor} />
            <rect x="0" y="80" width="100" height="2" fill={cfg.accentColor} />
            <text
              x="50"
              y="71.5"
              textAnchor="middle"
              dominantBaseline="central"
              fill="#ffffff"
              fontSize={club.shortName.length > 3 ? 15 : 18}
              fontWeight="800"
              fontFamily="Barlow Condensed, sans-serif"
              letterSpacing="1"
            >
              {club.shortName}
            </text>
          </>
        )}

        {cfg.foundedYear && cfg.ribbonStyle !== 'bottom' && (
          <text
            x="50"
            y="81"
            textAnchor="middle"
            dominantBaseline="central"
            fill={cfg.accentColor}
            fontSize="9"
            fontWeight="800"
            fontFamily="monospace"
          >
            {cfg.foundedYear.slice(0, 4)}
          </text>
        )}
      </g>

      <path
        d={pathD}
        fill="none"
        stroke={cfg.accentColor}
        strokeWidth={cfg.borderWidth || 4.5}
        strokeLinejoin="round"
      />

      {hasStars &&
        Array.from({ length: Math.min(5, cfg.starsCount) }).map((_, idx, arr) => {
          const cx = 50 - ((arr.length - 1) * 10.5) / 2 + idx * 10.5;
          const cy = -1 + Math.abs(idx - (arr.length - 1) / 2) * 1.4;
          return (
            <polygon
              key={idx}
              points={starPoints(cx, cy)}
              fill={cfg.accentColor}
              stroke="#0f172a"
              strokeWidth="0.6"
            />
          );
        })}
    </svg>
  );
};
