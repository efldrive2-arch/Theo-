import React, { useEffect, useMemo, useState } from 'react';
import { APIProvider, AdvancedMarker, InfoWindow, Map, Pin, useMapsLibrary } from '@vis.gl/react-google-maps';
import { ArrowLeft, MapPin, Play, Search, Shield, Users } from 'lucide-react';
import { CLUBS } from '../data/brazilianFootball';
import { Club } from '../types/football';
import { ClubCrest } from './ClubCrest';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const INTERNAL_USAGE_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

interface ResolvedPlace {
  clubId: string;
  placeId: string;
  displayName: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  rating?: number | null;
}

interface StadiumMapHubProps {
  onBack: () => void;
  onPlayAtClubStadium: (club: Club) => void;
}

const PlacesStadiumExplorer: React.FC<{
  filteredClubs: Club[];
  selectedClub: Club | null;
  onSelectClub: (club: Club | null) => void;
  onPlayAtClubStadium: (club: Club) => void;
}> = ({ filteredClubs, selectedClub, onSelectClub, onPlayAtClubStadium }) => {
  const placesLib = useMapsLibrary('places');
  const [resolvedMap, setResolvedMap] = useState<Record<string, ResolvedPlace>>({});
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!placesLib || !selectedClub) return;
    if (resolvedMap[selectedClub.id]) return;

    let cancelled = false;
    setSearching(true);
    const query = `${selectedClub.stadium} ${selectedClub.city} ${selectedClub.state} Brasil`;

    placesLib.Place.searchByText({
      textQuery: query,
      fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating'],
    })
      .then((res: { places?: Array<{ id?: string; displayName?: string; formattedAddress?: string; location?: { lat: () => number; lng: () => number }; rating?: number | null }> }) => {
        const places = res.places;
        if (cancelled || !places || places.length === 0) return;
        const p = places[0];
        if (!p.location) return;
        setResolvedMap((prev) => ({
          ...prev,
          [selectedClub.id]: {
            clubId: selectedClub.id,
            placeId: p.id || selectedClub.id,
            displayName: p.displayName || selectedClub.stadium,
            formattedAddress: p.formattedAddress || `${selectedClub.city} - ${selectedClub.state}`,
            lat: p.location!.lat(),
            lng: p.location!.lng(),
            rating: p.rating ?? null,
          },
        }));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setSearching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, selectedClub, resolvedMap]);

  const activePlace = selectedClub ? resolvedMap[selectedClub.id] : undefined;
  const mapCenter = activePlace ? { lat: activePlace.lat, lng: activePlace.lng } : { lat: -14.235, lng: -51.925 };

  return (
    <div className="relative w-full h-full">
      <Map
        defaultCenter={{ lat: -14.235, lng: -51.925 }}
        defaultZoom={4}
        center={activePlace ? mapCenter : undefined}
        zoom={activePlace ? 15 : undefined}
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={INTERNAL_USAGE_IDS}
        className="w-full h-full"
        gestureHandling="greedy"
      >
        {Object.values(resolvedMap).map((rp) => {
          const club = filteredClubs.find((c) => c.id === rp.clubId) || CLUBS.find((c) => c.id === rp.clubId);
          return (
            <AdvancedMarker
              key={rp.clubId}
              position={{ lat: rp.lat, lng: rp.lng }}
              onClick={() => club && onSelectClub(club)}
            >
              <Pin
                background={club?.colors.primary || '#10b981'}
                borderColor="#ffffff"
                glyphColor="#ffffff"
              />
            </AdvancedMarker>
          );
        })}

        {selectedClub && activePlace && (
          <InfoWindow
            position={{ lat: activePlace.lat, lng: activePlace.lng }}
            onCloseClick={() => onSelectClub(null)}
          >
            <div className="p-2 text-zinc-900 max-w-xs space-y-1.5">
              <div className="flex items-center gap-2">
                <ClubCrest club={selectedClub} size={26} />
                <div>
                  <div className="font-bold text-sm leading-tight">{activePlace.displayName}</div>
                  <div className="text-[11px] text-zinc-600">{selectedClub.name}</div>
                </div>
              </div>
              <p className="text-xs text-zinc-700">{activePlace.formattedAddress}</p>
              <div className="flex items-center justify-between text-xs font-semibold pt-1">
                <span>Capacidade: {selectedClub.capacity.toLocaleString('pt-BR')}</span>
                {activePlace.rating && <span>★ {activePlace.rating.toFixed(1)}</span>}
              </div>
              <button
                onClick={() => onPlayAtClubStadium(selectedClub)}
                className="w-full mt-1 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                Jogar Neste Estádio 3D
              </button>
            </div>
          </InfoWindow>
        )}
      </Map>

      {searching && (
        <div className="absolute top-3 left-3 px-3 py-1.5 rounded-lg bg-zinc-950/90 border border-white/15 text-xs text-emerald-300 font-semibold">
          Localizando estádio no Google Maps...
        </div>
      )}
    </div>
  );
};

