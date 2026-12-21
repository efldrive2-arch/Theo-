import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CreditCard,
  Gamepad2,
  Minus,
  PackageCheck,
  Plus,
  QrCode,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  CONSOLE_PRODUCTS,
  CONSOLE_PRODUCTS_BY_ID,
  completeConsoleCheckout,
  getConsoleEditionSurcharge,
} from '../data/consoleStoreUtils';
import {
  ConsoleModelId,
  ConsoleOrderRecord,
  ConsolePaymentMethod,
  ConsoleStoreState,
} from '../types/football';

interface ConsoleStoreHubProps {
  storeState: ConsoleStoreState;
  utCoins: number;
  onUpdateStore: (next: ConsoleStoreState) => void;
  onUpdateUtCoins: (nextCoins: number) => void;
  onSelectConsoleForPlay: (consoleId: ConsoleModelId) => void;
  onBack: () => void;
}

interface CartItem {
  consoleId: ConsoleModelId;
  edition: string;
  quantity: number;
}

const PAYMENT_OPTIONS: {
  id: ConsolePaymentMethod;
  label: string;
  sub: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'brl_pix', label: 'PIX à Vista', sub: '6% de desconto imediato', icon: QrCode },
  { id: 'brl_card_12x', label: 'Cartão de Crédito', sub: 'Até 12x sem juros', icon: CreditCard },
  { id: 'ut_coins', label: 'UT Coins', sub: 'Resgate com saldo do clube', icon: Sparkles },
];

