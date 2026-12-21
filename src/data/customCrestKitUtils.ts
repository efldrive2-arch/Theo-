import type {
  Club,
  ClubColors,
  CrestEmblemIcon,
  CrestRibbonStyle,
  CustomClubAnthem,
  CustomCrestConfig,
  CustomKitCollection,
  CustomKitVariant,
  KitChoice,
  KitPattern,
  ShieldShape,
} from '../types/football.ts';

export const CLUB_VISUAL_OVERRIDES_STORAGE_KEY = 'fsm_br_club_visual_overrides_v1';

export interface ClubVisualOverrideRecord {
  shortName?: string;
  shieldShape: ShieldShape;
  colors: ClubColors;
  customCrest: CustomCrestConfig;
  customKits: CustomKitCollection;
  customAnthem?: CustomClubAnthem;
}

export const SHIELD_SHAPE_OPTIONS: { id: ShieldShape; label: string }[] = [
  { id: 'shield', label: 'Clássico Moderno' },
  { id: 'crest', label: 'Coroa Real' },
  { id: 'classic', label: 'Tradicional' },
  { id: 'circle', label: 'Circular' },
  { id: 'diamond', label: 'Diamante' },
];

export const KIT_PATTERN_OPTIONS: { id: KitPattern; label: string }[] = [
  { id: 'solid', label: 'Liso' },
  { id: 'stripes', label: 'Listras Verticais' },
  { id: 'hoops', label: 'Listras Horizontais' },
  { id: 'band', label: 'Faixa Central' },
  { id: 'sash', label: 'Faixa Diagonal' },
  { id: 'half', label: 'Meio a Meio' },
];

export const CREST_ICON_OPTIONS: { id: CrestEmblemIcon; label: string }[] = [
  { id: 'none', label: 'Sem Símbolo' },
  { id: 'star', label: 'Estrela Solitária' },
  { id: 'crown', label: 'Coroa Imperial' },
  { id: 'ball', label: 'Bola Clássica' },
  { id: 'flame', label: 'Chama Olímpica' },
  { id: 'lightning', label: 'Raio Veloz' },
  { id: 'wings', label: 'Asas da Glória' },
  { id: 'anchor', label: 'Âncora Naval' },
];

export const CREST_RIBBON_OPTIONS: { id: CrestRibbonStyle; label: string }[] = [
  { id: 'band', label: 'Faixa Central' },
  { id: 'bottom', label: 'Faixa Inferior' },
  { id: 'none', label: 'Apenas Brasão' },
];

export const KIT_SUPPLIER_OPTIONS: {
  id: NonNullable<CustomKitCollection['supplier']>;
  label: string;
}[] = [
  { id: 'nike', label: 'Nike' },
  { id: 'adidas', label: 'Adidas' },
  { id: 'puma', label: 'Puma' },
  { id: 'umbro', label: 'Umbro' },
  { id: 'kappa', label: 'Kappa' },
  { id: 'new_balance', label: 'New Balance' },
  { id: 'topper', label: 'Topper' },
  { id: 'reebok', label: 'Reebok' },
  { id: 'castore', label: 'Castore' },
  { id: 'mizuno', label: 'Mizuno' },
];

export const COLLAR_OPTIONS: { id: NonNullable<CustomKitVariant['collar']>; label: string }[] = [
  { id: 'v_neck', label: 'Gola V' },
  { id: 'crew', label: 'Gola Careca' },
  { id: 'polo', label: 'Gola Polo' },
  { id: 'mandarin', label: 'Gola Padre' },
];

