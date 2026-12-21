import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Box,
  Check,
  Globe,
  Image as ImageIcon,
  Layers,
  Move,
  Music,
  Palette,
  Plus,
  RefreshCw,
  Scissors,
  Search,
  Shield,
  Shirt,
  Shuffle,
  Sparkles,
  Tag,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  CLUBS,
  NATIONAL_TEAMS,
  ONLY_CLUBS,
  getCustomClubs,
  saveClubVisualCustomization,
} from '../data/brazilianFootball';
import {
  CLUB_SPONSOR_PRESETS,
  CLUB_THEME_PALETTES,
  COLLAR_OPTIONS,
  CREST_ICON_OPTIONS,
  CREST_POSITION_PRESETS,
  CREST_RIBBON_OPTIONS,
  ClubVisualOverrideRecord,
  FABRIC_OPTIONS,
  KIT_PATTERN_OPTIONS,
  KIT_SUPPLIER_OPTIONS,
  SHIELD_SHAPE_OPTIONS,
  buildOfficialClubCrestImageUrl,
  generateContrastAwayKit,
  generateThirdKit,
  getShieldPathString,
  resolveClubCrestConfig,
  resolveClubForKitChoice,
  resolveClubKitVariant,
  resolveCrestPlacement,
  resolveEffectiveClubCrestUrl,
} from '../data/customCrestKitUtils';
import { resolveLicensedKitMetadata } from '../data/licensedKitCatalog';
import { buildDefaultCustomClubAnthem } from '../data/clubCulture';
import {
  Club,
  CustomClubAnthem,
  CustomCrestConfig,
  CustomKitCollection,
  CustomKitVariant,
  KitChoice,
} from '../types/football';
import { ClubCrest } from './ClubCrest';
import { CustomClubAnthemEditor } from './CustomClubAnthemEditor';
import { Kit3DViewer } from './Kit3DViewer';
import { KitPreviewSvg } from './KitPreviewSvg';
import { cutoutCrestImage } from '../utils/crestBackgroundCutout';

interface ClubKitCrestEditorProps {
  initialClub?: Club | null;
  allowClubSwitch?: boolean;
  mode?: 'page' | 'modal';
  onOpenClubCreator?: () => void;
  onSave: (updatedClub: Club, record: ClubVisualOverrideRecord) => void;
  onClose: () => void;
}

type StudioSectionTab = 'crest' | 'kits' | 'brand';

function buildDraftFromClub(club: Club): {
  shortName: string;
  crest: CustomCrestConfig;
  kits: {
    home: CustomKitVariant;
    away: CustomKitVariant;
    third: CustomKitVariant;
    supplier: NonNullable<CustomKitCollection['supplier']>;
    mainSponsor: string;
  };
} {
  const licensed = resolveLicensedKitMetadata(club, undefined, 'home');
  return {
    shortName: club.shortName,
    crest: resolveClubCrestConfig(club),
    kits: {
      home: resolveClubKitVariant(club, 'home'),
      away: resolveClubKitVariant(club, 'away'),
      third: resolveClubKitVariant(club, 'third'),
      supplier: club.customKits?.supplier ?? licensed.supplier,
      mainSponsor:
        club.customKits?.mainSponsor !== undefined
          ? club.customKits.mainSponsor
          : licensed.mainSponsor || 'SEM PATROCÍNIO',
    },
  };
}

