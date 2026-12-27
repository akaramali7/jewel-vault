/**
 * Single source of truth for Jewel Vault Pi Shop packs, prices, and booster metadata.
 * Pure JS module with zero browser/Phaser imports so both the client and `/api/*`
 * serverless handlers share the exact same prices and validation rules.
 */

export const SHOP_PACK_SIZE = 3;
export const MAX_START_BOOSTERS = 3;

export const IN_LEVEL_BOOSTER_KEYS = ['hammer', 'shuffle', 'freeSwap'];
export const START_BOOSTER_KEYS = ['lineLaser', 'bomb', 'colorOrb'];
export const ALL_BOOSTER_KEYS = [...IN_LEVEL_BOOSTER_KEYS, ...START_BOOSTER_KEYS];

export const EXTRA_MOVES_ITEM = {
  id: 'extra_moves',
  type: 'extra_moves',
  pricePi: 0.1,
  moves: 5,
};

export const SHOP_ITEMS = [
  {
    id: 'hammer',
    type: 'shop_pack',
    boosterKey: 'hammer',
    category: 'inLevel',
    packSize: SHOP_PACK_SIZE,
    pricePi: 0.1,
    iconKey: 'icon_booster_hammer',
  },
  {
    id: 'shuffle',
    type: 'shop_pack',
    boosterKey: 'shuffle',
    category: 'inLevel',
    packSize: SHOP_PACK_SIZE,
    pricePi: 0.1,
    iconKey: 'icon_booster_shuffle',
  },
  {
    id: 'freeSwap',
    type: 'shop_pack',
    boosterKey: 'freeSwap',
    category: 'inLevel',
    packSize: SHOP_PACK_SIZE,
    pricePi: 0.15,
    iconKey: 'icon_booster_swap',
  },
  {
    id: 'lineLaser',
    type: 'shop_pack',
    boosterKey: 'lineLaser',
    category: 'start',
    packSize: SHOP_PACK_SIZE,
    pricePi: 0.2,
    iconKey: 'icon_booster_line_laser',
  },
  {
    id: 'bomb',
    type: 'shop_pack',
    boosterKey: 'bomb',
    category: 'start',
    packSize: SHOP_PACK_SIZE,
    pricePi: 0.2,
    iconKey: 'icon_booster_bomb',
  },
  {
    id: 'colorOrb',
    type: 'shop_pack',
    boosterKey: 'colorOrb',
    category: 'start',
    packSize: SHOP_PACK_SIZE,
    pricePi: 0.3,
    iconKey: 'bomb_color',
  },
];

export const UNLIMITED_HEARTS_DURATION_MS = 60 * 60 * 1000; // 1 hour

export const HEART_SHOP_ITEMS = [
  {
    id: 'fullHearts',
    type: 'hearts',
    category: 'hearts',
    heartsCount: 5,
    pricePi: 0.2,
    iconKey: 'icon_heart',
  },
  {
    id: 'unlimitedHearts1h',
    type: 'hearts',
    category: 'hearts',
    durationMs: UNLIMITED_HEARTS_DURATION_MS,
    pricePi: 0.5,
    iconKey: 'icon_heart',
  },
];

export const SHOP_ITEMS_BY_ID = Object.freeze(
  SHOP_ITEMS.reduce((acc, item) => {
    acc[item.id] = Object.freeze({ ...item });
    return acc;
  }, {})
);

export const HEART_ITEMS_BY_ID = Object.freeze(
  HEART_SHOP_ITEMS.reduce((acc, item) => {
    acc[item.id] = Object.freeze({ ...item });
    return acc;
  }, {})
);

export function getShopItemById(itemId) {
  if (typeof itemId !== 'string') return null;
  const key = itemId.trim();
  return SHOP_ITEMS_BY_ID[key] || null;
}

export function getHeartItemById(itemId) {
  if (typeof itemId !== 'string') return null;
  const key = itemId.trim();
  return HEART_ITEMS_BY_ID[key] || null;
}

