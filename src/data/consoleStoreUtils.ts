import {
  ConsoleButtonScheme,
  ConsoleModelId,
  ConsoleOrderRecord,
  ConsolePaymentMethod,
  ConsoleProduct,
  ConsoleStoreState,
} from '../types/football';

export const CONSOLE_STORE_STORAGE_KEY = 'fsm_br_console_store_v1';

export const CONSOLE_PRODUCTS: ConsoleProduct[] = [
  {
    id: 'ps5',
    brand: 'Sony Interactive',
    name: 'PlayStation 5',
    subtitle: 'SSD Ultra-Rápido · DualSense Háptico · Ray Tracing 4K 120Hz',
    imageUrl: '/src/assets/images/console_ps5_studio_1796757414526.jpg',
    priceBrl: 3799,
    priceCoins: 4500,
    storageOptions: ['825 GB Edição Padrão', '1 TB Slim + Bundle Mundial 26 (+R$ 350)'],
    controllerName: 'DualSense Sem Fio (Gatilhos Adaptáveis)',
    specs: {
      cpuGpu: 'AMD Ryzen Zen 2 · RDNA 2 10.28 TFLOPS',
      resolution: '4K HDR até 120 FPS',
      storage: 'SSD NVMe 825 GB / 1 TB (5.5 GB/s)',
      feature: 'Feedback Háptico DualSense em chutes, traves e desarmes',
    },
    perks: [
      'Legenda oficial PlayStation (✕ · △ · ▢ · ◯ · R2) nas partidas 3D',
      'Vibração háptica em finalizações fortes, bola na trave e gols',
      'Bônus de +1.000 UT Coins creditados ao concluir a compra',
    ],
    utBonusCoinsOnPurchase: 1000,
    accentHex: '#3b82f6',
    buttonScheme: {
      pass: '✕',
      through: '△',
      shoot: '▢',
      sprint: 'R2',
      switchPlayer: 'L1',
      skillMove: 'R3',
      finesse: 'R1+▢',
    },
  },
  {
    id: 'xbox_series_x',
    brand: 'Microsoft Xbox',
    name: 'Xbox Series X',
    subtitle: '12 TFLOPS 4K Nativo · Quick Resume · Velocity Architecture',
    imageUrl: '/src/assets/images/console_xbox_series_x_studio_1796757414024.jpg',
    priceBrl: 4349,
    priceCoins: 5200,
    storageOptions: ['1 TB Carbon Black', '2 TB Galaxy Edition + Controle Elite (+R$ 500)'],
    controllerName: 'Xbox Wireless Controller (Carbon Black)',
    specs: {
      cpuGpu: '8x Zen 2 @ 3.8 GHz · RDNA 2 12 TFLOPS',
      resolution: '4K Nativo · 60/120 FPS Dolby Vision',
      storage: 'SSD NVMe Customizado 1 TB / 2 TB',
      feature: 'Quick Resume instantâneo entre Modo Carreira e Ultimate Team',
    },
    perks: [
      'Legenda oficial Xbox (A · Y · X · B · RT) nas partidas 3D',
      'Vibração nos gatilhos de impulso em arrancadas e chutes potentes',
      'Bônus de +1.250 UT Coins creditados ao concluir a compra',
    ],
    utBonusCoinsOnPurchase: 1250,
    accentHex: '#10b981',
    buttonScheme: {
      pass: 'A',
      through: 'Y',
      shoot: 'X',
      sprint: 'RT',
      switchPlayer: 'LB',
      skillMove: 'RS',
      finesse: 'RB+X',
    },
  },
  {
    id: 'switch_oled',
    brand: 'Nintendo',
    name: 'Nintendo Switch OLED',
    subtitle: 'Tela OLED 7" Vibrante · Modo TV + Portátil · Joy-Con Brancos',
    imageUrl: '/src/assets/images/console_switch_oled_studio_1796757415727.jpg',
    priceBrl: 2499,
    priceCoins: 3200,
    storageOptions: ['64 GB Dock Branco Padrão', '64 GB + Cartão 256 GB + Pro Controller (+R$ 300)'],
    controllerName: 'Par de Joy-Con Brancos + Alça',
    specs: {
      cpuGpu: 'NVIDIA Custom Tegra · Áudio Aprimorado',
      resolution: 'Tela OLED 7" 720p Portátil / 1080p na Base TV',
      storage: '64 GB Internos + Dock com Porta LAN',
      feature: 'Moldura Portátil com Joy-Con laterais ativos durante o jogo 3D',
    },
    perks: [
      'Botões Joy-Con (B · X · Y · A · ZR) + modo portátil direto na partida',
      'Leve para o Mundo Aberto e jogue amistosos em qualquer estado',
      'Bônus de +800 UT Coins creditados ao concluir a compra',
    ],
    utBonusCoinsOnPurchase: 800,
    accentHex: '#ef4444',
    buttonScheme: {
      pass: 'B',
      through: 'X',
      shoot: 'Y',
      sprint: 'ZR',
      switchPlayer: 'L',
      skillMove: 'R3',
      finesse: 'R+Y',
    },
  },
];