export const FABRIC_OPTIONS: {
  id: NonNullable<CustomKitVariant['fabricPreset']>;
  label: string;
  badge?: string;
}[] = [
  { id: 'aero_jacquard', label: 'Aero Jacquard', badge: 'Jogo Pro' },
  { id: 'dry_mesh', label: 'Dry Mesh', badge: 'Respirável' },
  { id: 'pro_knit', label: 'Pro Knit', badge: 'Canelado' },
  { id: 'hex_weave', label: 'Malha Hexagonal', badge: 'Colmeia 3D' },
  { id: 'retro_ribbed', label: 'Retrô Algodão', badge: 'Clássico' },
  { id: 'carbon_stealth', label: 'Fibra Carbono', badge: 'Elite' },
  { id: 'diamond_stitch', label: 'Trama Diamante', badge: 'Relevo' },
  { id: 'thermal_knit', label: 'Thermal Tech', badge: 'Compressão' },
];

export const CLUB_SPONSOR_PRESETS: string[] = [
  'SUPERBET',
  'BETANO',
  'SPORTINGBET',
  'PARIMATCH',
  'CASSINO PIX',
  'BANCO INTER',
  'CREFISA',
  'FAM',
  'MERCADO LIVRE',
  'MAGALU',
  'IFOOD',
  'BRB',
  'BANRISUL',
  'GUARANÁ ANTÁRTICA',
  'BYD AUTO',
  'EMIRATES',
  'QATAR AIRWAYS',
  'ETIHAD',
  'RAKUTEN',
  'THREE UK',
  'MUNDIAL AIR',
  'SEM PATROCÍNIO',
];

export const LIGHTING_PRESET_OPTIONS: {
  id: import('../types/football').LightingPreset;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: 'night',
    label: 'Noite de Gala',
    shortLabel: 'Noite',
    description: 'Refletores LED no máximo sob céu estrelado',
  },
  {
    id: 'day',
    label: 'Dia Ensolarado',
    shortLabel: 'Dia',
    description: 'Luz solar alta e sombras nítidas no gramado',
  },
  {
    id: 'sunset',
    label: 'Pôr do Sol',
    shortLabel: 'Pôr do Sol',
    description: 'Crepúsculo dourado e violeta com refletores médios',
  },
  {
    id: 'orange_dusk',
    label: 'Entardecer Alaranjado',
    shortLabel: 'Entardecer',
    description: 'Sol baixo âmbar intenso cruzando o estádio',
  },
  {
    id: 'dawn_mist',
    label: 'Amanhecer com Cerração',
    shortLabel: 'Amanhecer',
    description: 'Neblina matinal fria e sol suave rasante',
  },
  {
    id: 'heavy_rain',
    label: 'Chuva Intensa',
    shortLabel: 'Chuva',
    description: 'Tempestade fechada, gotas densas e campo molhado',
  },
];

export const CLUB_THEME_PALETTES: { name: string; colors: ClubColors }[] = [
  {
    name: 'Esmeralda & Ouro',
    colors: {
      primary: '#047857',
      secondary: '#ffffff',
      accent: '#facc15',
      shorts: '#ffffff',
      socks: '#047857',
      pattern: 'stripes',
      gkColor: '#1e293b',
    },
  },
  {
    name: 'Rubro-Negro',
    colors: {
      primary: '#b91c1c',
      secondary: '#111827',
      accent: '#facc15',
      shorts: '#111827',
      socks: '#b91c1c',
      pattern: 'hoops',
      gkColor: '#0284c7',
    },
  },
  {
    name: 'Celeste Real',
    colors: {
      primary: '#0369a1',
      secondary: '#ffffff',
      accent: '#fbbf24',
      shorts: '#ffffff',
      socks: '#0369a1',
      pattern: 'solid',
      gkColor: '#ea580c',
    },
  },
  {
    name: 'Aurinegro',
    colors: {
      primary: '#eab308',
      secondary: '#0f172a',
      accent: '#ffffff',
      shorts: '#0f172a',
      socks: '#eab308',
      pattern: 'sash',
      gkColor: '#dc2626',
    },
  },
  {
    name: 'Grená Imperial',
    colors: {
      primary: '#881337',
      secondary: '#38bdf8',
      accent: '#facc15',
      shorts: '#881337',
      socks: '#881337',
      pattern: 'half',
      gkColor: '#15803d',
    },
  },
  {
    name: 'Alvinegro',
    colors: {
      primary: '#111827',
      secondary: '#f8fafc',
      accent: '#10b981',
      shorts: '#111827',
      socks: '#f8fafc',
      pattern: 'band',
      gkColor: '#f59e0b',
    },
  },
];