export function isPriceMatch(actual, expected) {
  const numActual = Number(actual);
  const numExpected = Number(expected);
  if (!Number.isFinite(numActual) || !Number.isFinite(numExpected)) return false;
  return Math.abs(numActual - numExpected) < 1e-6;
}

/**
 * Resolves the authoritative expected product and Pi price from a payment payload.
 * Returns `{ ok: true, item }` or `{ ok: false, code, message }`.
 */
export function validatePaymentProduct({ itemId, amount, metadata } = {}) {
  const meta = metadata && typeof metadata === 'object' ? metadata : {};
  const metaType = typeof meta.type === 'string' ? meta.type.trim() : '';
  const metaItemId = typeof meta.itemId === 'string' ? meta.itemId.trim() : '';
  const bodyItemId = typeof itemId === 'string' ? itemId.trim() : '';
  if (bodyItemId && metaItemId && bodyItemId !== metaItemId) {
    return {
      ok: false,
      code: 'item_mismatch',
      message: 'Payment item does not match metadata.',
    };
  }
  const resolvedId = bodyItemId || metaItemId;

  if (resolvedId === EXTRA_MOVES_ITEM.id || metaType === EXTRA_MOVES_ITEM.type) {
    if (resolvedId && resolvedId !== EXTRA_MOVES_ITEM.id) {
      return {
        ok: false,
        code: 'item_mismatch',
        message: 'Payment item does not match metadata type.',
      };
    }
    if (metaType && metaType !== EXTRA_MOVES_ITEM.type) {
      return {
        ok: false,
        code: 'item_mismatch',
        message: 'Payment metadata type does not match item.',
      };
    }
    if (amount === undefined || amount === null || !isPriceMatch(amount, EXTRA_MOVES_ITEM.pricePi)) {
      return {
        ok: false,
        code: 'invalid_amount',
        message: 'Payment amount does not match the price for +5 Moves.',
      };
    }
    return {
      ok: true,
      item: {
        id: EXTRA_MOVES_ITEM.id,
        type: EXTRA_MOVES_ITEM.type,
        pricePi: EXTRA_MOVES_ITEM.pricePi,
        quantity: EXTRA_MOVES_ITEM.moves,
      },
    };
  }

  const heartItem = getHeartItemById(resolvedId);
  if (heartItem) {
    if (metaType && metaType !== heartItem.type) {
      return {
        ok: false,
        code: 'item_mismatch',
        message: 'Payment metadata type does not match heart item.',
      };
    }
    if (amount === undefined || amount === null || !isPriceMatch(amount, heartItem.pricePi)) {
      return {
        ok: false,
        code: 'invalid_amount',
        message: 'Payment amount does not match the configured heart price.',
      };
    }
    const grantItem = {
      id: heartItem.id,
      type: heartItem.type,
      pricePi: heartItem.pricePi,
      quantity: heartItem.heartsCount || 1,
    };
    if (heartItem.durationMs) {
      grantItem.durationMs = heartItem.durationMs;
    }
    return { ok: true, item: grantItem };
  }

  const pack = getShopItemById(resolvedId);
  if (!pack) {
    return {
      ok: false,
      code: 'invalid_item',
      message: 'Unknown or missing shop item.',
    };
  }

  if (metaType && metaType !== pack.type) {
    return {
      ok: false,
      code: 'item_mismatch',
      message: 'Payment metadata type does not match shop pack.',
    };
  }

  if (amount === undefined || amount === null || !isPriceMatch(amount, pack.pricePi)) {
    return {
      ok: false,
      code: 'invalid_amount',
      message: 'Payment amount does not match the configured shop price.',
    };
  }

  return {
    ok: true,
    item: {
      id: pack.id,
      type: pack.type,
      boosterKey: pack.boosterKey,
      pricePi: pack.pricePi,
      quantity: pack.packSize,
    },
  };
}