export const CONSOLE_PRODUCTS_BY_ID: Record<ConsoleModelId, ConsoleProduct> = {
  ps5: CONSOLE_PRODUCTS[0],
  xbox_series_x: CONSOLE_PRODUCTS[1],
  switch_oled: CONSOLE_PRODUCTS[2],
};

export const DEFAULT_CONSOLE_BUTTON_SCHEME: ConsoleButtonScheme = {
  pass: '✕ / A',
  through: '△ / Y',
  shoot: '▢ / X',
  sprint: 'R2 / RT',
  switchPlayer: 'L1 / LB',
  skillMove: 'R3',
  finesse: 'R1+▢',
};

export function createInitialConsoleStoreState(): ConsoleStoreState {
  return {
    balanceBrl: 9500,
    ownedConsoles: [],
    equippedConsole: null,
    hapticsEnabled: true,
    switchHandheldHud: true,
    orders: [],
  };
}

export function getConsoleEditionSurcharge(edition: string): number {
  if (edition.includes('+R$ 500')) return 500;
  if (edition.includes('+R$ 350')) return 350;
  if (edition.includes('+R$ 300')) return 300;
  return 0;
}

export function completeConsoleCheckout(params: {
  store: ConsoleStoreState;
  utCoins: number;
  cartItems: { consoleId: ConsoleModelId; edition: string; quantity: number }[];
  paymentMethod: ConsolePaymentMethod;
  buyerName: string;
  cep: string;
  city: string;
}): {
  ok: boolean;
  message: string;
  nextStore: ConsoleStoreState;
  nextUtCoins: number;
  order?: ConsoleOrderRecord;
} {
  const { store, utCoins, cartItems, paymentMethod, buyerName, cep, city } = params;
  if (cartItems.length === 0) {
    return { ok: false, message: 'Seu carrinho está vazio.', nextStore: store, nextUtCoins: utCoins };
  }

  let totalBrl = 0;
  let totalCoins = 0;
  let bonusUtCoins = 0;
  const orderItems: ConsoleOrderRecord['items'] = [];

  for (const item of cartItems) {
    const product = CONSOLE_PRODUCTS_BY_ID[item.consoleId];
    if (!product) continue;
    const surcharge = getConsoleEditionSurcharge(item.edition);
    const unitBrl =
      paymentMethod === 'brl_pix'
        ? Math.round((product.priceBrl + surcharge) * 0.94)
        : product.priceBrl + surcharge;
    const unitCoins = product.priceCoins + Math.round(surcharge * 1.1);
    totalBrl += unitBrl * item.quantity;
    totalCoins += unitCoins * item.quantity;
    if (!store.ownedConsoles.includes(product.id)) {
      bonusUtCoins += product.utBonusCoinsOnPurchase;
    }
    orderItems.push({
      consoleId: product.id,
      name: product.name,
      edition: item.edition,
      quantity: item.quantity,
      unitPriceBrl: unitBrl,
      unitPriceCoins: unitCoins,
    });
  }

  if (paymentMethod === 'ut_coins') {
    if (utCoins < totalCoins) {
      return {
        ok: false,
        message: `UT Coins insuficientes (${utCoins.toLocaleString('pt-BR')} disponíveis para ${totalCoins.toLocaleString('pt-BR')} necessários).`,
        nextStore: store,
        nextUtCoins: utCoins,
      };
    }
  } else {
    if (store.balanceBrl < totalBrl) {
      return {
        ok: false,
        message: `Saldo em reais insuficiente (R$ ${store.balanceBrl.toLocaleString('pt-BR')} disponíveis).`,
        nextStore: store,
        nextUtCoins: utCoins,
      };
    }
  }

  const newlyOwned = Array.from(
    new Set<ConsoleModelId>([
      ...store.ownedConsoles,
      ...orderItems.map((it) => it.consoleId),
    ])
  );
  const firstPurchased = orderItems[0]?.consoleId ?? store.equippedConsole;

  const order: ConsoleOrderRecord = {
    id: `M26-${Math.floor(100000 + Math.random() * 899999)}`,
    createdAt: new Date().toISOString(),
    items: orderItems,
    paymentMethod,
    totalBrl: paymentMethod === 'ut_coins' ? 0 : totalBrl,
    totalCoins: paymentMethod === 'ut_coins' ? totalCoins : 0,
    buyerName: buyerName.trim() || 'Craque Mundial 26',
    cep: cep.trim() || '20040-020',
    city: city.trim() || 'Rio de Janeiro, RJ',
    status: 'Pedido Confirmado — Console Entregue na Sua Coleção',
  };

  const nextStore: ConsoleStoreState = {
    ...store,
    balanceBrl: paymentMethod === 'ut_coins' ? store.balanceBrl : store.balanceBrl - totalBrl,
    ownedConsoles: newlyOwned,
    equippedConsole: firstPurchased,
    orders: [order, ...store.orders].slice(0, 12),
  };

  const nextUtCoins =
    paymentMethod === 'ut_coins' ? utCoins - totalCoins + bonusUtCoins : utCoins + bonusUtCoins;

  return {
    ok: true,
    message: `${order.id} confirmado! Console pronto para jogar${
      bonusUtCoins > 0 ? ` (+${bonusUtCoins.toLocaleString('pt-BR')} UT Coins bônus)` : ''
    }.`,
    nextStore,
    nextUtCoins,
    order,
  };
}