export function isLightColorHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 175;
}

export function buildOfficialClubCrestImageUrl(clubId: string, clubName?: string): string {
  return `/api/media/club-crest-image?id=${encodeURIComponent(clubId)}&name=${encodeURIComponent(
    clubName || clubId
  )}`;
}

export function isOfficialInternetCrestMode(club: Partial<Club>): boolean {
  const id = club.id || '';
  if (club.customCrest?.mode === 'custom') return false;
  if (club.customCrest?.mode === 'official') return true;
  if (club.customCrest?.officialCrestUrl || club.customCrest?.officialSourceClubId) return true;
  if (club.customCrest) return false;
  return !(club.isCustomClub || id.startsWith('custom_club_'));
}

export function isCustomVectorCrestActive(club: Partial<Club>): boolean {
  return Boolean(club.customCrest && !isOfficialInternetCrestMode(club));
}

export const CREST_POSITION_PRESETS: {
  id: string;
  label: string;
  x: number;
  y: number;
  scale: number;
}[] = [
  { id: 'left_chest', label: 'Peito Esquerdo', x: 62, y: 25, scale: 1 },
  { id: 'center_chest', label: 'Centro do Peito', x: 50, y: 26, scale: 1.08 },
  { id: 'right_chest', label: 'Peito Direito', x: 38, y: 25, scale: 1 },
  { id: 'lower_center', label: 'Centro Baixo', x: 50, y: 42, scale: 1.15 },
];

export function resolveCrestPlacement(cfg?: Partial<CustomCrestConfig> | null): {
  x: number;
  y: number;
  scale: number;
} {
  const rawX = typeof cfg?.crestPosX === 'number' && Number.isFinite(cfg.crestPosX) ? cfg.crestPosX : 62;
  const rawY = typeof cfg?.crestPosY === 'number' && Number.isFinite(cfg.crestPosY) ? cfg.crestPosY : 25;
  const rawScale =
    typeof cfg?.crestScale === 'number' && Number.isFinite(cfg.crestScale) ? cfg.crestScale : 1;
  return {
    x: Math.max(28, Math.min(72, Math.round(rawX))),
    y: Math.max(16, Math.min(58, Math.round(rawY))),
    scale: Math.max(0.65, Math.min(1.45, Number(rawScale.toFixed(2)))),
  };
}

export function resolveClubForKitChoice<
  T extends Partial<Club> & Pick<Club, 'colors' | 'shieldShape'>
>(club: T, kitChoice: KitChoice): T {
  if (kitChoice === 'third' && club.customKits?.third?.customCrest) {
    const thirdCrest = club.customKits.third.customCrest;
    return {
      ...club,
      customCrest: thirdCrest,
      shieldShape: thirdCrest.shape ?? club.shieldShape,
    };
  }
  return club;
}

export function resolveClubCrestConfig(
  club: Partial<Club> & Pick<Club, 'colors' | 'shieldShape'>
): CustomCrestConfig {
  const id = club.id || 'club';
  const name = club.name || club.shortName || id;
  const isCustomClub = Boolean(club.isCustomClub || id.startsWith('custom_club_'));
  if (club.customCrest) {
    const inferredMode: 'official' | 'custom' =
      club.customCrest.mode ??
      (club.customCrest.officialCrestUrl || club.customCrest.officialSourceClubId ? 'official' : 'custom');
    return {
      ...club.customCrest,
      mode: inferredMode,
      shape: club.customCrest.shape ?? club.shieldShape ?? 'shield',
    };
  }
  return {
    mode: isCustomClub ? 'custom' : 'official',
    officialSourceClubId: isCustomClub ? undefined : id,
    officialSourceClubName: isCustomClub ? undefined : name,
    officialCrestUrl: isCustomClub
      ? undefined
      : club.crestUrl && !club.crestUrl.startsWith('data:image/svg+xml')
      ? club.crestUrl
      : buildOfficialClubCrestImageUrl(id, name),
    shape: club.shieldShape ?? 'shield',
    pattern: club.colors.pattern ?? 'stripes',
    primaryColor: club.colors.primary,
    secondaryColor: club.colors.secondary,
    accentColor: club.colors.accent,
    borderWidth: 4.5,
    icon: 'none',
    starsCount: 0,
    ribbonStyle: 'band',
    foundedYear: '',
  };
}

