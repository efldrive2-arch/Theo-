import * as THREE from 'three';
import { Club, CrestEmblemIcon } from '../types/football';
import { isLightColorHex, resolveClubCrestConfig } from './customCrestKitUtils';

const KNOWN_ORGANIZADAS: Record<string, { name: string; motto: string }> = {
  // Brasil — Série A / Tradicionais
  flamengo: { name: 'RAÇA RUBRO-NEGRA', motto: 'UMA VEZ FLAMENGO, SEMPRE FLAMENGO' },
  palmeiras: { name: 'MANCHA ALVIVERDE', motto: 'AVANTI PALESTRA' },
  corinthians: { name: 'GAVIÕES DA FIEL', motto: 'BANDO DE LOUCOS' },
  saopaulo: { name: 'TORCIDA INDEPENDENTE', motto: 'SOBERANO TRICOLOR' },
  vasco: { name: 'FORÇA JOVEM VASCO', motto: 'GIGANTE DA COLINA' },
  gremio: { name: 'GERAL DO GRÊMIO', motto: 'IMORTAL TRICOLOR' },
  internacional: { name: 'GUARDA POPULAR', motto: 'CLUBE DO POVO' },
  cruzeiro: { name: 'MÁFIA AZUL', motto: 'LA BESTIA NEGRA' },
  atleticomg: { name: 'GALOUCURA', motto: 'GALO FORTE E VINGADOR' },
  santos: { name: 'TORCIDA JOVEM', motto: 'MENINOS DA VILA' },
  botafogo: { name: 'FÚRIA JOVEM', motto: 'ESTRELA SOLITÁRIA' },
  fluminense: { name: 'YOUNG FLU', motto: 'NENSE · TRICOLOR DE CORAÇÃO' },
  bahia: { name: 'BAMOR', motto: 'BORA BAHÊA MINHA PORRA' },
  vitoria: { name: 'OS IMBATÍVEIS', motto: 'LEÃO DA BARRA' },
  fortaleza: { name: 'LEÕES DA TUF', motto: 'TRICOLOR DE AÇO' },
  ceara: { name: 'CEARAMOR', motto: 'VOZÃO DO POVO' },
  sport: { name: 'JOVEM DO SPORT', motto: 'PELO SPORT TUDO' },
  nautico: { name: 'FANÁUTICO', motto: 'TIMBU GUERREIRO' },
  santacruz: { name: 'INFERNO CORAL', motto: 'TIME DO POVO' },
  athleticopr: { name: 'OS FANÁTICOS', motto: 'FURACÃO DA BAIXADA' },
  coritiba: { name: 'IMPÉRIO ALVIVERDE', motto: 'COXA DOIDO' },
  goias: { name: 'FORÇA JOVEM GOIÁS', motto: 'ESMERALDINO DO CERRADO' },
  atleticogo: { name: 'DRAGÕES ATLETICANOS', motto: 'DRAGÃO DE GOIÂNIA' },
  vilanovago: { name: 'ESQUADRÃO VILANOVENSE', motto: 'TIGRE DA VILA' },
  bragantino: { name: 'MASSA BRUTA', motto: 'BRAGA DO INTERIOR' },
  remo: { name: 'REMOÇADA', motto: 'REI DA AMAZÔNIA' },
  paysandu: { name: 'TERROR BICOLOR', motto: 'PAPÃO DA CURUZU' },
  americamg: { name: 'SEITA VERDE', motto: 'COELHO DE MINAS' },
  guarani: { name: 'FÚRIA INDEPENDENTE', motto: 'BUGRE CAMPINEIRO' },
  pontepreta: { name: 'TORCIDA JOVEM AMOR MAIOR', motto: 'MACACA QUERIDA' },
  criciuma: { name: 'GUERREIROS DO TIGRE', motto: 'CARVOEIRO DE SC' },
  avai: { name: 'MANCHA AZUL', motto: 'LEÃO DA ILHA' },
  figueirense: { name: 'GARRA ALVINEGRA', motto: 'FURACÃO DO ESTREITO' },
  chapecoense: { name: 'TORCIDA JOVEM CHAPÉ', motto: 'VAMOS, VAMOS CHAPE' },
  cuiaba: { name: 'GARRA DOURADA', motto: 'DOURADO DO PANTANAL' },
  juventude: { name: 'MANCHA VERDE JUVENTUDE', motto: 'PAPO DA SERRA' },
  mirassol: { name: 'FÚRIA DO LEÃO', motto: 'LEÃO DA ALTA ARARAQUARENSE' },
  novorizontino: { name: 'TIGRE FIEL', motto: 'AURINEGRO DE NOVO HORIZONTE' },
  crb: { name: 'COMANDO ALVIRRUBRO', motto: 'GALO DA PAJUÇARA' },
  csa: { name: 'MANCHA AZUL CSA', motto: 'AZULÃO DO MUTANGE' },
  abc: { name: 'GARRA ALVINEGRA ABC', motto: 'MAIS QUERIDO' },
  americarn: { name: 'MÁFIA VERMELHA', motto: 'MECÃO DE NATAL' },
  botafogopb: { name: 'FORÇA JOVEM BOTAFOGO-PB', motto: 'BELO DE JOÃO PESSOA' },
  paranaclube: { name: 'FÚRIA INDEPENDENTE PR', motto: 'TRICOLOR DA VILA' },
  portuguesa: { name: 'LEÕES DA FABULOSA', motto: 'LUSA DE SÃO PAULO' },
  saobernardo: { name: 'RAÇA TIGRE', motto: 'TIGRE DO ABC' },
  // Internacional — Clubes & Seleções
  realmadrid: { name: 'FANS RMCF', motto: 'HALA MADRID Y NADA MÁS' },
  barcelona: { name: 'GRADA D’ANIMACIÓ', motto: 'MÉS QUE UN CLUB' },
  atleticomadrid: { name: 'FRENTE ATLÉTICO', motto: 'NUNCA DEJES DE CREER' },
  manchestercity: { name: '1894 GROUP', motto: 'COME ON CITY' },
  manchesterunited: { name: 'TRA STRETFORD END', motto: 'GLORY GLORY MAN UNITED' },
  liverpool: { name: 'SPION KOP', motto: 'YOU’LL NEVER WALK ALONE' },
  arsenal: { name: 'ASHBURTON ARMY', motto: 'COYG · NORTH LONDON FOREVER' },
  chelsea: { name: 'BLUE FLAG FAITHFUL', motto: 'KEEP THE BLUE FLAG FLYING' },
  psg: { name: 'COLLECTIF ULTRAS PARIS', motto: 'ICI C’EST PARIS' },
  bayern: { name: 'SCHICKERIA MÜNCHEN', motto: 'MIA SAN MIA' },
  dortmund: { name: 'DIE SÜDTRIBÜNE', motto: 'ECHTE LIEBE' },
  juventus: { name: 'CURVA SUD BIANCONERA', motto: 'FINO ALLA FINE' },
  milan: { name: 'CURVA SUD MILANO', motto: 'FORZA MILAN' },
  inter: { name: 'CURVA NORD MILANO', motto: 'FORZA INTER' },
  napoli: { name: 'CURVA A NAPOLI', motto: 'FORZA NAPOLI SEMPRE' },
  benfica: { name: 'DIABOS VERMELHOS', motto: 'E PLURIBUS UNUM' },
  porto: { name: 'SUPER DRAGÕES', motto: 'DRAGÕES UNIDOS' },
  sporting: { name: 'JUVENTUDE LEONINA', motto: 'FORÇA SPORTING' },
  ajax: { name: 'F-SIDE AMSTERDAM', motto: 'WIJ ZIJN AJAX' },
  bocajuniors: { name: 'LA 12', motto: 'DALE BOCA, LA MITAD +1' },
  riverplate: { name: 'LOS BORRACHOS DEL TABLÓN', motto: 'EL MÁS GRANDE' },
  penarol: { name: 'BARRA ÁMSTERDAM', motto: 'CARBONERO CAMPEÓN' },
  nacional_uru: { name: 'LA BANDA DEL PARQUE', motto: 'DECANO DEL FÚTBOL' },
  brasil: { name: 'MOVIMENTO VERDE AMARELO', motto: 'RUMO AO HEXA' },
  argentina: { name: 'LA HINCHADA ALBICELESTE', motto: 'MUCHACHOS' },
};

