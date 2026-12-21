import React, { useEffect, useRef, useState } from 'react';
import { Club, KitChoice } from '../types/football';
import { getClubKitColors } from '../data/clubCulture';
import { resolveClubForKitChoice, resolveCrestPlacement } from '../data/customCrestKitUtils';
import { resolveLicensedKitMetadata } from '../data/licensedKitCatalog';
import { ClubCrest } from './ClubCrest';

interface KitPreviewSvgProps {
  club: Club;
  kitChoice: KitChoice;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  viewSide?: 'front' | 'back';
  goalkeeperMode?: boolean;
  backName?: string;
  backNumber?: number | string;
  interactiveCrestDrag?: boolean;
  onCrestPositionChange?: (pos: { x: number; y: number }) => void;
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 180;
}

export const KitPreviewSvg: React.FC<KitPreviewSvgProps> = ({
  club,
  kitChoice,
  size = 'md',
  viewSide = 'front',
  goalkeeperMode = false,
  backName = 'CRAQUE',
  backNumber = 10,
  interactiveCrestDrag = false,
  onCrestPositionChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingCrestRef = useRef(false);
  const kitClub = resolveClubForKitChoice(club, kitChoice);
  const placement = resolveCrestPlacement(kitClub.customCrest);
  const colors = getClubKitColors(club, kitChoice);
  const licensed = resolveLicensedKitMetadata(club, undefined, kitChoice);
  const customVariant = club.customKits?.[kitChoice];
  const hasCustomKit = Boolean(customVariant || kitClub.customCrest);
  const clipId = `kit-clip-${club.id}-${kitChoice}-${size}-${viewSide}-${goalkeeperMode ? 'gk' : 'pl'}`;

  const dims =
    size === 'sm'
      ? { w: 46, h: 54, crest: 12 }
      : size === 'md'
      ? { w: 64, h: 74, crest: 16 }
      : size === 'lg'
      ? { w: 128, h: 148, crest: 30 }
      : { w: 184, h: 212, crest: 42 };

  const assetUrl =
    hasCustomKit || viewSide === 'back' || goalkeeperMode
      ? undefined
      : kitChoice === 'home'
      ? club.kitHomeUrl
      : kitChoice === 'away'
      ? club.kitAwayUrl
      : undefined;

  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [assetUrl]);

  const primaryFill = goalkeeperMode ? colors.gkColor : colors.primary;
  const secondaryFill = goalkeeperMode ? '#f8fafc' : colors.secondary;
  const shortsFill = goalkeeperMode ? '#0f172a' : colors.shorts;
  const socksFill = goalkeeperMode ? colors.gkColor : colors.socks;

  const lightBase = isLightHex(primaryFill);
  const inkColor =
    customVariant?.numberColor && viewSide === 'back'
      ? customVariant.numberColor
      : lightBase
      ? '#0f172a'
      : '#ffffff';
  const frontInk = lightBase ? '#0f172a' : '#ffffff';
  const outlineInk = lightBase ? 'rgba(255,255,255,0.88)' : 'rgba(0,0,0,0.88)';
  const onBand =
    !goalkeeperMode &&
    (licensed.kitDetailStyle === 'boca_band' ||
      (colors.pattern === 'band' && licensed.kitDetailStyle === 'standard'));
  const sponsorInk =
    licensed.mainSponsor === 'SPOTIFY'
      ? '#1ed760'
      : licensed.kitDetailStyle === 'boca_band'
      ? '#ffffff'
      : onBand
      ? isLightHex(secondaryFill)
        ? '#0f172a'
        : '#ffffff'
      : frontInk;
  const sponsorStroke =
    onBand && !isLightHex(secondaryFill) ? 'rgba(0,0,0,0.88)' : outlineInk;

  const updatePositionFromPointer = (clientX: number, clientY: number) => {
    if (!containerRef.current || !onCrestPositionChange) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const rawX = ((clientX - rect.left) / rect.width) * 100;
    const rawY = ((clientY - rect.top) / rect.height) * 100;
    const clampedX = Math.round(Math.max(28, Math.min(72, rawX)));
    const clampedY = Math.round(Math.max(16, Math.min(58, rawY)));
    onCrestPositionChange({ x: clampedX, y: clampedY });
  };

  const canDrag = interactiveCrestDrag && viewSide === 'front' && Boolean(onCrestPositionChange);

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => {
        if (!canDrag) return;
        draggingCrestRef.current = true;
        try {
          (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        updatePositionFromPointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (!canDrag || !draggingCrestRef.current) return;
        updatePositionFromPointer(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (!draggingCrestRef.current) return;
        draggingCrestRef.current = false;
        try {
          (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }}
      onPointerCancel={() => {
        draggingCrestRef.current = false;
      }}
      className={`relative inline-flex flex-col items-center justify-center shrink-0 select-none ${
        canDrag ? 'cursor-crosshair touch-none' : ''
      }`}
      style={{ width: dims.w, height: dims.h }}
      title={`${club.name} · ${kitChoice === 'home' ? 'Titular' : kitChoice === 'away' ? 'Reserva' : 'Alternativo'}`}
    >
      {assetUrl && !imgFailed ? (
        <img
          src={assetUrl}
          alt={`${club.name} ${kitChoice === 'home' ? 'Titular' : 'Reserva'}`}
          className="w-full h-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]"
          onError={() => setImgFailed(true)}
          loading="lazy"
        />
      ) : (
        <svg
          width={dims.w}
          height={dims.h}
          viewBox="0 0 100 116"
          className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
        >
          <defs>
            <clipPath id={clipId}>
              <path d="M30,8 L41,8 C44,15 56,15 59,8 L70,8 L94,25 L86,44 L74,38 L74,76 L26,76 L26,38 L14,44 L6,25 Z" />
            </clipPath>
            <pattern
              id={`${clipId}-fabric`}
              width={
                licensed.fabricPreset === 'hex_weave'
                  ? 8
                  : licensed.fabricPreset === 'diamond_stitch'
                  ? 9
                  : licensed.fabricPreset === 'carbon_stealth'
                  ? 8
                  : 6
              }
              height={
                licensed.fabricPreset === 'hex_weave'
                  ? 8
                  : licensed.fabricPreset === 'diamond_stitch'
                  ? 9
                  : licensed.fabricPreset === 'carbon_stealth'
                  ? 8
                  : 6
              }
              patternUnits="userSpaceOnUse"
            >
              {licensed.fabricPreset === 'hex_weave' ? (
                <polygon
                  points="4,0.6 7.4,2.4 7.4,5.6 4,7.4 0.6,5.6 0.6,2.4"
                  fill="none"
                  stroke={lightBase ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.14)'}
                  strokeWidth="0.6"
                />
              ) : licensed.fabricPreset === 'retro_ribbed' ? (
                <rect
                  x="0"
                  y="0"
                  width="2"
                  height="6"
                  fill={lightBase ? 'rgba(15,23,42,0.10)' : 'rgba(255,255,255,0.10)'}
                />
              ) : licensed.fabricPreset === 'carbon_stealth' ? (
                <>
                  <path
                    d="M0,8 L8,0 M-2,2 L2,-2 M6,10 L10,6"
                    stroke={lightBase ? 'rgba(15,23,42,0.13)' : 'rgba(255,255,255,0.15)'}
                    strokeWidth="0.7"
                  />
                  <path
                    d="M0,0 L8,8"
                    stroke={lightBase ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.09)'}
                    strokeWidth="0.6"
                  />
                </>
              ) : licensed.fabricPreset === 'diamond_stitch' ? (
                <polygon
                  points="4.5,0.8 8.2,4.5 4.5,8.2 0.8,4.5"
                  fill="none"
                  stroke={lightBase ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.14)'}
                  strokeWidth="0.65"
                />
              ) : licensed.fabricPreset === 'thermal_knit' ? (
                <>
                  <rect
                    x="0"
                    y="1"
                    width="6"
                    height="1.2"
                    fill={lightBase ? 'rgba(15,23,42,0.10)' : 'rgba(255,255,255,0.11)'}
                  />
                  <rect
                    x="1"
                    y="0"
                    width="1"
                    height="6"
                    fill={lightBase ? 'rgba(15,23,42,0.07)' : 'rgba(255,255,255,0.08)'}
                  />
                </>
              ) : licensed.fabricPreset === 'dry_mesh' ? (
                <circle
                  cx="3"
                  cy="3"
                  r="0.9"
                  fill={lightBase ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.14)'}
                />
              ) : licensed.fabricPreset === 'pro_knit' ? (
                <rect
                  x="2"
                  y="0"
                  width="1"
                  height="6"
                  fill={lightBase ? 'rgba(15,23,42,0.10)' : 'rgba(255,255,255,0.12)'}
                />
              ) : (
                <path
                  d="M0,3 Q1.5,1.2 3,3 T6,3"
                  fill="none"
                  stroke={lightBase ? 'rgba(15,23,42,0.11)' : 'rgba(255,255,255,0.13)'}
                  strokeWidth="0.7"
                />
              )}
            </pattern>
          </defs>

          {/* Jersey Body */}
          <g clipPath={`url(#${clipId})`}>
            <rect x="0" y="0" width="100" height="82" fill={primaryFill} />

            {/* Contrast sleeves */}
            {!goalkeeperMode && licensed.sleeveColor && (
              <>
                <polygon points="0,0 28,0 28,48 0,48" fill={licensed.sleeveColor} />
                <polygon points="72,0 100,0 100,48 72,48" fill={licensed.sleeveColor} />
              </>
            )}

            {!goalkeeperMode &&
              (licensed.kitDetailStyle === 'psg_hechter' ? (
                <>
                  <rect x="40" y="0" width="2" height="82" fill="#ffffff" />
                  <rect x="42" y="0" width="16" height="82" fill={secondaryFill} />
                  <rect x="58" y="0" width="2" height="82" fill="#ffffff" />
                </>
              ) : licensed.kitDetailStyle === 'ajax_center' ? (
                <rect x="36" y="0" width="28" height="82" fill={secondaryFill} />
              ) : licensed.kitDetailStyle === 'boca_band' ? (
                <rect x="0" y="31" width="100" height="20" fill={secondaryFill} />
              ) : licensed.kitDetailStyle === 'blaugrana_bold' ? (
                <>
                  <rect x="28" y="0" width="15" height="82" fill={secondaryFill} />
                  <rect x="57" y="0" width="15" height="82" fill={secondaryFill} />
                </>
              ) : licensed.kitDetailStyle === 'flamengo_hoops' ? (
                <>
                  <rect x="0" y="20" width="100" height="16" fill={secondaryFill} />
                  <rect x="0" y="50" width="100" height="16" fill={secondaryFill} />
                </>
              ) : licensed.kitDetailStyle === 'tricolor_stripes' ? (
                <>
                  <rect x="28" y="0" width="11" height="82" fill={secondaryFill} />
                  <rect x="39" y="0" width="3" height="82" fill={colors.accent} />
                  <rect x="46" y="0" width="11" height="82" fill={secondaryFill} />
                  <rect x="57" y="0" width="3" height="82" fill={colors.accent} />
                  <rect x="64" y="0" width="11" height="82" fill={secondaryFill} />
                </>
              ) : licensed.kitDetailStyle === 'sao_paulo_band' ? (
                <>
                  <rect x="0" y="29" width="100" height="7" fill={secondaryFill} />
                  <rect x="0" y="36" width="100" height="4" fill="#ffffff" />
                  <rect x="0" y="40" width="100" height="7" fill={colors.accent} />
                </>
              ) : licensed.kitDetailStyle === 'corinthians_yoke' ? (
                <>
                  <rect x="0" y="0" width="100" height="19" fill={secondaryFill} />
                  <rect x="24" y="9" width="52" height="10" fill={primaryFill} />
                </>
              ) : licensed.kitDetailStyle === 'croatia_checker' ? (
                <>
                  <rect x="25" y="10" width="12" height="12" fill={secondaryFill} />
                  <rect x="49" y="10" width="12" height="12" fill={secondaryFill} />
                  <rect x="37" y="22" width="12" height="12" fill={secondaryFill} />
                  <rect x="61" y="22" width="12" height="12" fill={secondaryFill} />
                  <rect x="25" y="34" width="12" height="12" fill={secondaryFill} />
                  <rect x="49" y="34" width="12" height="12" fill={secondaryFill} />
                  <rect x="37" y="46" width="12" height="12" fill={secondaryFill} />
                  <rect x="61" y="46" width="12" height="12" fill={secondaryFill} />
                  <rect x="25" y="58" width="12" height="12" fill={secondaryFill} />
                  <rect x="49" y="58" width="12" height="12" fill={secondaryFill} />
                </>
              ) : licensed.kitDetailStyle === 'argentina_stripes' ? (
                <>
                  <rect x="27" y="0" width="11" height="82" fill={secondaryFill} />
                  <rect x="46" y="0" width="11" height="82" fill={secondaryFill} />
                  <rect x="65" y="0" width="11" height="82" fill={secondaryFill} />
                </>
              ) : (
                <>
                  {colors.pattern === 'stripes' && (
                    <>
                      <rect x="26" y="0" width="10" height="82" fill={secondaryFill} />
                      <rect x="45" y="0" width="10" height="82" fill={secondaryFill} />
                      <rect x="64" y="0" width="10" height="82" fill={secondaryFill} />
                    </>
                  )}
                  {colors.pattern === 'hoops' && (
                    <>
                      <rect x="0" y="16" width="100" height="11" fill={secondaryFill} />
                      <rect x="0" y="36" width="100" height="11" fill={secondaryFill} />
                      <rect x="0" y="56" width="100" height="11" fill={secondaryFill} />
                    </>
                  )}
                  {colors.pattern === 'band' && (
                    <>
                      <rect x="0" y="31" width="100" height="17" fill={secondaryFill} />
                      <rect x="0" y="30" width="100" height="1.5" fill={colors.accent} />
                      <rect x="0" y="48" width="100" height="1.5" fill={colors.accent} />
                    </>
                  )}
                  {colors.pattern === 'sash' && (
                    <polygon points="18,6 34,6 82,76 66,76" fill={secondaryFill} />
                  )}
                  {colors.pattern === 'half' && (
                    <rect x="50" y="0" width="50" height="82" fill={secondaryFill} />
                  )}
                </>
              ))}

            {/* Subtle woven fabric micro-texture overlay */}
            <rect x="0" y="0" width="100" height="82" fill={`url(#${clipId}-fabric)`} opacity="0.85" />

            {/* Shoulder 3-stripes */}
            {!goalkeeperMode && licensed.shoulderStripes && (
              <>
                <line x1="12" y1="21" x2="29" y2="10" stroke={colors.accent} strokeWidth="2.2" />
                <line x1="14" y1="25" x2="31" y2="14" stroke={colors.accent} strokeWidth="2.2" />
                <line x1="88" y1="21" x2="71" y2="10" stroke={colors.accent} strokeWidth="2.2" />
                <line x1="86" y1="25" x2="69" y2="14" stroke={colors.accent} strokeWidth="2.2" />
              </>
            )}

            {/* Collar variants & sleeve cuffs */}
            {licensed.collar === 'v_neck' ? (
              <path d="M37,8 L50,20 L63,8" fill="none" stroke={colors.accent} strokeWidth="4" strokeLinejoin="round" />
            ) : licensed.collar === 'polo' ? (
              <>
                <polygon points="36,8 46,16 34,18" fill={colors.accent} />
                <polygon points="64,8 54,16 66,18" fill={colors.accent} />
                <rect x="48.5" y="13" width="3" height="9" fill={colors.accent} />
              </>
            ) : licensed.collar === 'mandarin' ? (
              <rect x="38" y="6" width="24" height="7" rx="2" fill={colors.accent} />
            ) : (
              <path d="M38,8 C42,16 58,16 62,8" fill="none" stroke={colors.accent} strokeWidth="4" />
            )}
            <line x1="6" y1="26" x2="14" y2="44" stroke={colors.accent} strokeWidth="4" />
            <line x1="94" y1="26" x2="86" y2="44" stroke={colors.accent} strokeWidth="4" />
          </g>

          {/* Jersey Outline */}
          <path
            d="M30,8 L41,8 C44,15 56,15 59,8 L70,8 L94,25 L86,44 L74,38 L74,76 L26,76 L26,38 L14,44 L6,25 Z"
            fill="none"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="2"
          />

          {viewSide === 'front' ? (
            <>
              <text
                x="38"
                y="27"
                textAnchor="middle"
                dominantBaseline="central"
                fill={frontInk}
                stroke={outlineInk}
                strokeWidth="1.2"
                paintOrder="stroke"
                fontSize="4.4"
                fontWeight="900"
                fontFamily="sans-serif"
                opacity="0.95"
              >
                {licensed.supplier.toUpperCase().slice(0, 6)}
              </text>
              {licensed.mainSponsor ? (
                <text
                  x="50"
                  y={licensed.kitDetailStyle === 'sao_paulo_band' ? 56 : 47}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={sponsorInk}
                  stroke={sponsorStroke}
                  strokeWidth="2.0"
                  paintOrder="stroke"
                  fontSize={licensed.mainSponsor.length > 9 ? '4.5' : '5.6'}
                  fontWeight="900"
                  fontFamily="sans-serif"
                >
                  {licensed.mainSponsor.slice(0, 14)}
                </text>
              ) : null}
            </>
          ) : (
            <>
              <text
                x="50"
                y="25"
                textAnchor="middle"
                dominantBaseline="central"
                fill={inkColor}
                stroke={outlineInk}
                strokeWidth="1.8"
                paintOrder="stroke"
                fontSize="6.4"
                fontWeight="900"
                fontFamily="Barlow Condensed, sans-serif"
                letterSpacing="0.8"
              >
                {backName.toUpperCase().slice(0, 11)}
              </text>
              <text
                x="50"
                y="50"
                textAnchor="middle"
                dominantBaseline="central"
                fill={inkColor}
                stroke={outlineInk}
                strokeWidth="2.8"
                paintOrder="stroke"
                fontSize="26"
                fontWeight="900"
                fontFamily="Barlow Condensed, sans-serif"
              >
                {String(backNumber)}
              </text>
            </>
          )}

          {/* Shorts */}
          <path
            d="M27,79 L73,79 L78,104 L54,104 L50,91 L46,104 L22,104 Z"
            fill={shortsFill}
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.8"
          />
          <line x1="25" y1="81" x2="22" y2="103" stroke={colors.accent} strokeWidth="2.2" />
          <line x1="75" y1="81" x2="78" y2="103" stroke={colors.accent} strokeWidth="2.2" />

          {/* Socks mini bar */}
          <rect x="30" y="106" width="12" height="8" rx="2" fill={socksFill} stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
          <rect x="58" y="106" width="12" height="8" rx="2" fill={socksFill} stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
        </svg>
      )}

      {/* Club Shield Overlay on Customizable Position (Front only) */}
      {viewSide === 'front' && (
        <div
          className={`pointer-events-none absolute flex items-center justify-center rounded-md transition-shadow ${
            canDrag ? 'ring-1 ring-amber-400/75 bg-amber-400/10 p-0.5' : ''
          }`}
          style={{
            top: `${placement.y}%`,
            left: `${placement.x}%`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <ClubCrest
            club={kitClub}
            size={Math.max(10, Math.round(dims.crest * placement.scale))}
          />
        </div>
      )}
    </div>
  );
};