export function generateContrastAwayKit(home: CustomKitVariant): CustomKitVariant {
  const lightHome = isLightColorHex(home.primary);
  const awayPrimary = lightHome ? '#0f172a' : '#f8fafc';
  const awaySecondary = home.primary;
  return {
    primary: awayPrimary,
    secondary: awaySecondary,
    accent: home.accent === awayPrimary ? home.primary : home.accent,
    shorts: lightHome ? '#0f172a' : home.primary,
    socks: awayPrimary,
    pattern: home.pattern === 'solid' ? 'band' : home.pattern,
    gkColor: home.gkColor === '#f59e0b' ? '#0284c7' : '#f59e0b',
    collar: home.collar ?? 'v_neck',
    shoulderStripes: home.shoulderStripes ?? false,
    fabricPreset: home.fabricPreset ?? 'aero_jacquard',
  };
}

export function generateThirdKit(home: CustomKitVariant): CustomKitVariant {
  const accentDark = isLightColorHex(home.accent);
  const thirdPrimary = accentDark ? '#0b132b' : home.accent;
  return {
    primary: thirdPrimary,
    secondary: accentDark ? home.accent : '#ffffff',
    accent: home.primary,
    shorts: '#020617',
    socks: thirdPrimary,
    pattern: home.pattern === 'hoops' ? 'stripes' : 'sash',
    gkColor: '#ec4899',
    collar: home.collar ?? 'crew',
    shoulderStripes: home.shoulderStripes ?? true,
    fabricPreset: home.fabricPreset ?? 'pro_knit',
  };
}

export function resolveClubKitVariant(
  club: Pick<Club, 'colors' | 'customKits'>,
  choice: KitChoice
): CustomKitVariant {
  const custom = club.customKits?.[choice];
  if (custom) return custom;
  const homeBase: CustomKitVariant = {
    ...club.colors,
    collar: club.customKits?.home?.collar ?? 'v_neck',
    fabricPreset: club.customKits?.home?.fabricPreset ?? 'aero_jacquard',
    shoulderStripes: club.customKits?.home?.shoulderStripes ?? false,
    sleeveColor: club.customKits?.home?.sleeveColor,
  };
  if (choice === 'home') return homeBase;
  if (choice === 'away') return generateContrastAwayKit(homeBase);
  return generateThirdKit(homeBase);
}