export const StadiumMapHub: React.FC<StadiumMapHubProps> = ({ onBack, onPlayAtClubStadium }) => {
  const [stateFilter, setStateFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClub, setSelectedClub] = useState<Club | null>(() => CLUBS[0] ?? null);

  const states = useMemo(() => {
    const uniq = Array.from(new Set(CLUBS.map((c) => c.state))).sort();
    return ['ALL', ...uniq];
  }, []);

  const filteredClubs = useMemo(() => {
    return CLUBS.filter((c) => {
      if (stateFilter !== 'ALL' && c.state !== stateFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          c.stadium.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [stateFilter, searchTerm]);

  return (
    <div className="min-h-screen bg-[#070b12] text-white flex flex-col">
      <header className="px-6 py-4 border-b border-white/10 bg-[#0b121c] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-sm text-zinc-200 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar
          </button>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              Google Maps Platform · Estádios do Brasil
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              MAPA DE ESTÁDIOS OFICIAIS
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar estádio, clube ou cidade..."
              className="pl-9 pr-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400"
            />
          </div>
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-zinc-900 border border-white/10 text-sm text-white"
          >
            {states.map((st) => (
              <option key={st} value={st}>
                {st === 'ALL' ? 'Todos os Estados (27 UFs)' : `Estado: ${st}`}
              </option>
            ))}
          </select>
        </div>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-[600px]">
        {/* Stadium List (4 cols) */}
        <div className="lg:col-span-4 border-r border-white/10 bg-[#090f18] overflow-y-auto max-h-[calc(100vh-84px)] p-4 space-y-2.5">
          {filteredClubs.map((club) => {
            const isSelected = selectedClub?.id === club.id;
            return (
              <button
                key={club.id}
                onClick={() => setSelectedClub(club)}
                className={`w-full text-left p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-3 ${
                  isSelected
                    ? 'bg-emerald-500/15 border-emerald-400/50'
                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ClubCrest club={club} size={36} />
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-white truncate">{club.stadium}</div>
                    <div className="text-xs text-zinc-400 truncate">
                      {club.name} · {club.city}/{club.state}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-bold text-emerald-300 tabular-nums flex items-center gap-1 justify-end">
                    <Users className="w-3 h-3" />
                    {club.capacity.toLocaleString('pt-BR')}
                  </div>
                  <div className="text-[10px] text-zinc-400">OVR {club.rating.ovr}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Interactive Google Map Canvas (8 cols) */}
        <div className="lg:col-span-8 relative bg-[#0b131e] min-h-[480px]">
          {MAPS_API_KEY ? (
            <APIProvider apiKey={MAPS_API_KEY}>
              <PlacesStadiumExplorer
                filteredClubs={filteredClubs}
                selectedClub={selectedClub}
                onSelectClub={setSelectedClub}
                onPlayAtClubStadium={onPlayAtClubStadium}
              />
            </APIProvider>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center max-w-lg mx-auto space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center">
                <MapPin className="w-7 h-7 text-emerald-400" />
              </div>
              <h2 className="font-display text-2xl font-bold">Mapa Interativo de Estádios</h2>
              <p className="text-sm text-zinc-300 leading-relaxed">
                Para visualizar os pinos interativos do Google Maps Platform e buscar coordenadas oficiais em tempo real, configure a variável{' '}
                <code className="px-1.5 py-0.5 rounded bg-white/10 text-emerald-300">VITE_GOOGLE_MAPS_API_KEY</code> nas configurações do projeto.
              </p>
              {selectedClub && (
                <div className="w-full p-4 rounded-2xl bg-white/5 border border-white/10 text-left space-y-3">
                  <div className="flex items-center gap-3">
                    <ClubCrest club={selectedClub} size={42} />
                    <div>
                      <div className="font-bold text-base text-white">{selectedClub.stadium}</div>
                      <div className="text-xs text-zinc-400">
                        {selectedClub.name} · {selectedClub.city} ({selectedClub.state}) · Capacidade{' '}
                        {selectedClub.capacity.toLocaleString('pt-BR')}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => onPlayAtClubStadium(selectedClub)}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm transition cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Jogar em {selectedClub.stadium} (3D)
                  </button>
                </div>
              )}
            </div>
          )}

          {selectedClub && MAPS_API_KEY && (
            <div className="absolute bottom-4 right-4 z-10 p-4 rounded-2xl bg-zinc-950/95 border border-white/15 max-w-sm shadow-2xl space-y-2.5">
              <div className="flex items-center gap-3">
                <ClubCrest club={selectedClub} size={36} />
                <div className="min-w-0">
                  <div className="font-bold text-sm text-white truncate">{selectedClub.stadium}</div>
                  <div className="text-xs text-zinc-400 truncate">
                    {selectedClub.name} · {selectedClub.city}/{selectedClub.state}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs text-zinc-300">
                <span className="flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 text-emerald-400" /> OVR {selectedClub.rating.ovr}
                </span>
                <span className="tabular-nums">
                  {selectedClub.capacity.toLocaleString('pt-BR')} lugares
                </span>
              </div>
              <button
                onClick={() => onPlayAtClubStadium(selectedClub)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs transition cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Entrar em Campo Neste Estádio 3D
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