export const ConsoleStoreHub: React.FC<ConsoleStoreHubProps> = ({
  storeState,
  utCoins,
  onUpdateStore,
  onUpdateUtCoins,
  onSelectConsoleForPlay,
  onBack,
}) => {
  const [selectedId, setSelectedId] = useState<ConsoleModelId>(
    storeState.equippedConsole ?? 'ps5'
  );
  const [editionsByConsole, setEditionsByConsole] = useState<Record<ConsoleModelId, string>>({
    ps5: CONSOLE_PRODUCTS_BY_ID.ps5.storageOptions[0],
    xbox_series_x: CONSOLE_PRODUCTS_BY_ID.xbox_series_x.storageOptions[0],
    switch_oled: CONSOLE_PRODUCTS_BY_ID.switch_oled.storageOptions[0],
  });
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<ConsolePaymentMethod>('brl_pix');
  const [buyerName, setBuyerName] = useState('Craque Mundial 26');
  const [cep, setCep] = useState('20040-020');
  const [city, setCity] = useState('Rio de Janeiro, RJ');
  const [lastOrder, setLastOrder] = useState<ConsoleOrderRecord | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const featured = CONSOLE_PRODUCTS_BY_ID[selectedId];
  const selectedEdition = editionsByConsole[selectedId];
  const featuredSurcharge = getConsoleEditionSurcharge(selectedEdition);
  const featuredBrl = featured.priceBrl + featuredSurcharge;
  const featuredPixBrl = Math.round(featuredBrl * 0.94);
  const featuredCoins = featured.priceCoins + Math.round(featuredSurcharge * 1.1);

  const totalCartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartTotals = useMemo(() => {
    let brl = 0;
    let coins = 0;
    for (const item of cart) {
      const prod = CONSOLE_PRODUCTS_BY_ID[item.consoleId];
      if (!prod) continue;
      const surcharge = getConsoleEditionSurcharge(item.edition);
      const unitBrl =
        paymentMethod === 'brl_pix'
          ? Math.round((prod.priceBrl + surcharge) * 0.94)
          : prod.priceBrl + surcharge;
      const unitCoins = prod.priceCoins + Math.round(surcharge * 1.1);
      brl += unitBrl * item.quantity;
      coins += unitCoins * item.quantity;
    }
    return { brl, coins };
  }, [cart, paymentMethod]);

  const scrollToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const addToCart = (consoleId: ConsoleModelId, openDrawer = true) => {
    const edition = editionsByConsole[consoleId];
    setCart((prev) => {
      const existing = prev.find((it) => it.consoleId === consoleId && it.edition === edition);
      if (existing) {
        return prev.map((it) =>
          it.consoleId === consoleId && it.edition === edition
            ? { ...it, quantity: Math.min(3, it.quantity + 1) }
            : it
        );
      }
      return [...prev, { consoleId, edition, quantity: 1 }];
    });
    setLastOrder(null);
    setFeedback(null);
    if (openDrawer) setCartOpen(true);
  };

  const updateCartQty = (consoleId: ConsoleModelId, edition: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((it) =>
          it.consoleId === consoleId && it.edition === edition
            ? { ...it, quantity: it.quantity + delta }
            : it
        )
        .filter((it) => it.quantity > 0)
    );
  };

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    const res = completeConsoleCheckout({
      store: storeState,
      utCoins,
      cartItems: cart,
      paymentMethod,
      buyerName,
      cep,
      city,
    });
    setFeedback({ ok: res.ok, text: res.message });
    if (!res.ok) return;
    onUpdateStore(res.nextStore);
    onUpdateUtCoins(res.nextUtCoins);
    setLastOrder(res.order ?? null);
    setCart([]);
  };

  const handleEquipConsole = (consoleId: ConsoleModelId) => {
    if (!storeState.ownedConsoles.includes(consoleId)) return;
    onUpdateStore({ ...storeState, equippedConsole: consoleId });
    setSelectedId(consoleId);
    setFeedback({
      ok: true,
      text: `${CONSOLE_PRODUCTS_BY_ID[consoleId].name} conectado como console principal.`,
    });
  };

  const isOwned = (id: ConsoleModelId) => storeState.ownedConsoles.includes(id);
  const isEquipped = (id: ConsoleModelId) => storeState.equippedConsole === id;

  return (
    <div className="min-h-screen bg-[#0b0f12] text-slate-100 flex flex-col">
      {/* 1. Clean 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#0b0f12]/95 border-b border-white/10 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar
            </button>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-400 whitespace-nowrap">
                Hardware Oficial · Mundial 26
              </div>
              <div className="font-display font-extrabold text-lg sm:text-xl tracking-tight text-white truncate">
                Loja de Consoles
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-xs font-semibold text-slate-300">
            <button
              type="button"
              onClick={() => scrollToSection('console-hero')}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Destaques
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('console-catalog')}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Consoles
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('console-specs')}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Especificações
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('console-orders')}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Minha Coleção
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-3 text-xs font-mono-tabular text-slate-300 bg-[#141416] border border-white/10 rounded-lg px-3 py-1.5 whitespace-nowrap">
              <span>
                Saldo{' '}
                <strong className="text-emerald-400">
                  R$ {storeState.balanceBrl.toLocaleString('pt-BR')}
                </strong>
              </span>
              <span className="text-white/20" aria-hidden="true">
                ·
              </span>
              <span>
                <strong className="text-amber-300">{utCoins.toLocaleString('pt-BR')}</strong> UT Coins
              </span>
            </div>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Carrinho ({totalCartCount})</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-12">
        {feedback && (
          <div
            className={`px-4 py-3 rounded-lg border text-xs font-semibold flex flex-wrap items-center justify-between gap-3 ${
              feedback.ok
                ? 'bg-emerald-500/12 border-emerald-400/40 text-emerald-200'
                : 'bg-rose-500/12 border-rose-400/40 text-rose-200'
            }`}
          >
            <span>{feedback.text}</span>
            {storeState.equippedConsole && (
              <button
                type="button"
                onClick={() => onSelectConsoleForPlay(storeState.equippedConsole!)}
                className="px-3 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold cursor-pointer whitespace-nowrap shrink-0"
              >
                Ligar Console &amp; Jogar
              </button>
            )}
          </div>
        )}

        {/* 2. Storefront Hero Showcase */}
        <section
          id="console-hero"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-2xl bg-[#141416] border border-white/10 p-6 sm:p-8"
        >
          <div className="lg:col-span-7">
            <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#101215] border border-white/10">
              <img
                src={featured.imageUrl}
                alt={`${featured.name} — foto de estúdio`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-5">
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400 mb-1.5">
                {featured.brand} · Hardware Certificado Mundial 26
              </div>
              <h1 className="font-display font-black text-4xl sm:text-5xl tracking-tight text-white leading-none mb-2">
                {featured.name}
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">{featured.subtitle}</p>
            </div>

            {/* Clean unboxed tabular pricing */}
            <div className="border-y border-white/10 py-4 space-y-1.5">
              <div className="flex items-baseline gap-3 flex-wrap">
                <span className="font-mono-tabular text-3xl font-black text-white">
                  R$ {featuredPixBrl.toLocaleString('pt-BR')}
                </span>
                <span className="text-xs font-semibold text-emerald-400">
                  no PIX (6% OFF)
                </span>
              </div>
              <div className="text-xs text-slate-400 font-mono-tabular">
                ou 12x de R$ {Math.round(featuredBrl / 12).toLocaleString('pt-BR')} sem juros (R${' '}
                {featuredBrl.toLocaleString('pt-BR')}) · ou{' '}
                <span className="text-amber-300 font-bold">
                  {featuredCoins.toLocaleString('pt-BR')} UT Coins
                </span>
              </div>
            </div>

            {/* Edition / Storage Picker */}
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Edição e Armazenamento
              </div>
              <div className="grid grid-cols-1 gap-2">
                {featured.storageOptions.map((opt) => {
                  const active = selectedEdition === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setEditionsByConsole((prev) => ({ ...prev, [selectedId]: opt }))
                      }
                      className={`text-left px-3.5 py-2.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors flex items-center justify-between gap-2 ${
                        active
                          ? 'bg-white text-slate-950 border-white font-bold'
                          : 'bg-[#0b0f12] hover:bg-white/[0.06] text-slate-200 border-white/10'
                      }`}
                    >
                      <span>{opt}</span>
                      {active && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Hero Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => addToCart(featured.id, true)}
                className="flex-1 min-w-[180px] flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer whitespace-nowrap transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                Comprar Console
              </button>

              {isOwned(featured.id) ? (
                <button
                  type="button"
                  onClick={() => {
                    handleEquipConsole(featured.id);
                    onSelectConsoleForPlay(featured.id);
                  }}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-white text-slate-950 hover:bg-slate-200 font-extrabold text-sm cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <Gamepad2 className="w-4 h-4" />
                  Jogar no {featured.name}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => addToCart(featured.id, false)}
                  className="px-4 py-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
                >
                  + Carrinho
                </button>
              )}
            </div>
          </div>
        </section>

        {/* 3. Featured 3-Column Console Product Grid */}
        <section id="console-catalog" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-400">
                Catálogo Oficial
              </div>
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-white">
                Escolha seu Console de Nova Geração
              </h2>
            </div>
            <div className="text-xs text-slate-400">
              Entrega instantânea na sua conta com controles nativos em campo 3D
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {CONSOLE_PRODUCTS.map((product) => {
              const owned = isOwned(product.id);
              const equipped = isEquipped(product.id);
              const selected = selectedId === product.id;
              const pixPrice = Math.round(product.priceBrl * 0.94);

              return (
                <article
                  key={product.id}
                  className={`flex flex-col rounded-xl bg-[#141416] border transition-colors overflow-hidden ${
                    selected
                      ? 'border-emerald-400/70'
                      : 'border-white/10 hover:border-white/25'
                  }`}
                >
                  {/* Studio 4:3 Photo (~68% visual weight) */}
                  <button
                    type="button"
                    onClick={() => setSelectedId(product.id)}
                    className="relative aspect-[4/3] w-full bg-[#101215] overflow-hidden cursor-pointer text-left"
                  >
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center hover:scale-[1.02] transition-transform duration-300"
                    />
                  </button>

                  {/* Clean Metadata & Price */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <span>{product.brand}</span>
                        {equipped ? (
                          <span className="text-emerald-400 font-bold">Equipado</span>
                        ) : owned ? (
                          <span className="text-sky-300 font-bold">Na Coleção</span>
                        ) : (
                          <span>Em Estoque</span>
                        )}
                      </div>
                      <h3 className="font-display font-bold text-xl text-white">
                        {product.name}
                      </h3>
                      <p className="text-xs text-slate-400 line-clamp-2">{product.controllerName}</p>
                    </div>

                    <div className="space-y-3 pt-2 border-t border-white/10">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-mono-tabular text-xl font-black text-white">
                          R$ {pixPrice.toLocaleString('pt-BR')}
                        </span>
                        <span className="font-mono-tabular text-xs font-bold text-amber-300">
                          {product.priceCoins.toLocaleString('pt-BR')} Coins
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(product.id);
                            addToCart(product.id, true);
                          }}
                          className="flex-1 py-2.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap transition-colors"
                        >
                          Comprar
                        </button>
                        {owned ? (
                          <button
                            type="button"
                            onClick={() => handleEquipConsole(product.id)}
                            className={`py-2.5 px-3 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                              equipped
                                ? 'bg-white text-slate-950 border-white'
                                : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/15 text-white'
                            }`}
                          >
                            {equipped ? 'Ativo' : 'Equipar'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(product.id);
                              scrollToSection('console-specs');
                            }}
                            className="py-2.5 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Detalhes
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 4. Contiguous Hardware Specifications & Console Realism Settings */}
        <section
          id="console-specs"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 rounded-2xl bg-[#141416] border border-white/10 p-6 sm:p-8"
        >
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-400">
                  Ficha Técnica &amp; Controle Nativo
                </div>
                <h2 className="font-display font-bold text-2xl text-white">
                  {featured.name} — Arquitetura e Botões
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                {CONSOLE_PRODUCTS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                      selectedId === p.id
                        ? 'bg-white text-slate-950'
                        : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]'
                    }`}
                  >
                    {p.id === 'ps5' ? 'PS5' : p.id === 'xbox_series_x' ? 'Xbox X' : 'Switch'}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-white/10 border-y border-white/10 text-xs">
              <div className="py-3 flex justify-between gap-4">
                <span className="text-slate-400">Processamento</span>
                <span className="font-semibold text-white text-right">{featured.specs.cpuGpu}</span>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <span className="text-slate-400">Saída de Vídeo</span>
                <span className="font-semibold text-white text-right">{featured.specs.resolution}</span>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <span className="text-slate-400">Armazenamento</span>
                <span className="font-semibold text-white text-right">{featured.specs.storage}</span>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <span className="text-slate-400">Diferencial em Campo</span>
                <span className="font-semibold text-emerald-300 text-right">{featured.specs.feature}</span>
              </div>
            </div>

            <ul className="space-y-2 text-xs text-slate-300">
              {featured.perks.map((perk) => (
                <li key={perk} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="rounded-xl bg-[#0b0f12] border border-white/10 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <Gamepad2 className="w-4 h-4 text-emerald-400" />
                  Mapeamento de Controle ({featured.controllerName})
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                {(
                  [
                    ['Passar / Trocar', featured.buttonScheme.pass],
                    ['Chutar / Desarme', featured.buttonScheme.shoot],
                    ['Lançamento', featured.buttonScheme.through],
                    ['Correr (Sprint)', featured.buttonScheme.sprint],
                    ['Trocar Atleta', featured.buttonScheme.switchPlayer],
                    ['Chute Colocado', featured.buttonScheme.finesse],
                  ] as const
                ).map(([action, btn]) => (
                  <div
                    key={action}
                    className="p-2.5 rounded-lg bg-[#141416] border border-white/10 flex items-center justify-between gap-2"
                  >
                    <span className="text-slate-400 truncate">{action}</span>
                    <span className="font-mono-tabular font-black text-white px-2 py-0.5 rounded bg-white/10 shrink-0">
                      {btn}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Hardware Realism Preferences */}
            <div className="rounded-xl bg-[#0b0f12] border border-white/10 p-5 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-sky-400" />
                Experiência Realista de Console nas Partidas
              </div>

              <label className="flex items-center justify-between gap-3 text-xs cursor-pointer py-1">
                <span className="text-slate-200">
                  Vibração Háptica em gols, finalizações fortes e faltas
                </span>
                <input
                  type="checkbox"
                  checked={storeState.hapticsEnabled}
                  onChange={(e) =>
                    onUpdateStore({ ...storeState, hapticsEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-emerald-500 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-3 text-xs cursor-pointer py-1">
                <span className="text-slate-200">
                  Moldura portátil Joy-Con ativa ao equipar Nintendo Switch OLED
                </span>
                <input
                  type="checkbox"
                  checked={storeState.switchHandheldHud}
                  onChange={(e) =>
                    onUpdateStore({ ...storeState, switchHandheldHud: e.target.checked })
                  }
                  className="w-4 h-4 accent-emerald-500 cursor-pointer"
                />
              </label>
            </div>
          </div>
        </section>

        {/* 5. Owned Consoles & Recent Orders */}
        <section id="console-orders" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl bg-[#141416] border border-white/10 p-6 space-y-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-400">
                Minha Estante
              </div>
              <h2 className="font-display font-bold text-xl text-white">
                Consoles Adquiridos ({storeState.ownedConsoles.length}/3)
              </h2>
            </div>

            {storeState.ownedConsoles.length === 0 ? (
              <p className="text-xs text-slate-400 leading-relaxed">
                Nenhum console comprado ainda. Escolha PlayStation 5, Xbox Series X ou Nintendo
                Switch OLED acima e conclua seu pedido via PIX, Cartão ou UT Coins.
              </p>
            ) : (
              <div className="space-y-2.5">
                {storeState.ownedConsoles.map((cid) => {
                  const prod = CONSOLE_PRODUCTS_BY_ID[cid];
                  const active = storeState.equippedConsole === cid;
                  return (
                    <div
                      key={cid}
                      className="p-3 rounded-xl bg-[#0b0f12] border border-white/10 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={prod.imageUrl}
                          alt={prod.name}
                          referrerPolicy="no-referrer"
                          className="w-14 h-10 rounded-md object-cover bg-[#141416] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{prod.name}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            Botões: {prod.buttonScheme.pass} · {prod.buttonScheme.shoot} ·{' '}
                            {prod.buttonScheme.through} · {prod.buttonScheme.sprint}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectConsoleForPlay(cid)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-white/10 hover:bg-white/20 text-white'
                        }`}
                      >
                        {active ? 'Jogar Agora' : 'Equipar & Jogar'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-[#141416] border border-white/10 p-6 space-y-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                Histórico de Notas Fiscais
              </div>
              <h2 className="font-display font-bold text-xl text-white">
                Pedidos Recentes ({storeState.orders.length})
              </h2>
            </div>

            {storeState.orders.length === 0 ? (
              <p className="text-xs text-slate-400">
                Os comprovantes dos seus pedidos aparecerão aqui assim que você finalizar uma compra.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {storeState.orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3.5 rounded-xl bg-[#0b0f12] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="font-mono-tabular font-bold text-white">
                        Pedido #{ord.id} ·{' '}
                        <span className="text-emerald-400">
                          {ord.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                        </span>
                      </div>
                      <div className="text-slate-400">
                        Entrega: {ord.buyerName} · {ord.city} (CEP {ord.cep})
                      </div>
                    </div>
                    <div className="font-mono-tabular font-extrabold text-right">
                      {ord.paymentMethod === 'ut_coins' ? (
                        <span className="text-amber-300">
                          {ord.totalCoins.toLocaleString('pt-BR')} UT Coins
                        </span>
                      ) : (
                        <span className="text-white">
                          R$ {ord.totalBrl.toLocaleString('pt-BR')}
                        </span>
                      )}
                      <div className="text-[10px] font-semibold text-emerald-400">
                        {ord.paymentMethod === 'brl_pix'
                          ? 'PIX Confirmado'
                          : ord.paymentMethod === 'brl_card_12x'
                          ? 'Cartão Aprovado'
                          : 'UT Coins Resgatado'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Slide-Over Cart & Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#111418] border-l border-white/15 h-full flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-emerald-400" />
                <h2 className="font-display font-bold text-lg text-white">
                  Carrinho &amp; Checkout ({totalCartCount})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Fechar carrinho"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {lastOrder ? (
                <div className="rounded-xl bg-emerald-500/12 border border-emerald-400/40 p-5 space-y-4">
                  <div className="flex items-center gap-2.5 text-emerald-300 font-bold text-sm">
                    <PackageCheck className="w-5 h-5 shrink-0" />
                    <span>{lastOrder.status}</span>
                  </div>
                  <div className="text-xs text-slate-200 space-y-1 font-mono-tabular">
                    <div>Número do Pedido: #{lastOrder.id}</div>
                    <div>
                      Itens: {lastOrder.items.map((it) => `${it.quantity}x ${it.name}`).join(', ')}
                    </div>
                    <div>
                      Destinatário: {lastOrder.buyerName} · {lastOrder.city}
                    </div>
                    <div>
                      Total:{' '}
                      {lastOrder.paymentMethod === 'ut_coins'
                        ? `${lastOrder.totalCoins.toLocaleString('pt-BR')} UT Coins`
                        : `R$ ${lastOrder.totalBrl.toLocaleString('pt-BR')}`}
                    </div>
                  </div>
                  {storeState.equippedConsole && (
                    <button
                      type="button"
                      onClick={() => {
                        setCartOpen(false);
                        onSelectConsoleForPlay(storeState.equippedConsole!);
                      }}
                      className="w-full py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer"
                    >
                      Ligar {CONSOLE_PRODUCTS_BY_ID[storeState.equippedConsole].name} &amp; Jogar
                    </button>
                  )}
                </div>
              ) : cart.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <ShoppingBag className="w-10 h-10 text-slate-600 mx-auto" />
                  <p className="text-sm font-semibold text-slate-300">Seu carrinho está vazio</p>
                  <p className="text-xs text-slate-400">
                    Adicione PlayStation 5, Xbox Series X ou Nintendo Switch OLED para continuar.
                  </p>
                </div>
              ) : (
                <form id="console-checkout-form" onSubmit={handleCheckout} className="space-y-5">
                  {/* Cart Items */}
                  <div className="space-y-2.5">
                    {cart.map((item) => {
                      const prod = CONSOLE_PRODUCTS_BY_ID[item.consoleId];
                      const surcharge = getConsoleEditionSurcharge(item.edition);
                      const unitBrl =
                        paymentMethod === 'brl_pix'
                          ? Math.round((prod.priceBrl + surcharge) * 0.94)
                          : prod.priceBrl + surcharge;
                      const unitCoins = prod.priceCoins + Math.round(surcharge * 1.1);
                      return (
                        <div
                          key={`${item.consoleId}:${item.edition}`}
                          className="p-3 rounded-xl bg-[#181b20] border border-white/10 flex items-center gap-3"
                        >
                          <img
                            src={prod.imageUrl}
                            alt={prod.name}
                            referrerPolicy="no-referrer"
                            className="w-16 h-12 rounded-lg object-cover bg-[#101215] shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-white truncate">{prod.name}</div>
                            <div className="text-[11px] text-slate-400 truncate">{item.edition}</div>
                            <div className="font-mono-tabular text-xs font-bold text-emerald-300 mt-1">
                              {paymentMethod === 'ut_coins'
                                ? `${(unitCoins * item.quantity).toLocaleString('pt-BR')} Coins`
                                : `R$ ${(unitBrl * item.quantity).toLocaleString('pt-BR')}`}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.consoleId, item.edition, -1)}
                              className="w-7 h-7 rounded bg-white/8 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                              aria-label="Diminuir quantidade"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center font-mono-tabular text-xs font-bold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.consoleId, item.edition, 1)}
                              className="w-7 h-7 rounded bg-white/8 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                              aria-label="Aumentar quantidade"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(item.consoleId, item.edition, -item.quantity)
                              }
                              className="w-7 h-7 rounded text-rose-400 hover:bg-rose-500/15 flex items-center justify-center cursor-pointer ml-0.5"
                              aria-label="Remover item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Payment Method */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Forma de Pagamento
                    </div>
                    <div className="space-y-2">
                      {PAYMENT_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = paymentMethod === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setPaymentMethod(opt.id)}
                            className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                              active
                                ? 'bg-emerald-500/15 border-emerald-400 text-white'
                                : 'bg-[#181b20] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                              <div>
                                <div className="text-xs font-bold">{opt.label}</div>
                                <div className="text-[11px] text-slate-400">{opt.sub}</div>
                              </div>
                            </div>
                            {active && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Delivery Info */}
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-emerald-400" />
                      Dados de Entrega Expressa
                    </div>
                    <input
                      type="text"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="Nome completo"
                      required
                      className="w-full px-3 py-2 rounded-lg bg-[#181b20] border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-400"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={cep}
                        onChange={(e) => setCep(e.target.value)}
                        placeholder="CEP"
                        required
                        className="w-full px-3 py-2 rounded-lg bg-[#181b20] border border-white/10 text-xs text-white font-mono-tabular focus:outline-none focus:border-emerald-400"
                      />
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Cidade, UF"
                        required
                        className="w-full px-3 py-2 rounded-lg bg-[#181b20] border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-400"
                      />
                    </div>
                  </div>
                </form>
              )}
            </div>

            {cart.length > 0 && !lastOrder && (
              <div className="p-5 border-t border-white/10 bg-[#0d1014] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    {paymentMethod === 'ut_coins' ? 'Saldo UT Coins' : 'Saldo Disponível'}
                  </span>
                  <span className="font-mono-tabular font-bold text-slate-200">
                    {paymentMethod === 'ut_coins'
                      ? `${utCoins.toLocaleString('pt-BR')} Coins`
                      : `R$ ${storeState.balanceBrl.toLocaleString('pt-BR')}`}
                  </span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Total do Pedido
                  </span>
                  <span className="font-mono-tabular text-2xl font-black text-white">
                    {paymentMethod === 'ut_coins'
                      ? `${cartTotals.coins.toLocaleString('pt-BR')} Coins`
                      : `R$ ${cartTotals.brl.toLocaleString('pt-BR')}`}
                  </span>
                </div>
                <button
                  type="submit"
                  form="console-checkout-form"
                  className="w-full py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer transition-colors"
                >
                  Finalizar Compra
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