function escapeXmlSafe(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function getShieldPathString(shape: ShieldShape): string {
  switch (shape) {
    case 'circle':
      return 'M50,6 A44,44 0 1,1 49.99,6 Z';
    case 'diamond':
      return 'M50,5 L94,50 L50,95 L6,50 Z';
    case 'classic':
      return 'M12,14 L88,14 L88,54 C88,76 50,94 50,94 C50,94 12,76 12,54 Z';
    case 'crest':
      return 'M16,13 L50,6 L84,13 L84,56 C84,78 50,94 50,94 C50,94 16,78 16,56 Z';
    default:
      return 'M14,12 L86,12 L82,58 C78,78 50,94 50,94 C50,94 22,78 18,58 Z';
  }
}

export function renderCrestEmblemMarkup(icon: CrestEmblemIcon, fillColor: string, accentColor: string, cy: number): string {
  switch (icon) {
    case 'star':
      return `<polygon points="50,${cy - 13} 53.8,${cy - 4} 63.5,${cy - 3.5} 56,${cy + 2.5} 58.6,${cy + 12} 50,${cy + 6.5} 41.4,${cy + 12} 44,${cy + 2.5} 36.5,${cy - 3.5} 46.2,${cy - 4}" fill="${fillColor}" stroke="${accentColor}" stroke-width="1.3"/>`;
    case 'crown':
      return `<path d="M34,${cy + 8} L36,${cy - 5} L43,${cy + 2} L50,${cy - 10} L57,${cy + 2} L64,${cy - 5} L66,${cy + 8} Z" fill="${fillColor}" stroke="${accentColor}" stroke-width="1.3"/><rect x="35" y="${cy + 9}" width="30" height="3.2" rx="1" fill="${accentColor}"/>`;
    case 'ball':
      return `<circle cx="50" cy="${cy}" r="12" fill="#f8fafc" stroke="#0f172a" stroke-width="1.6"/><polygon points="50,${cy - 5} 54.8,${cy - 1.5} 53,${cy + 4.2} 47,${cy + 4.2} 45.2,${cy - 1.5}" fill="#0f172a"/><line x1="50" y1="${cy - 5}" x2="50" y2="${cy - 12}" stroke="#0f172a" stroke-width="1.3"/><line x1="54.8" y1="${cy - 1.5}" x2="61" y2="${cy - 4}" stroke="#0f172a" stroke-width="1.3"/><line x1="45.2" y1="${cy - 1.5}" x2="39" y2="${cy - 4}" stroke="#0f172a" stroke-width="1.3"/><line x1="53" y1="${cy + 4.2}" x2="57.5" y2="${cy + 10}" stroke="#0f172a" stroke-width="1.3"/><line x1="47" y1="${cy + 4.2}" x2="42.5" y2="${cy + 10}" stroke="#0f172a" stroke-width="1.3"/>`;
    case 'flame':
      return `<path d="M50,${cy - 14} C57,${cy - 7} 61,${cy + 1} 58,${cy + 8} C56,${cy + 13} 52,${cy + 14} 50,${cy + 14} C45,${cy + 14} 40,${cy + 10} 41,${cy + 3} C41,${cy - 2} 45,${cy - 7} 46,${cy - 11} C47,${cy - 8} 49,${cy - 10} 50,${cy - 14} Z" fill="${fillColor}" stroke="${accentColor}" stroke-width="1.3"/>`;
    case 'lightning':
      return `<polygon points="52,${cy - 13} 39,${cy + 1} 49,${cy + 1} 46,${cy + 14} 61,${cy - 2} 51,${cy - 2}" fill="${fillColor}" stroke="${accentColor}" stroke-width="1.2"/>`;
    case 'wings':
      return `<path d="M50,${cy + 4} C43,${cy - 10} 31,${cy - 11} 26,${cy - 6} C31,${cy - 3} 36,${cy + 1} 42,${cy + 5} Z M50,${cy + 4} C57,${cy - 10} 69,${cy - 11} 74,${cy - 6} C69,${cy - 3} 64,${cy + 1} 58,${cy + 5} Z" fill="${fillColor}" stroke="${accentColor}" stroke-width="1.2"/><circle cx="50" cy="${cy + 2}" r="4.5" fill="${accentColor}"/>`;
    case 'anchor':
      return `<line x1="50" y1="${cy - 11}" x2="50" y2="${cy + 10}" stroke="${fillColor}" stroke-width="2.6"/><line x1="41" y1="${cy - 4}" x2="59" y2="${cy - 4}" stroke="${fillColor}" stroke-width="2.4"/><path d="M37,${cy + 4} Q50,${cy + 16} 63,${cy + 4}" fill="none" stroke="${fillColor}" stroke-width="2.6"/><circle cx="50" cy="${cy - 11}" r="2.8" fill="none" stroke="${accentColor}" stroke-width="1.8"/>`;
    default:
      return '';
  }
}

export function renderCrestStarsMarkup(starsCount: number, accentColor: string, yTop = 8): string {
  if (!starsCount || starsCount <= 0) return '';
  const count = Math.min(5, Math.max(1, starsCount));
  const spacing = 10.5;
  const startX = 50 - ((count - 1) * spacing) / 2;
  let out = '';
  for (let i = 0; i < count; i++) {
    const cx = startX + i * spacing;
    const archOffset = Math.abs(i - (count - 1) / 2) * 1.4;
    const cy = yTop + archOffset;
    const rOuter = 4.2;
    const rInner = 1.8;
    const pts: string[] = [];
    for (let k = 0; k < 10; k++) {
      const ang = -Math.PI / 2 + (k * Math.PI) / 5;
      const r = k % 2 === 0 ? rOuter : rInner;
      pts.push(`${(cx + r * Math.cos(ang)).toFixed(1)},${(cy + r * Math.sin(ang)).toFixed(1)}`);
    }
    out += `<polygon points="${pts.join(' ')}" fill="${accentColor}" stroke="#0f172a" stroke-width="0.6"/>`;
  }
  return out;
}

export function buildCustomCrestSvgMarkup(
  club: Pick<Club, 'id' | 'shortName' | 'colors' | 'shieldShape' | 'customCrest'>,
  uniquePrefix = 'custom'
): string {
  const cfg = resolveClubCrestConfig(club);
  const clipId = `crest-${uniquePrefix}-${club.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const pathD = getShieldPathString(cfg.shape);
  const p = cfg.primaryColor || '#047857';
  const s = cfg.secondaryColor || '#ffffff';
  const a = cfg.accentColor || '#facc15';
  const bw = Math.max(2.5, Math.min(7, cfg.borderWidth || 4.5));
  const shortText = escapeXmlSafe((club.shortName || 'FC').toUpperCase().slice(0, 4));
  const yearText = escapeXmlSafe((cfg.foundedYear || '').trim().slice(0, 4));
  const hasStars = cfg.starsCount > 0;
  const viewTop = hasStars ? -8 : 0;

  let patternLayer = '';
  if (cfg.pattern === 'stripes') {
    patternLayer = `<rect x="18" y="0" width="14" height="100" fill="${s}"/><rect x="44" y="0" width="14" height="100" fill="${s}"/><rect x="70" y="0" width="14" height="100" fill="${s}"/>`;
  } else if (cfg.pattern === 'hoops' || cfg.pattern === 'band') {
    patternLayer = `<rect x="0" y="20" width="100" height="15" fill="${s}"/><rect x="0" y="48" width="100" height="15" fill="${s}"/><rect x="0" y="76" width="100" height="15" fill="${s}"/>`;
  } else if (cfg.pattern === 'sash') {
    patternLayer = `<polygon points="0,12 22,0 100,78 78,100" fill="${s}"/>`;
  } else if (cfg.pattern === 'half') {
    patternLayer = `<rect x="50" y="0" width="50" height="100" fill="${s}"/>`;
  }

  const iconFill = isLightColorHex(p) && cfg.pattern === 'solid' ? '#0f172a' : '#ffffff';
  const emblemCy = cfg.ribbonStyle === 'band' ? 25 : cfg.ribbonStyle === 'bottom' ? 37 : 44;
  const emblemMarkup =
    cfg.icon !== 'none'
      ? renderCrestEmblemMarkup(cfg.icon, cfg.icon === 'star' || cfg.icon === 'crown' ? a : iconFill, a, emblemCy)
      : '';

  let ribbonMarkup = '';
  if (cfg.ribbonStyle === 'band') {
    const bandY = cfg.icon !== 'none' ? 44 : 36;
    ribbonMarkup = `
      <rect x="0" y="${bandY}" width="100" height="25" fill="rgba(7,11,14,0.88)"/>
      <rect x="0" y="${bandY}" width="100" height="2.2" fill="${a}"/>
      <rect x="0" y="${bandY + 22.8}" width="100" height="2.2" fill="${a}"/>
      <text x="50" y="${bandY + 12.8}" text-anchor="middle" dominant-baseline="central" fill="#ffffff" font-size="${shortText.length > 3 ? 17 : 20}" font-weight="800" font-family="Barlow Condensed, sans-serif" letter-spacing="1">${shortText}</text>
    `;
  } else if (cfg.ribbonStyle === 'bottom') {
    ribbonMarkup = `
      <rect x="0" y="60" width="100" height="22" fill="rgba(7,11,14,0.9)"/>
      <rect x="0" y="60" width="100" height="2" fill="${a}"/>
      <rect x="0" y="80" width="100" height="2" fill="${a}"/>
      <text x="50" y="71.5" text-anchor="middle" dominant-baseline="central" fill="#ffffff" font-size="${shortText.length > 3 ? 15 : 18}" font-weight="800" font-family="Barlow Condensed, sans-serif" letter-spacing="1">${shortText}</text>
    `;
  }

  const yearMarkup =
    yearText && cfg.ribbonStyle !== 'bottom'
      ? `<text x="50" y="81" text-anchor="middle" dominant-baseline="central" fill="${a}" font-size="9" font-weight="800" font-family="monospace">${yearText}</text>`
      : '';

  const starsMarkup = hasStars ? renderCrestStarsMarkup(cfg.starsCount, a, -1) : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${viewTop} 100 ${100 - viewTop}" width="128" height="128">
    <defs><clipPath id="${clipId}"><path d="${pathD}"/></clipPath></defs>
    <g clip-path="url(#${clipId})">
      <rect x="0" y="0" width="100" height="100" fill="${p}"/>
      ${patternLayer}
      ${emblemMarkup}
      ${ribbonMarkup}
      ${yearMarkup}
    </g>
    <path d="${pathD}" fill="none" stroke="${a}" stroke-width="${bw}" stroke-linejoin="round"/>
    ${starsMarkup}
  </svg>`;
}

export function buildCustomCrestDataUrl(
  club: Pick<Club, 'id' | 'shortName' | 'colors' | 'shieldShape' | 'customCrest'>
): string {
  const svg = buildCustomCrestSvgMarkup(club, 'tex');
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function resolveEffectiveClubCrestUrl(club: Partial<Club>): string {
  const id = club.id || 'club';
  const name = club.name || club.shortName || id;
  if (isOfficialInternetCrestMode(club)) {
    const cfg = club.customCrest;
    if (cfg?.officialCrestUrl) return cfg.officialCrestUrl;
    if (cfg?.officialSourceClubId) {
      return buildOfficialClubCrestImageUrl(cfg.officialSourceClubId, cfg.officialSourceClubName || name);
    }
    if (club.crestUrl && !club.crestUrl.startsWith('data:image/svg+xml')) {
      return club.crestUrl;
    }
    return buildOfficialClubCrestImageUrl(id, name);
  }
  if (club.customCrest && club.colors && club.shieldShape) {
    return buildCustomCrestDataUrl({
      id,
      shortName: club.shortName || id.slice(0, 3).toUpperCase(),
      colors: club.colors,
      shieldShape: club.shieldShape,
      customCrest: club.customCrest,
    });
  }
  return club.crestUrl || '';
}

export function loadClubVisualOverrides(): Record<string, ClubVisualOverrideRecord> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(CLUB_VISUAL_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, ClubVisualOverrideRecord>) : {};
  } catch {
    return {};
  }
}

export function saveClubVisualOverrideRecord(clubId: string, record: ClubVisualOverrideRecord): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const current = loadClubVisualOverrides();
    current[clubId] = record;
    localStorage.setItem(CLUB_VISUAL_OVERRIDES_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // ignore storage errors
  }
}
