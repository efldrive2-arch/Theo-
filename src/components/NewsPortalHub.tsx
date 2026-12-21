import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ExternalLink, Newspaper, RefreshCw, TrendingUp } from 'lucide-react';
import { CLUBS } from '../data/brazilianFootball';
import { CareerState } from '../types/football';
import { ClubCrest } from './ClubCrest';
import { PlayerAvatarPhoto } from './PlayerAvatarPhoto';

interface RssNewsItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  link: string;
  publishedAt: string;
  category: string;
}

interface NewsPortalHubProps {
  career: CareerState | null;
  onBack: () => void;
}

export const NewsPortalHub: React.FC<NewsPortalHubProps> = ({ career, onBack }) => {
  const [rssNews, setRssNews] = useState<RssNewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'transferencia' | 'resultado' | 'lesao' | 'tecnico'>('all');

  const fetchNews = () => {
    setLoading(true);
    fetch('/api/news/brazil')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((data: { items?: RssNewsItem[] }) => {
        setRssNews(data.items ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchNews();
  }, []);

  const topMarketPlayers = useMemo(() => {
    return CLUBS.filter((c) => c.rating.ovr >= 78)
      .flatMap((c) =>
        c.squad.slice(0, 6).map((p) => ({
          player: p,
          club: c,
        }))
      )
      .sort((a, b) => (b.player.marketValue ?? b.player.rating) - (a.player.marketValue ?? a.player.rating))
      .slice(0, 12);
  }, []);

  const filteredRss = useMemo(() => {
    if (filter === 'all') return rssNews;
    return rssNews.filter((n) => n.category === filter);
  }, [rssNews, filter]);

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
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-500 text-black text-xs font-extrabold tracking-wider">ge · SporTV</span>
              <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/30 text-sky-300 text-xs font-bold">
                Transfermarkt BR
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
              CENTRAL DE NOTÍCIAS &amp; MERCADO BR
            </h1>
          </div>
        </div>

        <button
          onClick={fetchNews}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 text-sm font-semibold transition cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Atualizar Manchetes
        </button>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main News Feed (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'transferencia', label: 'Mercado & Contratações' },
                { id: 'resultado', label: 'Jogos & Tabelas' },
                { id: 'tecnico', label: 'Técnicos' },
                { id: 'lesao', label: 'Departamento Médico' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  filter === tab.id
                    ? 'bg-emerald-500 text-black'
                    : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Dynamic Career News */}
          {career?.careerNews && career.careerNews.length > 0 && (
            <div className="rounded-2xl border border-amber-400/25 bg-amber-500/5 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-2">
                  <Newspaper className="w-4 h-4" />
                  Boletim Dinâmico da Sua Carreira
                </span>
                <span className="text-[11px] text-zinc-400">Temporada {career.seasonYear}</span>
              </div>
              <div className="space-y-2.5">
                {career.careerNews.slice(0, 4).map((item) => (
                  <div key={item.id} className="p-3 rounded-xl bg-black/40 border border-white/10">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
                      <span className="font-bold text-emerald-400">{item.source}</span>
                      <span>{item.timestamp}</span>
                    </div>
                    <h3 className="font-bold text-sm text-white leading-snug">{item.headline}</h3>
                    <p className="text-xs text-zinc-300 mt-1">{item.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Real Live Brazilian Sports Feeds */}
          <div className="space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
              Últimas do Futebol Brasileiro (Fontes Reais)
            </h2>
            {loading && rssNews.length === 0 ? (
              <div className="p-8 rounded-2xl border border-white/10 bg-white/5 text-center text-sm text-zinc-400">
                Carregando manchetes do futebol brasileiro...
              </div>
            ) : (
              filteredRss.map((item) => (
                <article
                  key={item.id}
                  className="p-4 rounded-2xl border border-white/10 bg-[#0d1522] hover:border-emerald-400/30 transition"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold">
                      {item.source}
                    </span>
                    <span className="text-zinc-400">{item.publishedAt}</span>
                  </div>
                  <h3 className="text-base font-bold text-white leading-snug">{item.title}</h3>
                  <p className="text-xs text-zinc-300 mt-1.5 leading-relaxed">{item.summary}</p>
                  {item.link && (
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 mt-2.5"
                    >
                      Ler matéria original <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </article>
              ))
            )}
          </div>
        </div>

        {/* Transfermarkt BR-Inspired Market Value & Real Photos Sidebar (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-sky-400/20 bg-[#0c1420] p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                  Transfermarkt BR
                </span>
                <h2 className="font-display text-xl font-bold flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-emerald-400" />
                  Jogadores Mais Valiosos
                </h2>
              </div>
            </div>

            <div className="space-y-2.5">
              {topMarketPlayers.map(({ player, club }, idx) => (
                <div
                  key={`${club.id}-${player.number}-${player.name}`}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/5 border border-white/10"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-5 text-xs font-bold text-zinc-400 tabular-nums">{idx + 1}</span>
                    <PlayerAvatarPhoto
                      name={player.name}
                      clubName={club.name}
                      number={player.number}
                      primaryColor={club.colors.primary}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-white truncate">{player.name}</p>
                      <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                        <ClubCrest club={club} size={14} />
                        <span className="truncate">{club.shortName}</span>
                        <span>· {player.position}</span>
                        <span>· OVR {player.rating}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-extrabold text-emerald-400 tabular-nums">
                      R$ {(player.marketValue ?? 12).toFixed(1)}M
                    </div>
                    <div className="text-[10px] text-zinc-400 tabular-nums">
                      Multa R$ {(player.releaseClauseMillions ?? 28).toFixed(1)}M
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