function hashClubKey(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export function getClubOrganizadaName(club: Club): string {
  const known = KNOWN_ORGANIZADAS[club.id];
  if (known) return known.name;
  const normalized = club.id.replace(/[^a-z0-9]/gi, '').toLowerCase();
  if (KNOWN_ORGANIZADAS[normalized]) return KNOWN_ORGANIZADAS[normalized].name;
  const prefixes = ['TORCIDA ORGANIZADA', 'FORÇA JOVEM', 'GARRA', 'COMANDO', 'RAÇA', 'FÚRIA'];
  const pick = prefixes[hashClubKey(club.id) % prefixes.length];
  return `${pick} ${club.shortName.toUpperCase()}`;
}

export function getClubOrganizadaMotto(club: Club): string {
  const known = KNOWN_ORGANIZADAS[club.id];
  if (known) return known.motto;
  return `${club.name.toUpperCase()} · PAIXÃO E TRADIÇÃO`;
}

function traceShieldPath(
  ctx: CanvasRenderingContext2D,
  shape: Club['shieldShape'],
  cx: number,
  cy: number,
  r: number
) {
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  } else if (shape === 'diamond') {
    ctx.moveTo(cx, cy - r * 1.06);
    ctx.lineTo(cx + r * 0.96, cy);
    ctx.lineTo(cx, cy + r * 1.08);
    ctx.lineTo(cx - r * 0.96, cy);
    ctx.closePath();
  } else if (shape === 'classic') {
    ctx.moveTo(cx - r * 0.86, cy - r * 0.82);
    ctx.lineTo(cx + r * 0.86, cy - r * 0.82);
    ctx.lineTo(cx + r * 0.86, cy + r * 0.08);
    ctx.quadraticCurveTo(cx + r * 0.72, cy + r * 0.78, cx, cy + r * 1.08);
    ctx.quadraticCurveTo(cx - r * 0.72, cy + r * 0.78, cx - r * 0.86, cy + r * 0.08);
    ctx.closePath();
  } else if (shape === 'crest') {
    ctx.moveTo(cx, cy - r * 1.02);
    ctx.quadraticCurveTo(cx + r * 0.45, cy - r * 0.88, cx + r * 0.88, cy - r * 0.72);
    ctx.lineTo(cx + r * 0.84, cy + r * 0.14);
    ctx.quadraticCurveTo(cx + r * 0.65, cy + r * 0.8, cx, cy + r * 1.08);
    ctx.quadraticCurveTo(cx - r * 0.65, cy + r * 0.8, cx - r * 0.84, cy + r * 0.14);
    ctx.lineTo(cx - r * 0.88, cy - r * 0.72);
    ctx.quadraticCurveTo(cx - r * 0.45, cy - r * 0.88, cx, cy - r * 1.02);
    ctx.closePath();
  } else {
    // 'shield'
    ctx.moveTo(cx, cy - r * 0.98);
    ctx.lineTo(cx + r * 0.9, cy - r * 0.62);
    ctx.lineTo(cx + r * 0.76, cy + r * 0.34);
    ctx.quadraticCurveTo(cx + r * 0.45, cy + r * 0.86, cx, cy + r * 1.08);
    ctx.quadraticCurveTo(cx - r * 0.45, cy + r * 0.86, cx - r * 0.76, cy + r * 0.34);
    ctx.lineTo(cx - r * 0.9, cy - r * 0.62);
    ctx.closePath();
  }
}