export const ClubKitCrestEditor: React.FC<ClubKitCrestEditorProps> = ({
  initialClub,
  allowClubSwitch = false,
  mode = 'modal',
  onOpenClubCreator,
  onSave,
  onClose,
}) => {
  const customClubs = useMemo(() => getCustomClubs(), []);
  const defaultTargetClub = useMemo(() => {
    if (initialClub) return initialClub;
    return customClubs[0] ?? ONLY_CLUBS[0] ?? CLUBS[0];
  }, [initialClub, customClubs]);

  const [selectedClubId, setSelectedClubId] = useState<string>(defaultTargetClub.id);
  const baseClub = useMemo(() => {
    if (initialClub && initialClub.id === selectedClubId) return initialClub;
    return CLUBS.find((c) => c.id === selectedClubId) ?? defaultTargetClub;
  }, [initialClub, selectedClubId, defaultTargetClub]);

  const initialDraft = useMemo(() => buildDraftFromClub(baseClub), [baseClub]);

  const [shortName, setShortName] = useState(initialDraft.shortName);
  const [crest, setCrest] = useState<CustomCrestConfig>(initialDraft.crest);
  const [homeKit, setHomeKit] = useState<CustomKitVariant>(initialDraft.kits.home);
  const [awayKit, setAwayKit] = useState<CustomKitVariant>(initialDraft.kits.away);
  const [thirdKit, setThirdKit] = useState<CustomKitVariant>(initialDraft.kits.third);
  const [supplier, setSupplier] = useState<NonNullable<CustomKitCollection['supplier']>>(
    initialDraft.kits.supplier
  );
  const [mainSponsor, setMainSponsor] = useState<string>(initialDraft.kits.mainSponsor);

  const [studioTab, setStudioTab] = useState<StudioSectionTab>('crest');
  const [crestTarget, setCrestTarget] = useState<'main' | 'third'>('main');
  const [crestEditorView, setCrestEditorView] = useState<'official' | 'custom'>(
    initialDraft.crest.mode === 'custom' && (baseClub.isCustomClub || baseClub.id.startsWith('custom_club_'))
      ? 'official'
      : initialDraft.crest.mode ?? 'official'
  );
  const [crestSearch, setCrestSearch] = useState('');
  const [crestRegionFilter, setCrestRegionFilter] = useState<
    'destaques' | 'brasil' | 'europa' | 'mundo' | 'selecoes'
  >('destaques');
  const [customCrestUrlInput, setCustomCrestUrlInput] = useState(
    initialDraft.crest.officialCrestUrl?.startsWith('http') ? initialDraft.crest.officialCrestUrl : ''
  );
  const [editingKit, setEditingKit] = useState<KitChoice>('home');
  const [previewMode, setPreviewMode] = useState<'2d' | '3d'>('2d');
  const [previewSide, setPreviewSide] = useState<'front' | 'back'>('front');
  const [previewGk, setPreviewGk] = useState(false);
  const [previewBackName, setPreviewBackName] = useState('CRAQUE');
  const [previewBackNumber, setPreviewBackNumber] = useState(10);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const [autoCutoutBg, setAutoCutoutBg] = useState(true);
  const [cutoutTolerance, setCutoutTolerance] = useState(40);
  const [cutoutInnerPockets, setCutoutInnerPockets] = useState(false);
  const [isCuttingBg, setIsCuttingBg] = useState(false);
  const [preCutoutCrestSource, setPreCutoutCrestSource] = useState<string | null>(null);
  const cutoutReqRef = useRef(0);
  const [customAnthem, setCustomAnthem] = useState<CustomClubAnthem>(
    () =>
      baseClub.customAnthem ??
      buildDefaultCustomClubAnthem({
        name: baseClub.name,
        shortName: baseClub.shortName,
        city: baseClub.city,
        stadium: baseClub.stadium,
      })
  );
  const [customAnthemEdited, setCustomAnthemEdited] = useState<boolean>(
    Boolean(baseClub.customAnthem)
  );
  const [anthemModalOpen, setAnthemModalOpen] = useState(false);

  useEffect(() => {
    const next = buildDraftFromClub(baseClub);
    setShortName(next.shortName);
    setCrest(next.crest);
    setCrestTarget('main');
    setCrestEditorView(next.crest.mode === 'custom' && !(baseClub.isCustomClub || baseClub.id.startsWith('custom_club_')) ? 'custom' : 'official');
    setCustomCrestUrlInput(
      next.crest.officialCrestUrl?.startsWith('http') ? next.crest.officialCrestUrl : ''
    );
    setHomeKit(next.kits.home);
    setAwayKit(next.kits.away);
    setThirdKit(next.kits.third);
    setSupplier(next.kits.supplier);
    setMainSponsor(next.kits.mainSponsor);
    setCustomAnthem(
      baseClub.customAnthem ??
        buildDefaultCustomClubAnthem({
          name: baseClub.name,
          shortName: baseClub.shortName,
          city: baseClub.city,
          stadium: baseClub.stadium,
        })
    );
    setCustomAnthemEdited(Boolean(baseClub.customAnthem));
    setPreCutoutCrestSource(null);
    setIsCuttingBg(false);
    cutoutReqRef.current += 1;
    setSavedFeedback(null);
  }, [baseClub]);

  const realCrestCatalog = useMemo(() => {
    return CLUBS.filter((c) => !c.isCustomClub && !c.id.startsWith('custom_club_'));
  }, []);

  const filteredOfficialCrests = useMemo(() => {
    const q = crestSearch.trim().toLowerCase();
    const featuredIds = new Set([
      'flamengo', 'palmeiras', 'corinthians', 'saopaulo', 'botafogo', 'fluminense',
      'vasco', 'santos', 'gremio', 'internacional', 'atleticomg', 'cruzeiro',
      'bahia', 'fortaleza', 'athleticopr', 'bragantino',
      'realmadrid', 'barcelona', 'atleticomadrid', 'psg', 'arsenal', 'liverpool',
      'mancity', 'manutd', 'chelsea', 'bayern', 'dortmund', 'intermilan',
      'acmilan', 'juventus', 'benfica', 'porto', 'ajax',
      'bocajuniors', 'riverplate', 'intermiami', 'alnassr',
      'sel_bra', 'sel_arg', 'sel_fra', 'sel_esp', 'sel_eng', 'sel_por', 'sel_ger', 'sel_ita',
    ]);

    const matched = realCrestCatalog.filter((c) => {
      if (q) {
        return (
          c.name.toLowerCase().includes(q) ||
          c.shortName.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          (c.countryName || '').toLowerCase().includes(q)
        );
      }
      if (crestRegionFilter === 'destaques') return featuredIds.has(c.id);
      if (crestRegionFilter === 'brasil') return !c.isWorldClub && !c.isNationalTeam;
      if (crestRegionFilter === 'europa') return Boolean(c.isWorldClub && c.continent === 'Europa');
      if (crestRegionFilter === 'mundo') {
        return Boolean(c.isWorldClub && c.continent !== 'Europa' && !c.isNationalTeam);
      }
      if (crestRegionFilter === 'selecoes') return Boolean(c.isNationalTeam);
      return true;
    });
    return matched.slice(0, 60);
  }, [realCrestCatalog, crestSearch, crestRegionFilter]);

  const isCustomClub = Boolean(baseClub.isCustomClub || baseClub.id.startsWith('custom_club_'));

  const activeCrest: CustomCrestConfig =
    crestTarget === 'third' ? thirdKit.customCrest ?? crest : crest;

  const updateActiveCrest = (
    updater: (prev: CustomCrestConfig) => CustomCrestConfig
  ) => {
    if (crestTarget === 'third') {
      setThirdKit((prev) => ({
        ...prev,
        customCrest: updater(prev.customCrest ?? crest),
      }));
    } else {
      setCrest(updater);
    }
  };

  const handleSelectCrestTarget = (nextTarget: 'main' | 'third') => {
    setCrestTarget(nextTarget);
    setPreCutoutCrestSource(null);
    setIsCuttingBg(false);
    cutoutReqRef.current += 1;
    if (nextTarget === 'third') {
      setEditingKit('third');
      setPreviewGk(false);
      const seeded: CustomCrestConfig = thirdKit.customCrest
        ? { ...thirdKit.customCrest }
        : {
            ...crest,
            officialSourceClubId:
              crest.officialSourceClubId ?? (!isCustomClub ? baseClub.id : undefined),
            officialSourceClubName:
              crest.officialSourceClubName ?? (!isCustomClub ? baseClub.name : undefined),
          };
      if (!thirdKit.customCrest) {
        setThirdKit((prev) => ({ ...prev, customCrest: seeded }));
      }
      setCrestEditorView(seeded.mode === 'custom' ? 'custom' : 'official');
      setCustomCrestUrlInput(
        seeded.officialCrestUrl?.startsWith('http') ? seeded.officialCrestUrl : ''
      );
    } else {
      const recognizedOfficial =
        !isCustomClub && !crest.officialSourceClubId && crest.mode !== 'custom';
      if (recognizedOfficial) {
        setCrest((prev) => ({
          ...prev,
          mode: 'official',
          officialSourceClubId: baseClub.id,
          officialSourceClubName: baseClub.name,
          officialCrestUrl:
            prev.officialCrestUrl || buildOfficialClubCrestImageUrl(baseClub.id, baseClub.name),
        }));
      }
      setCrestEditorView(crest.mode === 'custom' ? 'custom' : 'official');
      setCustomCrestUrlInput(
        crest.officialCrestUrl?.startsWith('http') ? crest.officialCrestUrl : ''
      );
    }
  };

  const resolveCurrentCutoutSource = (): string | null => {
    if (preCutoutCrestSource) return preCutoutCrestSource;
    if (activeCrest.officialCrestUrl) return activeCrest.officialCrestUrl;
    if (activeCrest.officialSourceClubId) {
      return buildOfficialClubCrestImageUrl(
        activeCrest.officialSourceClubId,
        activeCrest.officialSourceClubName || baseClub.name
      );
    }
    if (!isCustomClub) {
      return buildOfficialClubCrestImageUrl(baseClub.id, baseClub.name);
    }
    return null;
  };

  const runCrestCutout = async (
    sourceUrl: string,
    options?: {
      tolerance?: number;
      removeInnerPockets?: boolean;
      preserveOfficialId?: string;
      preserveOfficialName?: string;
      onlyReplaceIfOpaque?: boolean;
      silentIfAlreadyTransparent?: boolean;
      targetScope?: 'main' | 'third';
    }
  ) => {
    const reqId = ++cutoutReqRef.current;
    const scope = options?.targetScope ?? crestTarget;
    const tol = options?.tolerance ?? cutoutTolerance;
    const inner = options?.removeInnerPockets ?? cutoutInnerPockets;
    setIsCuttingBg(true);
    try {
      const res = await cutoutCrestImage(sourceUrl, {
        tolerance: tol,
        removeInnerPockets: inner,
        maxSize: 384,
      });
      if (cutoutReqRef.current !== reqId) return;
      if (options?.onlyReplaceIfOpaque && !res.hadOpaqueBackground) {
        if (!options?.silentIfAlreadyTransparent) {
          setSavedFeedback('Este símbolo já possui fundo transparente!');
        }
        return;
      }

      setPreCutoutCrestSource(sourceUrl);
      const applyUpdater = (prev: CustomCrestConfig): CustomCrestConfig => ({
        ...prev,
        mode: 'official',
        officialSourceClubId:
          options?.preserveOfficialId !== undefined
            ? options.preserveOfficialId || undefined
            : prev.officialSourceClubId,
        officialSourceClubName:
          options?.preserveOfficialName !== undefined
            ? options.preserveOfficialName
            : prev.officialSourceClubName ?? baseClub.name,
        officialCrestUrl: res.dataUrl,
      });
      if (scope === 'third') {
        setThirdKit((prev) => ({
          ...prev,
          customCrest: applyUpdater(prev.customCrest ?? crest),
        }));
      } else {
        setCrest(applyUpdater);
      }

      if (res.hadOpaqueBackground) {
        setSavedFeedback(
          scope === 'third'
            ? 'Fundo recortado e símbolo aplicado só no 3º uniforme!'
            : 'Fundo recortado automaticamente e símbolo aplicado sem caixa!'
        );
      } else if (!options?.silentIfAlreadyTransparent) {
        setSavedFeedback(
          scope === 'third'
            ? 'Símbolo ajustado com fundo transparente no 3º uniforme!'
            : 'Margens ajustadas e símbolo aplicado sem fundo!'
        );
      }
    } catch {
      if (cutoutReqRef.current !== reqId) return;
      if (!options?.silentIfAlreadyTransparent) {
        if (options?.preserveOfficialId === '') {
          // Fallback to setting raw external URL if proxy or CORS prevents pixel cutout
          const fallbackUpdater = (prev: CustomCrestConfig): CustomCrestConfig => ({
            ...prev,
            mode: 'official',
            officialSourceClubId: undefined,
            officialSourceClubName: baseClub.name,
            officialCrestUrl: sourceUrl,
          });
          if (scope === 'third') {
            setThirdKit((prev) => ({
              ...prev,
              customCrest: fallbackUpdater(prev.customCrest ?? crest),
            }));
          } else {
            setCrest(fallbackUpdater);
          }
        }
        setSavedFeedback(
          'Não foi possível recortar esta imagem automaticamente. Tente enviar o arquivo ou ajustar a URL.'
        );
      }
    } finally {
      if (cutoutReqRef.current === reqId) {
        setIsCuttingBg(false);
      }
    }
  };

  const applyCatalogCrestWithOptionalCutout = (srcClub: Club) => {
    const imgUrl = buildOfficialClubCrestImageUrl(srcClub.id, srcClub.name);
    setPreCutoutCrestSource(null);
    updateActiveCrest((prev) => ({
      ...prev,
      mode: 'official',
      officialSourceClubId: srcClub.id,
      officialSourceClubName: srcClub.name,
      officialCrestUrl: imgUrl,
    }));
    setCustomCrestUrlInput('');
    setSavedFeedback(null);
    if (autoCutoutBg) {
      void runCrestCutout(imgUrl, {
        preserveOfficialId: srcClub.id,
        preserveOfficialName: srcClub.name,
        onlyReplaceIfOpaque: true,
        silentIfAlreadyTransparent: true,
      });
    }
  };

  const applyExternalCrestWithOptionalCutout = (sourceUrl: string) => {
    if (!autoCutoutBg) {
      setPreCutoutCrestSource(null);
      updateActiveCrest((prev) => ({
        ...prev,
        mode: 'official',
        officialSourceClubId: undefined,
        officialSourceClubName: baseClub.name,
        officialCrestUrl: sourceUrl,
      }));
      setSavedFeedback(
        crestTarget === 'third'
          ? 'Símbolo aplicado só no 3º uniforme.'
          : 'Símbolo aplicado como escudo do clube.'
      );
      return;
    }

    void runCrestCutout(sourceUrl, {
      preserveOfficialId: '',
      preserveOfficialName: baseClub.name,
    });
  };

  const selectedOfficialClub = useMemo(() => {
    const resolvedId =
      activeCrest.officialSourceClubId ??
      (!isCustomClub && activeCrest.mode !== 'custom' ? baseClub.id : undefined);
    if (!resolvedId) return null;
    return realCrestCatalog.find((c) => c.id === resolvedId) ?? null;
  }, [activeCrest.officialSourceClubId, activeCrest.mode, baseClub.id, isCustomClub, realCrestCatalog]);

  const activeKitDraft =
    editingKit === 'home' ? homeKit : editingKit === 'away' ? awayKit : thirdKit;

  const setActiveKitDraft = (updater: (prev: CustomKitVariant) => CustomKitVariant) => {
    if (editingKit === 'home') setHomeKit(updater);
    else if (editingKit === 'away') setAwayKit(updater);
    else setThirdKit(updater);
  };

  const previewClub = useMemo<Club>(() => {
    const safeShort = shortName.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 4) || baseClub.shortName;
    const customKits: CustomKitCollection = {
      home: homeKit,
      away: awayKit,
      third: thirdKit,
      supplier,
      mainSponsor: mainSponsor.trim() || 'SEM PATROCÍNIO',
    };
    const nextColors = {
      primary: homeKit.primary,
      secondary: homeKit.secondary,
      accent: homeKit.accent,
      shorts: homeKit.shorts,
      socks: homeKit.socks,
      pattern: homeKit.pattern,
      gkColor: homeKit.gkColor,
    };
    return {
      ...baseClub,
      shortName: safeShort,
      shieldShape: crest.shape,
      colors: nextColors,
      customCrest: crest,
      customKits,
      crestUrl: resolveEffectiveClubCrestUrl({
        id: baseClub.id,
        name: baseClub.name,
        shortName: safeShort,
        isCustomClub: baseClub.isCustomClub,
        colors: nextColors,
        shieldShape: crest.shape,
        customCrest: crest,
        crestUrl: baseClub.crestUrl,
      }),
      kitHomeUrl: '',
      kitAwayUrl: '',
    };
  }, [baseClub, shortName, crest, homeKit, awayKit, thirdKit, supplier, mainSponsor]);

  const handleRandomize = () => {
    const pal = CLUB_THEME_PALETTES[Math.floor(Math.random() * CLUB_THEME_PALETTES.length)];
    const shape = SHIELD_SHAPE_OPTIONS[Math.floor(Math.random() * SHIELD_SHAPE_OPTIONS.length)].id;
    const crestPat = KIT_PATTERN_OPTIONS[Math.floor(Math.random() * KIT_PATTERN_OPTIONS.length)].id;
    const kitPat = KIT_PATTERN_OPTIONS[Math.floor(Math.random() * KIT_PATTERN_OPTIONS.length)].id;
    const icon = CREST_ICON_OPTIONS[Math.floor(Math.random() * CREST_ICON_OPTIONS.length)].id;
    const stars = (Math.floor(Math.random() * 4)) as CustomCrestConfig['starsCount'];
    const sup = KIT_SUPPLIER_OPTIONS[Math.floor(Math.random() * KIT_SUPPLIER_OPTIONS.length)].id;
    const collar = COLLAR_OPTIONS[Math.floor(Math.random() * COLLAR_OPTIONS.length)].id;

    const nextHome: CustomKitVariant = {
      ...pal.colors,
      pattern: kitPat,
      collar,
      shoulderStripes: sup === 'adidas',
      fabricPreset: 'aero_jacquard',
    };

    if (activeCrest.mode === 'official' || crestEditorView === 'official') {
      const randomSource =
        realCrestCatalog[Math.floor(Math.random() * Math.min(realCrestCatalog.length, 48))];
      const chosen =
        baseClub.isCustomClub || baseClub.id.startsWith('custom_club_') || crestTarget === 'third'
          ? randomSource
          : baseClub;
      if (chosen) {
        updateActiveCrest((prev) => ({
          ...prev,
          mode: 'official',
          officialSourceClubId: chosen.id,
          officialSourceClubName: chosen.name,
          officialCrestUrl: buildOfficialClubCrestImageUrl(chosen.id, chosen.name),
        }));
      }
    } else {
      updateActiveCrest((prev) => ({
        ...prev,
        mode: 'custom',
        shape,
        pattern: crestPat,
        primaryColor: pal.colors.primary,
        secondaryColor: pal.colors.secondary,
        accentColor: pal.colors.accent,
        icon,
        starsCount: stars,
      }));
    }
    setHomeKit(nextHome);
    setAwayKit(generateContrastAwayKit(nextHome));
    setThirdKit((prev) => ({
      ...generateThirdKit(nextHome),
      customCrest: prev.customCrest,
    }));
    setSupplier(sup);
    setSavedFeedback(null);
  };

  const handleAutoContrastSecondThird = () => {
    setAwayKit(generateContrastAwayKit(homeKit));
    setThirdKit((prev) => ({
      ...generateThirdKit(homeKit),
      customCrest: prev.customCrest,
    }));
    setSavedFeedback('Reserva e 3º uniforme atualizados com contraste automático.');
  };

  const handleSave = () => {
    const safeShort = shortName.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 4) || baseClub.shortName;
    const record: ClubVisualOverrideRecord = {
      shortName: safeShort,
      shieldShape: crest.shape,
      colors: {
        primary: homeKit.primary,
        secondary: homeKit.secondary,
        accent: homeKit.accent,
        shorts: homeKit.shorts,
        socks: homeKit.socks,
        pattern: homeKit.pattern,
        gkColor: homeKit.gkColor,
      },
      customCrest: crest,
      customKits: {
        home: homeKit,
        away: awayKit,
        third: thirdKit,
        supplier,
        mainSponsor: mainSponsor.trim() || 'SEM PATROCÍNIO',
      },
      customAnthem:
        customAnthemEdited || baseClub.isCustomClub || baseClub.id.startsWith('custom_club_')
          ? customAnthem
          : baseClub.customAnthem,
    };
    const saved =
      baseClub.id === 'custom_club_preview'
        ? { ...previewClub, customAnthem: record.customAnthem }
        : saveClubVisualCustomization(baseClub.id, record) ?? previewClub;
    setSavedFeedback('Escudo, uniformes e hino salvos com sucesso para partidas 3D e carreira.');
    onSave(saved, record);
  };

  const innerContent = (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111b22] hover:bg-[#192833] border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            {mode === 'page' ? <ArrowLeft className="w-4 h-4" /> : <X className="w-4 h-4" />}
            {mode === 'page' ? 'Voltar ao Menu' : 'Fechar'}
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-bold text-amber-300 uppercase tracking-wider">
              <span>Estúdio Visual · Mundial 26</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400">
                {isCustomClub ? 'Clube Criado' : 'Personalização Oficial'}
              </span>
            </div>
            <h1 className="font-display font-extrabold text-xl sm:text-2xl text-white truncate">
              Editor de Uniformes e Escudos · {baseClub.name}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {allowClubSwitch && (
            <select
              aria-label="Selecionar clube para personalizar"
              value={baseClub.id}
              onChange={(e) => setSelectedClubId(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0d1519] border border-emerald-500/40 text-xs font-bold text-white max-w-[230px] focus:outline-none focus:border-emerald-400"
            >
              {customClubs.length > 0 && (
                <optgroup label="Clubes Criados por Você">
                  {customClubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      ★ {c.name} ({c.shortName})
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Clubes do Brasil & Mundo">
                {ONLY_CLUBS.filter((c) => !c.isCustomClub && !c.id.startsWith('custom_club_')).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.countryName ?? c.state})
                  </option>
                ))}
              </optgroup>
              <optgroup label="Seleções Mundiais">
                {NATIONAL_TEAMS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.shortName})
                  </option>
                ))}
              </optgroup>
            </select>
          )}

          {onOpenClubCreator && (
            <button
              type="button"
              onClick={onOpenClubCreator}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/45 text-amber-200 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Criar Novo Clube
            </button>
          )}

          <button
            type="button"
            onClick={handleRandomize}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111b22] hover:bg-[#192833] border border-white/15 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Shuffle className="w-3.5 h-3.5 text-amber-300" />
            Aleatorizar
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            <Check className="w-4 h-4" />
            Salvar Visual
          </button>
        </div>
      </div>

      {savedFeedback && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-xs font-semibold text-emerald-200 flex items-center justify-between gap-2">
          <span>{savedFeedback}</span>
          <button
            type="button"
            onClick={() => setSavedFeedback(null)}
            className="text-emerald-300 hover:text-white cursor-pointer"
            aria-label="Dispensar aviso"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main 12-Col Studio Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Spotlight Preview Stage */}
        <div className="lg:col-span-5 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#070b0e] border border-white/10">
              <button
                type="button"
                onClick={() => setPreviewMode('2d')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  previewMode === '2d'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Layers className="w-3 h-3" />
                Vista 2D
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('3d')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  previewMode === '3d'
                    ? 'bg-sky-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Box className="w-3 h-3" />
                Modo 3D
              </button>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#070b0e] border border-white/10">
              {(['home', 'away', 'third'] as KitChoice[]).map((kc) => (
                <button
                  key={kc}
                  type="button"
                  onClick={() => {
                    setEditingKit(kc);
                    setPreviewGk(false);
                    if (kc !== 'third' && crestTarget === 'third') {
                      handleSelectCrestTarget('main');
                    }
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                    editingKit === kc && !previewGk
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {kc === 'home' ? '1º Tit.' : kc === 'away' ? '2º Res.' : '3º Alt.'}
                </button>
              ))}
            </div>
          </div>

          {/* Spotlight Stage */}
          <div
            className="rounded-xl border border-white/10 p-4 sm:p-5 flex flex-col items-center gap-4"
            style={{
              background:
                'radial-gradient(circle at 50% 35%, rgba(16, 185, 129, 0.14), rgba(7, 11, 14, 0.96) 72%)',
            }}
          >
            {previewMode === '3d' ? (
              <Kit3DViewer
                club={previewClub}
                kitChoice={editingKit}
                goalkeeperMode={previewGk}
                backName={previewBackName}
                backNumber={previewBackNumber}
                viewSide={previewSide}
              />
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-6 w-full">
                <div className="flex flex-col items-center gap-2">
                  <ClubCrest
                    club={resolveClubForKitChoice(previewClub, editingKit)}
                    size={116}
                  />
                  <span className="text-[11px] font-bold text-slate-300 text-center">
                    {editingKit === 'third' && thirdKit.customCrest
                      ? 'Símbolo Exclusivo (3º Alt.)'
                      : `Escudo (${previewClub.shortName})`}
                  </span>
                </div>

                <div className="flex flex-col items-center gap-2">
                  <KitPreviewSvg
                    club={previewClub}
                    kitChoice={editingKit}
                    size="xl"
                    viewSide={previewSide}
                    goalkeeperMode={previewGk}
                    backName={previewBackName}
                    backNumber={previewBackNumber}
                    interactiveCrestDrag={previewSide === 'front'}
                    onCrestPositionChange={({ x, y }) => {
                      if (editingKit === 'third' && (crestTarget === 'third' || thirdKit.customCrest)) {
                        setThirdKit((prev) => ({
                          ...prev,
                          customCrest: {
                            ...(prev.customCrest ?? crest),
                            crestPosX: x,
                            crestPosY: y,
                          },
                        }));
                      } else {
                        setCrest((prev) => ({
                          ...prev,
                          crestPosX: x,
                          crestPosY: y,
                        }));
                      }
                    }}
                  />
                  <span className="text-[11px] font-bold text-slate-300">
                    {previewGk
                      ? 'Uniforme de Goleiro'
                      : editingKit === 'home'
                      ? 'Manto Titular (1)'
                      : editingKit === 'away'
                      ? 'Manto Reserva (2)'
                      : 'Manto Alternativo (3)'}{' '}
                    · {previewSide === 'front' ? 'Frente' : 'Costas'}
                  </span>
                  {previewSide === 'front' && (
                    <span className="text-[10px] font-semibold text-amber-300 flex items-center gap-1">
                      <Move className="w-3 h-3" />
                      Arraste ou clique na camisa para posicionar o símbolo
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Stage Camera / GK Toggle Controls */}
            <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#070b0e] border border-white/10">
                <button
                  type="button"
                  onClick={() => setPreviewSide('front')}
                  className={`px-3 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    previewSide === 'front'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Frente
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewSide('back')}
                  className={`px-3 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    previewSide === 'back'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Costas (#{previewBackNumber})
                </button>
              </div>

              <button
                type="button"
                onClick={() => setPreviewGk((v) => !v)}
                className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  previewGk
                    ? 'bg-sky-400 text-slate-950 border-sky-300'
                    : 'bg-[#070b0e] text-slate-300 border-white/15 hover:border-white/30'
                }`}
              >
                {previewGk ? 'Visualizando: Goleiro' : 'Ver Goleiro'}
              </button>
            </div>

            {previewSide === 'back' && (
              <div className="w-full grid grid-cols-3 gap-2 pt-1">
                <input
                  value={previewBackName}
                  onChange={(e) => setPreviewBackName(e.target.value.toUpperCase().slice(0, 12))}
                  placeholder="Nome nas costas"
                  className="col-span-2 px-2.5 py-1.5 rounded bg-[#070b0e] border border-white/15 text-xs text-white font-bold uppercase focus:outline-none focus:border-emerald-400"
                />
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={previewBackNumber}
                  onChange={(e) =>
                    setPreviewBackNumber(Math.max(1, Math.min(99, Number(e.target.value) || 10)))
                  }
                  className="px-2.5 py-1.5 rounded bg-[#070b0e] border border-white/15 text-xs font-mono-tabular font-bold text-amber-300 focus:outline-none focus:border-emerald-400"
                />
              </div>
            )}
          </div>

          {/* Full Identity Strip: Crest + Kit 1 + Kit 2 + Kit 3 */}
          <div className="grid grid-cols-4 gap-2 p-2.5 rounded-lg bg-[#080e11] border border-white/10">
            <button
              type="button"
              onClick={() => {
                setStudioTab('crest');
                handleSelectCrestTarget('main');
                if (editingKit === 'third') setEditingKit('home');
              }}
              className={`flex flex-col items-center justify-center py-2 rounded border transition-colors cursor-pointer ${
                studioTab === 'crest' && crestTarget === 'main'
                  ? 'bg-amber-400/15 border-amber-400/50'
                  : 'bg-white/[0.03] border-transparent hover:border-white/15'
              }`}
            >
              <ClubCrest club={previewClub} size={42} />
              <span className="text-[10px] font-semibold text-slate-300 mt-1.5">Escudo</span>
            </button>
            {(['home', 'away', 'third'] as KitChoice[]).map((kc) => (
              <button
                key={kc}
                type="button"
                onClick={() => {
                  setEditingKit(kc);
                  setPreviewGk(false);
                  setStudioTab('kits');
                  if (kc !== 'third' && crestTarget === 'third') {
                    handleSelectCrestTarget('main');
                  }
                }}
                className={`flex flex-col items-center justify-center py-2 rounded border transition-colors cursor-pointer ${
                  editingKit === kc && studioTab === 'kits'
                    ? 'bg-emerald-500/15 border-emerald-400/50'
                    : 'bg-white/[0.03] border-transparent hover:border-white/15'
                }`}
              >
                <KitPreviewSvg club={previewClub} kitChoice={kc} size="sm" />
                <span className="text-[10px] font-semibold text-slate-300 mt-1">
                  {kc === 'home' ? 'Titular' : kc === 'away' ? 'Reserva' : '3º Alt.'}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Right Controls Column */}
        <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-5">
          {/* Studio Tab Switcher */}
          <div className="flex items-center gap-1.5 p-1 rounded-lg bg-[#070b0e] border border-white/10">
            <button
              type="button"
              onClick={() => {
                setStudioTab('crest');
                handleSelectCrestTarget('main');
                if (editingKit === 'third') setEditingKit('home');
              }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                studioTab === 'crest'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              Editor de Escudo
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('kits')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                studioTab === 'kits'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Shirt className="w-3.5 h-3.5" />
              Editor de Uniformes (3 Mantos)
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('brand')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                studioTab === 'brand'
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              Patrocínio &amp; Marca
            </button>
          </div>

          {studioTab === 'crest' && (
            <div className="space-y-4">
              {/* Target Selector: Main Crest vs 3rd-Kit Exclusive Symbol */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#070b0e] border border-white/10">
                <button
                  type="button"
                  onClick={() => handleSelectCrestTarget('main')}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    crestTarget === 'main'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  Escudo Principal (1º e 2º)
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectCrestTarget('third')}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    crestTarget === 'third'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Símbolo Só do 3º Uniforme
                </button>
              </div>

              {crestTarget === 'third' && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-400/35">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-emerald-300">
                      Modo Exclusivo: Símbolo Só do 3º Uniforme
                    </div>
                    <div className="text-[11px] text-slate-300">
                      Este símbolo aparece apenas na 3ª camisa alternativa. O escudo principal do clube continua intacto no 1º e 2º uniformes.
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSelectCrestTarget('main')}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-[11px] font-bold text-amber-200 cursor-pointer whitespace-nowrap"
                    >
                      Voltar p/ Escudo Principal
                    </button>
                    {thirdKit.customCrest && (
                      <button
                        type="button"
                        onClick={() => {
                          setThirdKit((prev) => ({ ...prev, customCrest: undefined }));
                          handleSelectCrestTarget('main');
                          setSavedFeedback('3º uniforme voltou a usar o escudo principal do clube.');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#080e11] hover:bg-[#111c22] border border-white/15 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap"
                      >
                        Usar Símbolo Padrão
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Switcher: Real Internet Crests vs Custom Drawn Shield */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#070b0e] border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setCrestEditorView('official');
                    if (!isCustomClub && !activeCrest.officialSourceClubId && !activeCrest.officialCrestUrl) {
                      updateActiveCrest((prev) => ({
                        ...prev,
                        mode: 'official',
                        officialSourceClubId: baseClub.id,
                        officialSourceClubName: baseClub.name,
                        officialCrestUrl: buildOfficialClubCrestImageUrl(baseClub.id, baseClub.name),
                      }));
                    } else if (activeCrest.officialSourceClubId || activeCrest.officialCrestUrl) {
                      updateActiveCrest((prev) => ({ ...prev, mode: 'official' }));
                    }
                  }}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    crestEditorView === 'official'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  Símbolos Atuais (Internet)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCrestEditorView('custom');
                    updateActiveCrest((prev) => ({ ...prev, mode: 'custom' }));
                  }}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    crestEditorView === 'custom'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  Desenhar Símbolo Próprio
                </button>
              </div>

              {crestEditorView === 'official' ? (
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[#080e11] border border-emerald-500/30">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        Escudos Oficiais da Internet ({realCrestCatalog.length} clubes e seleções)
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {crestTarget === 'third'
                          ? 'Escolha um símbolo da internet ou envie uma imagem para estampar só no 3º uniforme.'
                          : 'Escolha qualquer escudo oficial real carregado da internet para estampar no clube e na camisa.'}
                      </div>
                    </div>

                    {!isCustomClub && activeCrest.officialSourceClubId !== baseClub.id && (
                      <button
                        type="button"
                        onClick={() => applyCatalogCrestWithOptionalCutout(baseClub)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-[11px] font-bold text-emerald-200 cursor-pointer whitespace-nowrap"
                      >
                        Restaurar Original ({baseClub.shortName})
                      </button>
                    )}
                  </div>

                  {/* Search & Region Filter */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        value={crestSearch}
                        onChange={(e) => setCrestSearch(e.target.value)}
                        placeholder="Buscar escudo real (ex: Flamengo, Palmeiras, Brasil...)"
                        className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#070b0e] border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(
                        [
                          ['destaques', 'Destaques'],
                          ['brasil', 'Brasil'],
                          ['europa', 'Europa'],
                          ['mundo', 'Mundo'],
                          ['selecoes', 'Seleções'],
                        ] as const
                      ).map(([regId, label]) => (
                        <button
                          key={regId}
                          type="button"
                          onClick={() => setCrestRegionFilter(regId)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                            crestRegionFilter === regId && !crestSearch.trim()
                              ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                              : 'bg-[#080e11] text-slate-300 border-white/10 hover:border-white/25'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Real Internet Crests Grid */}
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 max-h-[320px] overflow-y-auto pr-1">
                    {filteredOfficialCrests.map((srcClub) => {
                      const effectiveSourceId =
                        activeCrest.officialSourceClubId ??
                        (!isCustomClub && activeCrest.mode !== 'custom' ? baseClub.id : undefined);
                      const isSelected =
                        activeCrest.mode !== 'custom' && effectiveSourceId === srcClub.id;
                      const previewSource: Club = {
                        ...srcClub,
                        customCrest: undefined,
                      };
                      return (
                        <button
                          key={srcClub.id}
                          type="button"
                          onClick={() => applyCatalogCrestWithOptionalCutout(srcClub)}
                          className={`flex flex-col items-center gap-1.5 p-2.5 rounded-lg border text-center cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-emerald-500/20 border-emerald-400 text-white'
                              : 'bg-[#080e11] border-white/10 text-slate-300 hover:border-white/30 hover:bg-[#0f191f]'
                          }`}
                        >
                          <ClubCrest club={previewSource} size={40} />
                          <div className="w-full min-w-0">
                            <div className="text-[11px] font-bold text-white truncate">
                              {srcClub.name}
                            </div>
                            <div className="text-[10px] font-mono-tabular text-slate-400">
                              {srcClub.shortName}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                    {filteredOfficialCrests.length === 0 && (
                      <div className="col-span-full py-8 text-center text-xs text-slate-400">
                        Nenhum escudo encontrado para &ldquo;{crestSearch}&rdquo;.
                      </div>
                    )}
                  </div>

                  {selectedOfficialClub && (
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#080e11] border border-white/10">
                      <span className="text-[11px] text-slate-300">
                        {crestTarget === 'third' ? 'Símbolo do 3º uniforme:' : 'Escudo selecionado:'}{' '}
                        <strong className="text-white">{selectedOfficialClub.name}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (crestTarget === 'third') {
                            setThirdKit((prev) => ({
                              ...prev,
                              ...selectedOfficialClub.colors,
                            }));
                            setSavedFeedback(
                              `Cores de ${selectedOfficialClub.name} aplicadas só no 3º uniforme!`
                            );
                          } else {
                            setHomeKit((prev) => ({
                              ...prev,
                              ...selectedOfficialClub.colors,
                            }));
                            setAwayKit(
                              generateContrastAwayKit({
                                ...homeKit,
                                ...selectedOfficialClub.colors,
                              })
                            );
                            setThirdKit((prev) => ({
                              ...generateThirdKit({
                                ...homeKit,
                                ...selectedOfficialClub.colors,
                              }),
                              customCrest: prev.customCrest,
                            }));
                            setSavedFeedback(
                              `Cores oficiais de ${selectedOfficialClub.name} aplicadas aos uniformes!`
                            );
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-[11px] font-bold text-amber-200 cursor-pointer whitespace-nowrap"
                      >
                        {crestTarget === 'third'
                          ? `Aplicar Cores de ${selectedOfficialClub.shortName} no 3º Uniforme`
                          : `Aplicar Cores de ${selectedOfficialClub.shortName} no Uniforme`}
                      </button>
                    </div>
                  )}

                  {/* Custom Image URL or Local File Upload + Background Cutout */}
                  <div className="p-3 rounded-lg bg-[#080e11] border border-white/10 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                        Link Direto ou Foto/PNG do Dispositivo
                      </div>
                      <button
                        type="button"
                        onClick={() => setAutoCutoutBg((v) => !v)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                          autoCutoutBg
                            ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                            : 'bg-[#070b0e] border-white/15 text-slate-400 hover:text-white'
                        }`}
                      >
                        <Scissors className="w-3 h-3" />
                        Recorte Automático: {autoCutoutBg ? 'Ativo' : 'Desligado'}
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <input
                        value={customCrestUrlInput}
                        onChange={(e) => setCustomCrestUrlInput(e.target.value)}
                        placeholder="https://.../escudo.png"
                        className="flex-1 min-w-[190px] px-3 py-1.5 rounded-lg bg-[#070b0e] border border-white/15 text-xs text-white focus:outline-none focus:border-sky-400"
                      />
                      <button
                        type="button"
                        disabled={isCuttingBg}
                        onClick={() => {
                          const trimmed = customCrestUrlInput.trim();
                          if (!trimmed) return;
                          applyExternalCrestWithOptionalCutout(trimmed);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:opacity-55 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap"
                      >
                        {isCuttingBg ? 'Recortando...' : 'Aplicar URL'}
                      </button>
                      <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111b22] hover:bg-[#192833] border border-white/15 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap">
                        <Upload className="w-3.5 h-3.5 text-emerald-400" />
                        {isCuttingBg ? 'Processando...' : 'Enviar Arquivo'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          className="hidden"
                          disabled={isCuttingBg}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            if (file.size > 4 * 1024 * 1024) {
                              setSavedFeedback('Arquivo muito grande (máximo 4 MB).');
                              return;
                            }
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === 'string') {
                                applyExternalCrestWithOptionalCutout(reader.result);
                              }
                            };
                            reader.readAsDataURL(file);
                          }}
                        />
                      </label>
                    </div>

                    {/* Recorte de Fundo Panel */}
                    <div className="pt-2.5 border-t border-white/10 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                          <Scissors className="w-3.5 h-3.5" />
                          Recorte de Fundo do Símbolo
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {preCutoutCrestSource && (
                            <button
                              type="button"
                              onClick={() => {
                                cutoutReqRef.current += 1;
                                const restored = preCutoutCrestSource;
                                setPreCutoutCrestSource(null);
                                updateActiveCrest((prev) => ({
                                  ...prev,
                                  mode: 'official',
                                  officialCrestUrl: restored,
                                }));
                                setSavedFeedback('Recorte revertido para a imagem original.');
                              }}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-[11px] font-bold text-slate-300 cursor-pointer"
                            >
                              <Undo2 className="w-3 h-3" />
                              Reverter Original
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isCuttingBg}
                            onClick={() => {
                              const src = resolveCurrentCutoutSource();
                              if (!src) {
                                setSavedFeedback('Selecione ou envie um símbolo primeiro para recortar.');
                                return;
                              }
                              void runCrestCutout(src, {
                                preserveOfficialId: activeCrest.officialSourceClubId ?? '',
                                preserveOfficialName:
                                  activeCrest.officialSourceClubName ?? baseClub.name,
                              });
                            }}
                            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-55 text-slate-950 font-bold text-[11px] cursor-pointer whitespace-nowrap"
                          >
                            <Scissors className="w-3 h-3" />
                            {isCuttingBg ? 'Recortando Fundo...' : 'Recortar Fundo do Símbolo Atual'}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                        <div>
                          <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1">
                            <span>Sensibilidade do Recorte</span>
                            <span className="font-mono-tabular text-amber-300">{cutoutTolerance}</span>
                          </div>
                          <input
                            type="range"
                            min={18}
                            max={75}
                            step={1}
                            value={cutoutTolerance}
                            onChange={(e) => {
                              const nextTol = Number(e.target.value);
                              setCutoutTolerance(nextTol);
                              if (preCutoutCrestSource) {
                                void runCrestCutout(preCutoutCrestSource, {
                                  tolerance: nextTol,
                                  removeInnerPockets: cutoutInnerPockets,
                                  preserveOfficialId: activeCrest.officialSourceClubId ?? '',
                                  preserveOfficialName:
                                    activeCrest.officialSourceClubName ?? baseClub.name,
                                });
                              }
                            }}
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const nextInner = !cutoutInnerPockets;
                            setCutoutInnerPockets(nextInner);
                            if (preCutoutCrestSource) {
                              void runCrestCutout(preCutoutCrestSource, {
                                tolerance: cutoutTolerance,
                                removeInnerPockets: nextInner,
                                preserveOfficialId: activeCrest.officialSourceClubId ?? '',
                                preserveOfficialName:
                                  activeCrest.officialSourceClubName ?? baseClub.name,
                              });
                            }
                          }}
                          className={`px-3 py-2 rounded-lg border text-[11px] font-bold text-left cursor-pointer transition-colors ${
                            cutoutInnerPockets
                              ? 'bg-sky-400/15 border-sky-400/50 text-sky-200'
                              : 'bg-[#070b0e] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {cutoutInnerPockets
                            ? 'Remover fundo interno também: Sim'
                            : 'Preservar branco interno (faixas/letras)'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Sigla no Escudo
                      </label>
                      <input
                        value={shortName}
                        onChange={(e) =>
                          setShortName(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 4))
                        }
                        maxLength={4}
                        className="w-full px-3 py-2 rounded-lg bg-[#070b0e] border border-white/15 text-sm font-mono-tabular font-bold uppercase text-amber-300 focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Ano de Fundação
                      </label>
                      <input
                        value={activeCrest.foundedYear ?? ''}
                        onChange={(e) =>
                          updateActiveCrest((prev) => ({
                            ...prev,
                            mode: 'custom',
                            foundedYear: e.target.value.replace(/[^0-9]/g, '').slice(0, 4),
                          }))
                        }
                        placeholder="Ex: 2026"
                        maxLength={4}
                        className="w-full px-3 py-2 rounded-lg bg-[#070b0e] border border-white/15 text-sm font-mono-tabular text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-300 mb-1.5">
                        <span>Espessura da Borda</span>
                        <span className="font-mono-tabular text-amber-300">{activeCrest.borderWidth}px</span>
                      </div>
                      <input
                        type="range"
                        min={3}
                        max={7}
                        step={0.5}
                        value={activeCrest.borderWidth}
                        onChange={(e) =>
                          updateActiveCrest((prev) => ({ ...prev, mode: 'custom', borderWidth: Number(e.target.value) }))
                        }
                        className="w-full accent-amber-400 cursor-pointer mt-2"
                      />
                    </div>
                  </div>

                  {/* Shield Shape Thumbnails */}
                  <div>
                    <div className="text-xs font-semibold text-slate-300 mb-2">
                      Formato da Armadura
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {SHIELD_SHAPE_OPTIONS.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => updateActiveCrest((prev) => ({ ...prev, mode: 'custom', shape: s.id }))}
                          className={`flex flex-col items-center gap-1.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                            activeCrest.shape === s.id
                              ? 'bg-amber-400/15 border-amber-400 text-white'
                              : 'bg-[#080e11] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <svg width="28" height="28" viewBox="0 0 100 100">
                            <path
                              d={getShieldPathString(s.id)}
                              fill={activeCrest.primaryColor}
                              stroke={activeCrest.accentColor}
                              strokeWidth="6"
                            />
                          </svg>
                          <span className="text-[11px] font-bold text-center">{s.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Crest Pattern + Ribbon Style */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs font-semibold text-slate-300 mb-2">
                        Padrão Interno do Escudo
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {KIT_PATTERN_OPTIONS.map((pt) => (
                          <button
                            key={pt.id}
                            type="button"
                            onClick={() => updateActiveCrest((prev) => ({ ...prev, mode: 'custom', pattern: pt.id }))}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                              activeCrest.pattern === pt.id
                                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                : 'bg-[#080e11] text-slate-300 border-white/10 hover:border-white/25'
                            }`}
                          >
                            {pt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-slate-300 mb-2">
                        Faixa da Sigla
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {CREST_RIBBON_OPTIONS.map((rb) => (
                          <button
                            key={rb.id}
                            type="button"
                            onClick={() => updateActiveCrest((prev) => ({ ...prev, mode: 'custom', ribbonStyle: rb.id }))}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                              activeCrest.ribbonStyle === rb.id
                                ? 'bg-amber-400 text-slate-950 border-amber-300'
                                : 'bg-[#080e11] text-slate-300 border-white/10 hover:border-white/25'
                            }`}
                          >
                            {rb.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Vector Emblem Icon */}
                  <div>
                    <div className="text-xs font-semibold text-slate-300 mb-2">
                      Emblema Central do Símbolo
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {CREST_ICON_OPTIONS.map((ic) => (
                        <button
                          key={ic.id}
                          type="button"
                          onClick={() => updateActiveCrest((prev) => ({ ...prev, mode: 'custom', icon: ic.id }))}
                          className={`px-3 py-2 rounded-lg text-[11px] font-bold border text-left cursor-pointer transition-colors ${
                            activeCrest.icon === ic.id
                              ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                              : 'bg-[#080e11] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {ic.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Championship Stars */}
                  <div>
                    <div className="text-xs font-semibold text-slate-300 mb-2">
                      Estrelas de Títulos Acima do Escudo
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {([0, 1, 2, 3, 4, 5] as const).map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => updateActiveCrest((prev) => ({ ...prev, mode: 'custom', starsCount: cnt }))}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                            activeCrest.starsCount === cnt
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : 'bg-[#080e11] text-slate-300 border-white/10 hover:border-white/25'
                          }`}
                        >
                          {cnt === 0 ? 'Sem estrelas' : '★'.repeat(cnt)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Crest Colors + Sync */}
                  <div className="grid grid-cols-3 gap-3 pt-1">
                    {(
                      [
                        ['primaryColor', 'Fundo do Símbolo'],
                        ['secondaryColor', 'Padrão Interno'],
                        ['accentColor', 'Borda & Estrelas'],
                      ] as const
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#080e11] border border-white/10 cursor-pointer"
                      >
                        <input
                          type="color"
                          value={activeCrest[key]}
                          onChange={(e) => updateActiveCrest((prev) => ({ ...prev, mode: 'custom', [key]: e.target.value }))}
                          className="w-8 h-8 rounded border-0 bg-transparent cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-slate-200 truncate">{label}</div>
                          <div className="text-[10px] font-mono-tabular text-slate-400 uppercase">
                            {activeCrest[key]}
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const sourceKit = crestTarget === 'third' ? thirdKit : homeKit;
                        updateActiveCrest((prev) => ({
                          ...prev,
                          mode: 'custom',
                          primaryColor: sourceKit.primary,
                          secondaryColor: sourceKit.secondary,
                          accentColor: sourceKit.accent,
                        }));
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#080e11] hover:bg-[#111c22] border border-white/15 text-[11px] font-semibold text-slate-200 cursor-pointer"
                    >
                      {crestTarget === 'third'
                        ? 'Copiar Cores do 3º Uniforme'
                        : 'Copiar Cores do Uniforme Titular'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (crestTarget === 'third') {
                          setThirdKit((prev) => ({
                            ...prev,
                            primary: activeCrest.primaryColor,
                            secondary: activeCrest.secondaryColor,
                            accent: activeCrest.accentColor,
                          }));
                        } else {
                          setHomeKit((prev) => ({
                            ...prev,
                            primary: activeCrest.primaryColor,
                            secondary: activeCrest.secondaryColor,
                            accent: activeCrest.accentColor,
                          }));
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#080e11] hover:bg-[#111c22] border border-white/15 text-[11px] font-semibold text-emerald-300 cursor-pointer"
                    >
                      {crestTarget === 'third'
                        ? 'Aplicar Cores no 3º Uniforme'
                        : 'Aplicar Cores do Escudo no Titular'}
                    </button>
                  </div>
                </>
              )}

              {/* Crest Position & Size Controls (Active for Both Official & Custom Crests!) */}
              <div className="p-3.5 rounded-xl bg-[#080e11] border border-amber-400/25 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Move className="w-3.5 h-3.5 text-amber-400" />
                    {crestTarget === 'third'
                      ? 'Posição e Tamanho do Símbolo no 3º Uniforme'
                      : 'Posição e Tamanho do Símbolo na Camisa'}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateActiveCrest((prev) => ({
                        ...prev,
                        crestPosX: 62,
                        crestPosY: 25,
                        crestScale: 1,
                      }))
                    }
                    className="px-2.5 py-1 rounded bg-[#111b22] hover:bg-[#192833] border border-white/15 text-[11px] font-semibold text-slate-300 cursor-pointer whitespace-nowrap"
                  >
                    Resetar Posição
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {CREST_POSITION_PRESETS.map((preset) => {
                    const current = resolveCrestPlacement(activeCrest);
                    const isMatch =
                      Math.abs(current.x - preset.x) <= 2 &&
                      Math.abs(current.y - preset.y) <= 2;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          updateActiveCrest((prev) => ({
                            ...prev,
                            crestPosX: preset.x,
                            crestPosY: preset.y,
                            crestScale: preset.scale,
                          }));
                          setPreviewSide('front');
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                          isMatch
                            ? 'bg-amber-400 text-slate-950 border-amber-300'
                            : 'bg-[#070b0e] text-slate-300 border-white/10 hover:border-white/25'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {(() => {
                  const p = resolveCrestPlacement(activeCrest);
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      <div>
                        <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                          <span>Horizontal (X)</span>
                          <span className="font-mono-tabular font-bold text-amber-300">{p.x}%</span>
                        </div>
                        <input
                          type="range"
                          min={28}
                          max={72}
                          step={1}
                          value={p.x}
                          onChange={(e) => {
                            updateActiveCrest((prev) => ({
                              ...prev,
                              crestPosX: Number(e.target.value),
                            }));
                            setPreviewSide('front');
                          }}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                          <span>Altura (Y)</span>
                          <span className="font-mono-tabular font-bold text-emerald-300">{p.y}%</span>
                        </div>
                        <input
                          type="range"
                          min={16}
                          max={58}
                          step={1}
                          value={p.y}
                          onChange={(e) => {
                            updateActiveCrest((prev) => ({
                              ...prev,
                              crestPosY: Number(e.target.value),
                            }));
                            setPreviewSide('front');
                          }}
                          className="w-full accent-emerald-400 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                          <span>Tamanho do Símbolo</span>
                          <span className="font-mono-tabular font-bold text-sky-300">
                            {Math.round(p.scale * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.65}
                          max={1.45}
                          step={0.05}
                          value={p.scale}
                          onChange={(e) => {
                            updateActiveCrest((prev) => ({
                              ...prev,
                              crestScale: Number(e.target.value),
                            }));
                            setPreviewSide('front');
                          }}
                          className="w-full accent-sky-400 cursor-pointer"
                        />
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {studioTab === 'kits' && (
            <div className="space-y-4">
              {/* Kit Selector + Contrast Generator */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                <div className="flex items-center gap-1.5">
                  {(['home', 'away', 'third'] as KitChoice[]).map((kc) => (
                    <button
                      key={kc}
                      type="button"
                      onClick={() => {
                        setEditingKit(kc);
                        setPreviewGk(false);
                        if (kc !== 'third' && crestTarget === 'third') {
                          handleSelectCrestTarget('main');
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap ${
                        editingKit === kc
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-[#080e11] text-slate-300 border-white/10 hover:border-white/25'
                      }`}
                    >
                      {kc === 'home'
                        ? '1º Titular'
                        : kc === 'away'
                        ? '2º Reserva'
                        : '3º Alternativo'}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleAutoContrastSecondThird}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#080e11] hover:bg-[#111c22] border border-white/15 text-[11px] font-bold text-amber-300 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Gerar Reserva &amp; 3º do Titular
                </button>
              </div>

              {editingKit === 'third' && (
                <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[#080e11] border border-emerald-500/35">
                  <div className="flex items-center gap-3 min-w-0">
                    <ClubCrest club={resolveClubForKitChoice(previewClub, 'third')} size={38} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white">
                        {thirdKit.customCrest
                          ? 'Símbolo Exclusivo Ativo (Só no 3º Uniforme)'
                          : 'Usando o Escudo Principal neste 3º Uniforme'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Você pode trocar o símbolo apenas desta 3ª camisa (ex: escudo antigo ou alternativo) sem alterar o 1º e o 2º uniforme.
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setStudioTab('crest');
                        handleSelectCrestTarget('third');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[11px] cursor-pointer whitespace-nowrap"
                    >
                      Trocar Símbolo Só do 3º Uniforme
                    </button>
                    {thirdKit.customCrest && (
                      <button
                        type="button"
                        onClick={() => {
                          setThirdKit((prev) => ({ ...prev, customCrest: undefined }));
                          setSavedFeedback('3º uniforme restaurado para usar o escudo principal.');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#111b22] hover:bg-[#192833] border border-white/15 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap"
                      >
                        Usar Símbolo Principal
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Quick Palettes */}
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-amber-400" />
                  Paletas Prontas para o Manto Selecionado
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {CLUB_THEME_PALETTES.map((pal) => (
                    <button
                      key={pal.name}
                      type="button"
                      onClick={() =>
                        setActiveKitDraft((prev) => ({
                          ...prev,
                          ...pal.colors,
                        }))
                      }
                      className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#080e11] hover:bg-[#111c22] border border-white/10 text-left cursor-pointer transition-colors"
                    >
                      <span
                        className="w-4 h-4 rounded-sm border border-white/25 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${pal.colors.primary} 50%, ${pal.colors.secondary} 50%)`,
                        }}
                      />
                      <span className="text-[11px] font-semibold text-slate-200 truncate">
                        {pal.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Kit Pattern */}
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">
                  Desenho da Camisa
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {KIT_PATTERN_OPTIONS.map((pt) => (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() =>
                        setActiveKitDraft((prev) => ({ ...prev, pattern: pt.id }))
                      }
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                        activeKitDraft.pattern === pt.id
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-[#080e11] text-slate-300 border-white/10 hover:border-white/25'
                      }`}
                    >
                      {pt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Collar, Fabric & Shoulder Stripes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-2">
                    Tipo de Gola
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {COLLAR_OPTIONS.map((col) => (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() =>
                          setActiveKitDraft((prev) => ({ ...prev, collar: col.id }))
                        }
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                          (activeKitDraft.collar ?? 'v_neck') === col.id
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : 'bg-[#080e11] text-slate-300 border-white/10 hover:border-white/25'
                        }`}
                      >
                        {col.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-2">
                    Malha &amp; Textura do Tecido ({FABRIC_OPTIONS.length} opções)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 mb-2">
                    {FABRIC_OPTIONS.map((fb) => (
                      <button
                        key={fb.id}
                        type="button"
                        onClick={() =>
                          setActiveKitDraft((prev) => ({ ...prev, fabricPreset: fb.id }))
                        }
                        className={`px-2.5 py-1.5 rounded-lg text-left border cursor-pointer transition-colors ${
                          (activeKitDraft.fabricPreset ?? 'aero_jacquard') === fb.id
                            ? 'bg-sky-400 text-slate-950 border-sky-300'
                            : 'bg-[#080e11] text-slate-300 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="text-[11px] font-bold leading-tight truncate">{fb.label}</div>
                        {fb.badge && (
                          <div
                            className={`text-[9px] font-semibold uppercase tracking-wide ${
                              (activeKitDraft.fabricPreset ?? 'aero_jacquard') === fb.id
                                ? 'text-slate-800'
                                : 'text-slate-400'
                            }`}
                          >
                            {fb.badge}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveKitDraft((prev) => ({
                        ...prev,
                        shoulderStripes: !prev.shoulderStripes,
                      }))
                    }
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                      activeKitDraft.shoulderStripes
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-[#080e11] text-slate-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    Listras no Ombro: {activeKitDraft.shoulderStripes ? 'Sim' : 'Não'}
                  </button>
                </div>
              </div>

              {/* Contrast Sleeves */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[#080e11] border border-white/10">
                <div>
                  <div className="text-xs font-bold text-white">Mangas Contrastantes</div>
                  <div className="text-[11px] text-slate-400">
                    Deixe as mangas de outra cor (estilo Arsenal / Ajax) ou iguais ao tronco.
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveKitDraft((prev) => ({
                        ...prev,
                        sleeveColor: prev.sleeveColor ? '' : prev.secondary,
                      }))
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      activeKitDraft.sleeveColor
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-[#111b22] text-slate-300 border-white/15'
                    }`}
                  >
                    {activeKitDraft.sleeveColor ? 'Ativada' : 'Mesma Cor'}
                  </button>
                  {activeKitDraft.sleeveColor && (
                    <input
                      type="color"
                      value={activeKitDraft.sleeveColor}
                      onChange={(e) =>
                        setActiveKitDraft((prev) => ({ ...prev, sleeveColor: e.target.value }))
                      }
                      className="w-8 h-8 rounded border-0 bg-transparent cursor-pointer"
                    />
                  )}
                </div>
              </div>

              {/* Kit Color Pickers */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {(
                  [
                    ['primary', 'Camisa'],
                    ['secondary', 'Padrão'],
                    ['accent', 'Gola/Punho'],
                    ['shorts', 'Calção'],
                    ['socks', 'Meião'],
                    ['gkColor', 'Goleiro'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex flex-col items-center gap-1.5 p-2 rounded-lg bg-[#080e11] border border-white/10 cursor-pointer"
                  >
                    <input
                      type="color"
                      value={activeKitDraft[key]}
                      onChange={(e) =>
                        setActiveKitDraft((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                      className="w-8 h-8 rounded border-0 bg-transparent cursor-pointer"
                    />
                    <span className="text-[10px] font-semibold text-slate-300">{label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {studioTab === 'brand' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">
                  Fornecedor de Material Esportivo
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {KIT_SUPPLIER_OPTIONS.map((sup) => (
                    <button
                      key={sup.id}
                      type="button"
                      onClick={() => setSupplier(sup.id)}
                      className={`px-3 py-2 rounded-lg text-xs font-extrabold border cursor-pointer transition-colors ${
                        supplier === sup.id
                          ? 'bg-sky-400 text-slate-950 border-sky-300'
                          : 'bg-[#080e11] text-slate-200 border-white/10 hover:border-white/25'
                      }`}
                    >
                      {sup.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Patrocínio Máster na Camisa
                </label>
                <input
                  value={mainSponsor === 'SEM PATROCÍNIO' ? '' : mainSponsor}
                  onChange={(e) =>
                    setMainSponsor(e.target.value.toUpperCase().slice(0, 16) || 'SEM PATROCÍNIO')
                  }
                  placeholder="Digite o nome do patrocinador (ex: BANCO DO BRASIL)"
                  maxLength={16}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#070b0e] border border-white/15 text-sm font-bold uppercase text-white focus:outline-none focus:border-sky-400"
                />
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {CLUB_SPONSOR_PRESETS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setMainSponsor(sp)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        mainSponsor === sp
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-[#080e11] text-slate-300 border-white/10 hover:border-white/25'
                      }`}
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg bg-[#080e11] border border-white/10 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Music className="w-3.5 h-3.5 text-emerald-400" />
                      Hino Oficial do Clube
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {customAnthem.title} · {customAnthem.bpm} BPM
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAnthemModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                  >
                    <Music className="w-3.5 h-3.5" />
                    Criar / Editar Hino
                  </button>
                </div>
                {customAnthem.lyrics[0] && (
                  <p className="text-[11px] italic text-slate-300 bg-black/30 rounded px-2.5 py-2 border border-white/5">
                    &ldquo;{customAnthem.lyrics[0]}&rdquo;
                  </p>
                )}
              </div>

              <div className="rounded-lg bg-[#080e11] border border-white/10 p-3.5 text-xs text-slate-300 space-y-1">
                <div className="font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  Sincronização Total em Partidas 3D &amp; Carreira
                </div>
                <p className="text-[11px] text-slate-400">
                  Ao salvar, o escudo personalizado, o hino oficial e os 3 uniformes (Titular, Reserva e Alternativo)
                  são gravados e aplicados imediatamente nas partidas 3D, vestiário, menus e modo carreira.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {anthemModalOpen && (
        <CustomClubAnthemEditor
          clubName={baseClub.name}
          shortName={shortName || baseClub.shortName}
          city={baseClub.city}
          stadium={baseClub.stadium}
          value={customAnthem}
          onChange={(next) => {
            setCustomAnthemEdited(true);
            setCustomAnthem(next);
          }}
          mode="modal"
          onSaveModal={(savedAnthem) => {
            setCustomAnthemEdited(true);
            setCustomAnthem(savedAnthem);
            setAnthemModalOpen(false);
            setSavedFeedback('Hino atualizado! Clique em "Salvar Personalização" para gravar.');
          }}
          onCloseModal={() => setAnthemModalOpen(false)}
        />
      )}
    </div>
  );

  if (mode === 'modal') {
    return (
      <div className="fixed inset-0 z-50 bg-black/85 overflow-y-auto p-4 sm:p-6">
        <div className="min-h-full flex items-center justify-center">
          <div className="w-full max-w-7xl bg-[#070b0e] border border-white/15 rounded-2xl p-5 sm:p-6 shadow-2xl">
            {innerContent}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070b0e] text-slate-100 p-5 sm:p-8">{innerContent}</div>
  );
};
