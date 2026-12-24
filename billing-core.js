/* Pure billing catalog, spend-only Credits wallet, and store-rail helpers.
   No DOM and no storage. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LifeHubBillingCore = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  const PLAY_BILLING = 'https://play.google.com/billing';
  const MICROSOFT_BILLING = 'https://store.microsoft.com/billing';
  const PREMIUM_SKU = 'lifehub_premium_monthly';
  const PREMIUM_CREDIT_COST = 99;
  const LEDGER_CAP = 40;
  const MONTH_MS = 30 * 86400000;
  const STORE_METHODS = Object.freeze([PLAY_BILLING, MICROSOFT_BILLING]);

  const CATALOG = Object.freeze({
    lifehub_premium_monthly: Object.freeze({
      id: 'lifehub_premium_monthly',
      kind: 'subscription',
      priceUsd: 0.99,
      period: 'month',
      credits: 0
    }),
    lifehub_credits_100: Object.freeze({
      id: 'lifehub_credits_100',
      kind: 'credits',
      credits: 100,
      priceUsd: 1
    }),
    lifehub_credits_500: Object.freeze({
      id: 'lifehub_credits_500',
      kind: 'credits',
      credits: 500,
      priceUsd: 5
    }),
    lifehub_credits_1000: Object.freeze({
      id: 'lifehub_credits_1000',
      kind: 'credits',
      credits: 1000,
      priceUsd: 10
    }),
    lifehub_credits_2000: Object.freeze({
      id: 'lifehub_credits_2000',
      kind: 'credits',
      credits: 2000,
      priceUsd: 20
    })
  });
  const CREDIT_PACKS = Object.freeze([
    CATALOG.lifehub_credits_100,
    CATALOG.lifehub_credits_500,
    CATALOG.lifehub_credits_1000,
    CATALOG.lifehub_credits_2000
  ]);
  const SPEND_PURPOSES = Object.freeze(['premium', 'cosmetics', 'cosmetic', 'marketplace', 'trade', 'voucher', 'partner']);
  const CASH_OUT = /cash[\s_-]*out|withdraw(?:al)?|payout|off[\s_-]*ramp|redeem[\s_-]*cash|bank[\s_-]*transfer|bank[\s_-]*cash/i;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }
  function asInt(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return Math.trunc(n);
  }
  function makeId(prefix, at) {
    return prefix + '_' + String(at || Date.now()) + '_' + Math.random().toString(36).slice(2, 8);
  }
  function productById(id) {
    return CATALOG[String(id || '')] || null;
  }
  function creditPackById(id) {
    const item = productById(id);
    return item && item.kind === 'credits' ? item : null;
  }
  function freezeEntry(entry) {
    return Object.freeze(entry);
  }
  function normalizeLedgerEntry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = String(raw.id || '').trim();
    const type = raw.type === 'spend' ? 'spend' : raw.type === 'credit' ? 'credit' : raw.type === 'topup' ? 'topup' : '';
    const amount = asInt(raw.amount);
    if (!id || !type || amount <= 0) return null;
    const entry = {
      id,
      type,
      amount,
      at: Number.isFinite(Number(raw.at)) ? Number(raw.at) : 0
    };
    if (raw.packId) entry.packId = String(raw.packId);
    if (raw.purpose) entry.purpose = String(raw.purpose);
    if (raw.rail) entry.rail = String(raw.rail);
    if (raw.token) entry.token = String(raw.token);
    return freezeEntry(entry);
  }
  function capLedger(list) {
    const rows = Array.isArray(list) ? list : [];
    return rows.length > LEDGER_CAP ? rows.slice(rows.length - LEDGER_CAP) : rows;
  }
  function normalizeWallet(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const ledger = [];
    (Array.isArray(src.ledger) ? src.ledger : []).forEach(row => {
      const entry = normalizeLedgerEntry(row);
      if (entry) ledger.push(entry);
    });
    return {
      balance: Math.max(0, asInt(src.balance)),
      ledger: capLedger(ledger)
    };
  }
  function fail(wallet, error) {
    return { ok: false, error, wallet: normalizeWallet(wallet) };
  }
  function topUpCredits(wallet, packId, meta) {
    const current = normalizeWallet(wallet);
    const pack = creditPackById(packId);
    if (!pack) return fail(current, 'unknown-pack');
    const at = meta && Number.isFinite(Number(meta.at)) ? Number(meta.at) : Date.now();
    const entry = freezeEntry({
      id: String((meta && meta.id) || makeId('topup', at)),
      type: 'topup',
      amount: pack.credits,
      at,
      packId: pack.id,
      rail: String((meta && meta.rail) || 'preview'),
      token: meta && meta.token ? String(meta.token) : ''
    });
    if (!entry.token) {
      const clean = clone(entry);
      delete clean.token;
      return {
        ok: true,
        wallet: {
          balance: current.balance + pack.credits,
          ledger: capLedger(current.ledger.concat([freezeEntry(clean)]))
        }
      };
    }
    return {
      ok: true,
      wallet: {
        balance: current.balance + pack.credits,
        ledger: capLedger(current.ledger.concat([entry]))
      }
    };
  }
  function normalizePurpose(purpose) {
    return String(purpose || '').trim().toLowerCase();
  }
  function allowedPurpose(purpose) {
    const p = normalizePurpose(purpose);
    if (!p) return false;
    if (CASH_OUT.test(p)) return false;
    return SPEND_PURPOSES.indexOf(p) >= 0;
  }
  function spendCredits(wallet, amount, purpose, meta) {
    const current = normalizeWallet(wallet);
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0 || Math.trunc(n) !== n) return fail(current, 'invalid-amount');
    if (!allowedPurpose(purpose)) return fail(current, CASH_OUT.test(normalizePurpose(purpose)) ? 'cash-out' : 'invalid-purpose');
    if (current.balance < n) return fail(current, 'insufficient');
    const at = meta && Number.isFinite(Number(meta.at)) ? Number(meta.at) : Date.now();
    const entry = freezeEntry({
      id: String((meta && meta.id) || makeId('spend', at)),
      type: 'spend',
      amount: n,
      at,
      purpose: normalizePurpose(purpose)
    });
    return {
      ok: true,
      wallet: {
        balance: current.balance - n,
        ledger: capLedger(current.ledger.concat([entry]))
      }
    };
  }
  function creditWallet(wallet, amount, purpose, meta) {
    const current = normalizeWallet(wallet);
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0 || Math.trunc(n) !== n) return fail(current, 'invalid-amount');
    if (!allowedPurpose(purpose)) return fail(current, CASH_OUT.test(normalizePurpose(purpose)) ? 'cash-out' : 'invalid-purpose');
    const at = meta && Number.isFinite(Number(meta.at)) ? Number(meta.at) : Date.now();
    const entry = freezeEntry({
      id: String((meta && meta.id) || makeId('credit', at)),
      type: 'credit',
      amount: n,
      at,
      purpose: normalizePurpose(purpose)
    });
    return {
      ok: true,
      wallet: {
        balance: current.balance + n,
        ledger: capLedger(current.ledger.concat([entry]))
      }
    };
  }
  function legacyMarketAmount(market) {
    const src = market && typeof market === 'object' ? market : {};
    const credits = Math.max(0, asInt(src.credits));
    if (credits > 0) return credits;
    return Math.max(0, asInt(src.coins));
  }
  function migrateMarketCredits(wallet, market, opts) {
    const current = normalizeWallet(wallet);
    const src = market && typeof market === 'object' ? clone(market) : {};
    const already = !!(opts && opts.already);
    if (already) {
      src.credits = 0;
      return { ok: true, migrated: 0, already: true, wallet: current, market: src };
    }
    const amount = legacyMarketAmount(src);
    let nextWallet = current;
    if (amount > 0) {
      const credited = creditWallet(current, amount, 'marketplace', {
        at: opts && Number.isFinite(Number(opts.at)) ? Number(opts.at) : Date.now(),
        id: (opts && opts.id) || 'migrate_market'
      });
      if (!credited.ok) return { ok: false, error: credited.error, migrated: 0, already: false, wallet: current, market: src };
      nextWallet = credited.wallet;
    }
    src.credits = 0;
    src.coins = 0;
    return { ok: true, migrated: amount, already: true, wallet: nextWallet, market: src };
  }
  function normalizeVoucher(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = String(raw.id || '').trim();
    const cost = asInt(raw.cost);
    if (!id || cost <= 0) return null;
    return {
      id,
      cost,
      text: String(raw.text || '')
    };
  }
  function redeemVoucher(wallet, voucher, meta) {
    const current = normalizeWallet(wallet);
    const row = normalizeVoucher(voucher);
    if (!row) return fail(current, 'invalid-voucher');
    return spendCredits(current, row.cost, 'voucher', meta);
  }
  function previewRail() {
    return { mode: 'preview', live: false, method: null, service: null };
  }
  function getterFrom(env) {
    if (!env || typeof env !== 'object') return null;
    if (typeof env.getDigitalGoodsService === 'function') return env.getDigitalGoodsService.bind(env);
    const host = env.window;
    if (host && typeof host.getDigitalGoodsService === 'function') return host.getDigitalGoodsService.bind(host);
    return null;
  }
  async function detectBillingRail(env) {
    const getter = getterFrom(env);
    if (!getter) return previewRail();
    for (const method of STORE_METHODS) {
      try {
        const service = await getter(method);
        if (service) {
          return {
            mode: method === PLAY_BILLING ? 'play' : 'microsoft',
            live: true,
            method,
            service
          };
        }
      } catch (e) {}
    }
    return previewRail();
  }
  function purchaseSku(row) {
    if (!row || typeof row !== 'object') return '';
    return String(row.itemId || row.sku || row.productId || '');
  }
  function planIsActive(plan, now) {
    if (!plan || plan.tier !== 'premium') return false;
    if (plan.status === 'cancelled') return !!(plan.renews && now < plan.renews);
    return true;
  }
  function reconcileStoreEntitlements(plan, purchases, now) {
    const current = plan && typeof plan === 'object' ? clone(plan) : { tier: 'free' };
    const ts = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const list = Array.isArray(purchases) ? purchases : [];
    const premiumBuy = list.find(row => purchaseSku(row) === PREMIUM_SKU) || null;
    if (planIsActive(current, ts)) return current;
    if (!premiumBuy) return current;
    const token = String(premiumBuy.purchaseToken || premiumBuy.token || '');
    return {
      tier: 'premium',
      status: 'active',
      since: ts,
      renews: ts + MONTH_MS,
      receipt: token || current.receipt || '',
      source: 'store',
      storeToken: token
    };
  }

  return {
    PLAY_BILLING,
    MICROSOFT_BILLING,
    PREMIUM_SKU,
    PREMIUM_CREDIT_COST,
    LEDGER_CAP,
    CATALOG,
    CREDIT_PACKS,
    productById,
    creditPackById,
    normalizeWallet,
    topUpCredits,
    spendCredits,
    creditWallet,
    migrateMarketCredits,
    normalizeVoucher,
    redeemVoucher,
    detectBillingRail,
    reconcileStoreEntitlements
  };
});