function drawEmblemIcon(
  ctx: CanvasRenderingContext2D,
  icon: CrestEmblemIcon,
  cx: number,
  cy: number,
  size: number,
  fill: string,
  stroke: string
) {
  if (icon === 'none') return;
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(1.5, size * 0.08);
  ctx.lineJoin = 'round';
  if (icon === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? size : size * 0.44;
      const x = cx + Math.cos(ang) * rad;
      const y = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (icon === 'crown') {
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.85, cy + size * 0.55);
    ctx.lineTo(cx - size * 0.95, cy - size * 0.35);
    ctx.lineTo(cx - size * 0.35, cy + size * 0.1);
    ctx.lineTo(cx, cy - size * 0.72);
    ctx.lineTo(cx + size * 0.35, cy + size * 0.1);
    ctx.lineTo(cx + size * 0.95, cy - size * 0.35);
    ctx.lineTo(cx + size * 0.85, cy + size * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (icon === 'ball') {
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.78, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const x = cx + Math.cos(a) * size * 0.32;
      const y = cy + Math.sin(a) * size * 0.32;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#0f172a';
    ctx.fill();
  } else if (icon === 'lightning') {
    ctx.beginPath();
    ctx.moveTo(cx + size * 0.15, cy - size * 0.9);
    ctx.lineTo(cx - size * 0.55, cy + size * 0.05);
    ctx.lineTo(cx + size * 0.02, cy + size * 0.05);
    ctx.lineTo(cx - size * 0.2, cy + size * 0.92);
    ctx.lineTo(cx + size * 0.58, cy - size * 0.08);
    ctx.lineTo(cx, cy - size * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (icon === 'flame') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - size * 0.95);
    ctx.quadraticCurveTo(cx + size * 0.8, cy - size * 0.2, cx + size * 0.52, cy + size * 0.65);
    ctx.quadraticCurveTo(cx, cy + size * 0.98, cx - size * 0.52, cy + size * 0.65);
    ctx.quadraticCurveTo(cx - size * 0.8, cy - size * 0.2, cx, cy - size * 0.95);
    ctx.fill();
    ctx.stroke();
  } else if (icon === 'anchor') {
    ctx.lineWidth = Math.max(2.5, size * 0.2);
    ctx.strokeStyle = fill;
    ctx.beginPath();
    ctx.moveTo(cx, cy - size * 0.72);
    ctx.lineTo(cx, cy + size * 0.65);
    ctx.moveTo(cx - size * 0.52, cy - size * 0.25);
    ctx.lineTo(cx + size * 0.52, cy - size * 0.25);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + size * 0.12, size * 0.65, 0.25, Math.PI - 0.25);
    ctx.stroke();
  } else if (icon === 'wings') {
    ctx.beginPath();
    ctx.moveTo(cx, cy + size * 0.25);
    ctx.quadraticCurveTo(cx - size * 0.75, cy - size * 0.65, cx - size * 1.1, cy - size * 0.15);
    ctx.quadraticCurveTo(cx - size * 0.6, cy + size * 0.35, cx, cy + size * 0.25);
    ctx.quadraticCurveTo(cx + size * 0.6, cy + size * 0.35, cx + size * 1.1, cy - size * 0.15);
    ctx.quadraticCurveTo(cx + size * 0.75, cy - size * 0.65, cx, cy + size * 0.25);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws the club's authentic heraldic shield crest onto a 2D Canvas context
 * (100% procedural, zero CORS taint, razor-sharp on flags, faixas, and bandeirões).
 */
export function drawClubCrestOnCanvas(
  ctx: CanvasRenderingContext2D,
  club: Club,
  cx: number,
  cy: number,
  radius: number
) {
  const cfg = resolveClubCrestConfig(club);
  const shape = cfg.shape || club.shieldShape || 'shield';
  const primary = cfg.primaryColor || club.colors.primary || '#16a34a';
  const secondary = cfg.secondaryColor || club.colors.secondary || '#ffffff';
  const accent = cfg.accentColor || club.colors.accent || '#fbbf24';

  ctx.save();
  // Subtle drop glow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = Math.max(4, radius * 0.18);
  traceShieldPath(ctx, shape, cx, cy, radius);
  ctx.fillStyle = primary;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Clip interior pattern
  ctx.save();
  traceShieldPath(ctx, shape, cx, cy, radius * 0.92);
  ctx.clip();

  if (cfg.pattern === 'stripes') {
    ctx.fillStyle = secondary;
    const sw = (radius * 2) / 5;
    for (let i = -2; i <= 2; i += 2) {
      ctx.fillRect(cx + i * sw - sw * 0.5, cy - radius * 1.2, sw, radius * 2.4);
    }
  } else if (cfg.pattern === 'hoops') {
    ctx.fillStyle = secondary;
    const sh = (radius * 2) / 5;
    for (let i = -2; i <= 2; i += 2) {
      ctx.fillRect(cx - radius * 1.2, cy + i * sh - sh * 0.5, radius * 2.4, sh);
    }
  } else if (cfg.pattern === 'half') {
    ctx.fillStyle = secondary;
    ctx.fillRect(cx, cy - radius * 1.2, radius * 1.2, radius * 2.4);
  } else if (cfg.pattern === 'sash') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.68);
    ctx.fillStyle = secondary;
    ctx.fillRect(-radius * 1.5, -radius * 0.28, radius * 3, radius * 0.56);
    ctx.restore();
  } else if (cfg.pattern === 'band') {
    ctx.fillStyle = secondary;
    ctx.fillRect(cx - radius * 1.2, cy - radius * 0.34, radius * 2.4, radius * 0.68);
  }

  // Soft glossy upper highlight
  const gloss = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius * 0.2);
  gloss.addColorStop(0, 'rgba(255,255,255,0.28)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(cx - radius * 1.2, cy - radius * 1.2, radius * 2.4, radius * 1.4);
  ctx.restore();

  // Shield outline (outer gold + inner crisp white)
  traceShieldPath(ctx, shape, cx, cy, radius);
  ctx.lineWidth = Math.max(2.5, radius * 0.11);
  ctx.strokeStyle = accent;
  ctx.stroke();
  traceShieldPath(ctx, shape, cx, cy, radius * 0.9);
  ctx.lineWidth = Math.max(1.2, radius * 0.04);
  ctx.strokeStyle = 'rgba(255,255,255,0.82)';
  ctx.stroke();

  // Emblem icon above or centered
  const initials = club.shortName.slice(0, 3).toUpperCase();
  const iconToDraw = cfg.icon && cfg.icon !== 'none' ? cfg.icon : 'star';
  drawEmblemIcon(ctx, iconToDraw, cx, cy - radius * 0.26, radius * 0.26, accent, '#0f172a');

  // Monogram ribbon
  const ribbonBg = isLightColorHex(primary) ? 'rgba(15,23,42,0.88)' : 'rgba(6,10,16,0.84)';
  ctx.fillStyle = ribbonBg;
  const rW = radius * 1.56;
  const rH = radius * 0.56;
  ctx.fillRect(cx - rW / 2, cy + radius * 0.04, rW, rH);
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(1, radius * 0.035);
  ctx.strokeRect(cx - rW / 2, cy + radius * 0.04, rW, rH);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(radius * 0.38)}px sans-serif`;
  ctx.fillText(initials, cx, cy + radius * 0.33);

  // Crown stars above shield
  const starCount = Math.min(3, Math.max(0, cfg.starsCount ?? 1));
  ctx.fillStyle = '#fde047';
  const starSpacing = radius * 0.34;
  for (let s = 0; s < starCount; s++) {
    const sx = cx + (s - (starCount - 1) / 2) * starSpacing;
    drawEmblemIcon(ctx, 'star', sx, cy - radius * 1.18, radius * 0.14, '#fde047', '#92400e');
  }
  ctx.restore();
}

export function createOrganizadaFlagTexture(club: Club, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  const orgName = getClubOrganizadaName(club);
  const primary = club.colors.primary || '#16a34a';
  const secondary = club.colors.secondary || '#f8fafc';
  const accent = club.colors.accent || '#fbbf24';

  // Bold diagonal background + stripes
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = secondary;
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  ctx.moveTo(w * 0.18, 0);
  ctx.lineTo(w * 0.42, 0);
  ctx.lineTo(w * 0.22, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w * 0.78, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w * 0.82, h);
  ctx.lineTo(w * 0.58, h);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Gold border frame
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  // Dark bottom ribbon for crisp organizada text
  ctx.fillStyle = 'rgba(6, 10, 16, 0.84)';
  ctx.fillRect(0, h * 0.7, w, h * 0.3);
  ctx.fillStyle = accent;
  ctx.fillRect(0, h * 0.7, w, 5);

  // Prominent Club Crest centered above ribbon
  drawClubCrestOnCanvas(ctx, club, w / 2, h * 0.37, 72);

  // Organizada Name
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  const orgFontSize = orgName.length > 19 ? 26 : orgName.length > 14 ? 30 : 35;
  ctx.font = `900 ${orgFontSize}px sans-serif`;
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 8;
  ctx.fillText(orgName, w / 2, h * 0.855);
  ctx.shadowBlur = 0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createOrganizadaBannerTexture(club: Club, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  const orgName = getClubOrganizadaName(club);
  const motto = getClubOrganizadaMotto(club);
  const primary = club.colors.primary || '#16a34a';
  const secondary = club.colors.secondary || '#f8fafc';
  const accent = club.colors.accent || '#fbbf24';

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, w, h);

  // Dynamic diagonal stripes
  ctx.fillStyle = secondary;
  ctx.globalAlpha = 0.28;
  for (let x = -h; x < w + h; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 42, 0);
    ctx.lineTo(x - 18, h);
    ctx.lineTo(x - 60, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Center dark banner band
  ctx.fillStyle = 'rgba(6, 10, 18, 0.72)';
  ctx.fillRect(0, 16, w, h - 32);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(0, 12, w, 6);
  ctx.fillRect(0, h - 18, w, 6);

  // Dual club crests flanking organizada name
  drawClubCrestOnCanvas(ctx, club, 108, h * 0.52, 54);
  drawClubCrestOnCanvas(ctx, club, w - 108, h * 0.52, 54);

  // Crisp Typography
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent === primary ? '#fde047' : '#ffffff';
  ctx.font = `900 ${orgName.length > 20 ? 48 : 58}px sans-serif`;
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 10;
  ctx.fillText(orgName, w / 2, h * 0.44);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#fde68a';
  ctx.font = '800 22px sans-serif';
  ctx.fillText(`★  ${motto}  ★`, w / 2, h * 0.76);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
