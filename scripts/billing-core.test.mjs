import assert from 'assert';
import fs from 'fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const core = require('../billing-core.js');

const PLAY = 'https://play.google.com/billing';
const MICROSOFT = 'https://store.microsoft.com/billing';
const MONTH_MS = 30 * 86400000;
const NOW = Date.parse('2026-12-22T00:00:00.000Z');

assert.equal(core.PLAY_BILLING, PLAY);
assert.equal(core.MICROSOFT_BILLING, MICROSOFT);
assert.equal(core.PREMIUM_SKU, 'lifehub_premium_monthly');
assert.equal(core.PREMIUM_CREDIT_COST, 99);
assert.equal(core.LEDGER_CAP, 40);

assert.equal(core.CATALOG.lifehub_premium_monthly.id, 'lifehub_premium_monthly');
assert.equal(core.CATALOG.lifehub_premium_monthly.kind, 'subscription');
assert.equal(core.CATALOG.lifehub_premium_monthly.priceUsd, 0.99);
assert.equal(core.CATALOG.lifehub_premium_monthly.period, 'month');
assert.equal(core.CATALOG.lifehub_credits_100.credits, 100);
assert.equal(core.CATALOG.lifehub_credits_100.priceUsd, 1);
assert.equal(core.CATALOG.lifehub_credits_500.credits, 500);
assert.equal(core.CATALOG.lifehub_credits_500.priceUsd, 5);
assert.equal(core.CATALOG.lifehub_credits_1000.credits, 1000);
assert.equal(core.CATALOG.lifehub_credits_1000.priceUsd, 10);
assert.equal(core.CATALOG.lifehub_credits_2000.credits, 2000);
assert.equal(core.CATALOG.lifehub_credits_2000.priceUsd, 20);
assert.deepStrictEqual(core.CREDIT_PACKS.map(p => p.id), [
  'lifehub_credits_100',
  'lifehub_credits_500',
  'lifehub_credits_1000',
  'lifehub_credits_2000'
]);
assert.equal(core.productById('lifehub_premium_monthly').priceUsd, 0.99);
assert.equal(core.productById('missing'), null);
assert.equal(core.creditPackById('lifehub_credits_500').credits, 500);
assert.equal(core.creditPackById('lifehub_premium_monthly'), null);

const empty = core.normalizeWallet(null);
assert.equal(empty.balance, 0);
assert.deepStrictEqual(empty.ledger, []);
assert.equal(core.normalizeWallet({ balance: -12, ledger: 'nope' }).balance, 0);
assert.equal(core.normalizeWallet({ balance: 10.9 }).balance, 10);
assert.equal(core.normalizeWallet({ balance: '25' }).balance, 25);

const seeded = core.normalizeWallet({
  balance: 40,
  ledger: [
    { id: 'a', type: 'topup', amount: 100, at: NOW, packId: 'lifehub_credits_100' },
    { id: '', type: 'spend', amount: 10 },
    null
  ]
});
assert.equal(seeded.balance, 40);
assert.equal(seeded.ledger.length, 1);
assert.equal(seeded.ledger[0].id, 'a');

const original = core.normalizeWallet({ balance: 0, ledger: [] });
const topped = core.topUpCredits(original, 'lifehub_credits_100', { at: NOW, rail: 'preview', id: 't1' });
assert.equal(topped.ok, true);
assert.equal(topped.wallet.balance, 100);
assert.equal(original.balance, 0);
assert.equal(topped.wallet.ledger.length, 1);
assert.equal(topped.wallet.ledger[0].type, 'topup');
assert.equal(topped.wallet.ledger[0].amount, 100);
assert.equal(topped.wallet.ledger[0].packId, 'lifehub_credits_100');
assert.equal(topped.wallet.ledger[0].rail, 'preview');
assert.equal(Object.isFrozen(topped.wallet.ledger[0]), true);

const topped500 = core.topUpCredits(topped.wallet, 'lifehub_credits_500', { at: NOW + 1, id: 't2' });
assert.equal(topped500.ok, true);
assert.equal(topped500.wallet.balance, 600);

assert.equal(core.topUpCredits(topped.wallet, 'lifehub_premium_monthly', { at: NOW }).ok, false);
assert.equal(core.topUpCredits(topped.wallet, 'unknown_pack', { at: NOW }).ok, false);
assert.equal(core.topUpCredits(topped.wallet, '', { at: NOW }).wallet.balance, 100);

const spent = core.spendCredits(topped.wallet, 99, 'premium', { at: NOW + 2, id: 's1' });
assert.equal(spent.ok, true);
assert.equal(spent.wallet.balance, 1);
assert.equal(topped.wallet.balance, 100);
assert.equal(spent.wallet.ledger[spent.wallet.ledger.length - 1].type, 'spend');
assert.equal(spent.wallet.ledger[spent.wallet.ledger.length - 1].purpose, 'premium');
assert.equal(spent.wallet.ledger[spent.wallet.ledger.length - 1].amount, 99);

assert.equal(core.spendCredits(topped.wallet, 0, 'premium').ok, false);
assert.equal(core.spendCredits(topped.wallet, -5, 'premium').ok, false);
assert.equal(core.spendCredits(topped.wallet, 1.5, 'premium').ok, false);
assert.equal(core.spendCredits(topped.wallet, 101, 'premium').ok, false);
assert.equal(core.spendCredits(topped.wallet, 10, '').ok, false);
assert.equal(core.spendCredits(topped.wallet, 10, 'cash-out').ok, false);
assert.equal(core.spendCredits(topped.wallet, 10, 'cashout').ok, false);
assert.equal(core.spendCredits(topped.wallet, 10, 'withdraw').ok, false);
assert.equal(core.spendCredits(topped.wallet, 10, 'withdrawal').ok, false);
assert.equal(core.spendCredits(topped.wallet, 10, 'payout').ok, false);
assert.equal(core.spendCredits(topped.wallet, 10, 'bank transfer').ok, false);
assert.equal(core.spendCredits(topped.wallet, 10, 'redeem cash').ok, false);
assert.equal(core.spendCredits(topped.wallet, 10, 'cosmetics').ok, true);
assert.equal(core.spendCredits(topped.wallet, 10, 'marketplace').ok, true);
assert.equal(core.spendCredits(topped.wallet, 10, 'voucher').ok, true);
assert.equal(core.spendCredits(topped.wallet, 10, 'unknown-purpose').ok, false);

const credited = core.creditWallet(topped.wallet, 25, 'marketplace', { at: NOW + 3, id: 'c1' });
assert.equal(credited.ok, true);
assert.equal(credited.wallet.balance, 125);
assert.equal(topped.wallet.balance, 100);
assert.equal(credited.wallet.ledger[credited.wallet.ledger.length - 1].type, 'credit');
assert.equal(credited.wallet.ledger[credited.wallet.ledger.length - 1].purpose, 'marketplace');
assert.equal(credited.wallet.ledger[credited.wallet.ledger.length - 1].amount, 25);
assert.equal(Object.isFrozen(credited.wallet.ledger[credited.wallet.ledger.length - 1]), true);

const traded = core.creditWallet(credited.wallet, 10, 'trade', { at: NOW + 4, id: 'c2' });
assert.equal(traded.ok, true);
assert.equal(traded.wallet.balance, 135);

assert.equal(core.creditWallet(topped.wallet, 0, 'marketplace').ok, false);
assert.equal(core.creditWallet(topped.wallet, -4, 'marketplace').ok, false);
assert.equal(core.creditWallet(topped.wallet, 1.5, 'marketplace').ok, false);
assert.equal(core.creditWallet(topped.wallet, 10, '').ok, false);
assert.equal(core.creditWallet(topped.wallet, 10, 'cash-out').ok, false);
assert.equal(core.creditWallet(topped.wallet, 10, 'payout').ok, false);
assert.equal(core.creditWallet(topped.wallet, 10, 'withdraw').ok, false);
assert.equal(core.creditWallet(topped.wallet, 10, 'unknown-purpose').ok, false);
assert.equal(core.creditWallet(topped.wallet, 10, 'cash-out').error, 'cash-out');

const fromCoins = core.migrateMarketCredits({ balance: 40, ledger: [] }, { coins: 15, credits: 0 });
assert.equal(fromCoins.ok, true);
assert.equal(fromCoins.migrated, 15);
assert.equal(fromCoins.wallet.balance, 55);
assert.equal(fromCoins.market.coins, 0);
assert.equal(fromCoins.market.credits, 0);
assert.equal(fromCoins.already, true);

const fromCredits = core.migrateMarketCredits({ balance: 10, ledger: [] }, { credits: 22 });
assert.equal(fromCredits.ok, true);
assert.equal(fromCredits.migrated, 22);
assert.equal(fromCredits.wallet.balance, 32);
assert.equal(fromCredits.market.credits, 0);

const preferCredits = core.migrateMarketCredits({ balance: 0, ledger: [] }, { credits: 8, coins: 99 });
assert.equal(preferCredits.migrated, 8);
assert.equal(preferCredits.wallet.balance, 8);

const again = core.migrateMarketCredits(fromCoins.wallet, fromCoins.market, { already: true });
assert.equal(again.ok, true);
assert.equal(again.migrated, 0);
assert.equal(again.wallet.balance, 55);

const emptyMarket = core.migrateMarketCredits({ balance: 7, ledger: [] }, null);
assert.equal(emptyMarket.ok, true);
assert.equal(emptyMarket.migrated, 0);
assert.equal(emptyMarket.wallet.balance, 7);

const voucher = core.normalizeVoucher({ id: 'sample-cafe-voucher', cost: 20, text: 'Placeholder voucher. Not a real offer.' });
assert.equal(voucher.id, 'sample-cafe-voucher');
assert.equal(voucher.cost, 20);
assert.equal(core.normalizeVoucher(null), null);
assert.equal(core.normalizeVoucher({ id: '', cost: 20 }), null);
assert.equal(core.normalizeVoucher({ id: 'x', cost: 0 }), null);

const voucherWallet = core.normalizeWallet({ balance: 50, ledger: [] });
const redeemed = core.redeemVoucher(voucherWallet, voucher, { at: NOW + 5, id: 'v1' });
assert.equal(redeemed.ok, true);
assert.equal(redeemed.wallet.balance, 30);
assert.equal(voucherWallet.balance, 50);
assert.equal(redeemed.wallet.ledger[0].type, 'spend');
assert.equal(redeemed.wallet.ledger[0].purpose, 'voucher');
assert.equal(redeemed.wallet.ledger[0].amount, 20);
assert.equal(core.redeemVoucher(voucherWallet, { id: 'x', cost: 80 }).ok, false);
assert.equal(core.redeemVoucher(voucherWallet, { id: 'x', cost: 80 }).error, 'insufficient');
assert.equal(core.spendCredits(voucherWallet, 20, 'voucher').ok, true);

let capped = core.normalizeWallet({ balance: 0, ledger: [] });
for (let i = 0; i < 45; i++) {
  const next = core.topUpCredits(capped, 'lifehub_credits_100', { at: NOW + i, id: 'cap' + i });
  assert.equal(next.ok, true);
  capped = next.wallet;
}
assert.equal(capped.ledger.length, 40);
assert.equal(capped.ledger[0].id, 'cap5');
assert.equal(capped.ledger[39].id, 'cap44');
assert.equal(capped.balance, 4500);

const preview = await core.detectBillingRail({});
assert.equal(preview.mode, 'preview');
assert.equal(preview.live, false);
assert.equal(preview.method, null);

const missingApi = await core.detectBillingRail({ getDigitalGoodsService: null });
assert.equal(missingApi.mode, 'preview');

const playRail = await core.detectBillingRail({
  async getDigitalGoodsService(method) {
    if (method === PLAY) return { id: 'play-service' };
    throw new Error('unsupported');
  }
});
assert.equal(playRail.mode, 'play');
assert.equal(playRail.live, true);
assert.equal(playRail.method, PLAY);
assert.equal(playRail.service.id, 'play-service');

const msRail = await core.detectBillingRail({
  async getDigitalGoodsService(method) {
    if (method === MICROSOFT) return { id: 'ms-service' };
    throw new Error('unsupported');
  }
});
assert.equal(msRail.mode, 'microsoft');
assert.equal(msRail.live, true);
assert.equal(msRail.method, MICROSOFT);

const bothFail = await core.detectBillingRail({
  async getDigitalGoodsService() { throw new Error('no store'); }
});
assert.equal(bothFail.mode, 'preview');
assert.equal(bothFail.live, false);

const windowRail = await core.detectBillingRail({
  window: {
    async getDigitalGoodsService(method) {
      if (method === PLAY) return { id: 'from-window' };
      throw new Error('no');
    }
  }
});
assert.equal(windowRail.mode, 'play');
assert.equal(windowRail.service.id, 'from-window');

const freePlan = { tier: 'free' };
const restored = core.reconcileStoreEntitlements(freePlan, [
  { itemId: 'lifehub_premium_monthly', purchaseToken: 'tok_1' }
], NOW);
assert.equal(restored.tier, 'premium');
assert.equal(restored.status, 'active');
assert.equal(restored.source, 'store');
assert.equal(restored.receipt, 'tok_1');
assert.equal(restored.since, NOW);
assert.equal(restored.renews, NOW + MONTH_MS);
assert.equal(freePlan.tier, 'free');

const activePlan = {
  tier: 'premium',
  status: 'active',
  since: NOW - 86400000,
  renews: NOW + 10 * 86400000,
  receipt: 'local_keep'
};
const kept = core.reconcileStoreEntitlements(activePlan, [
  { itemId: 'lifehub_premium_monthly', purchaseToken: 'tok_store' }
], NOW);
assert.equal(kept.tier, 'premium');
assert.equal(kept.status, 'active');
assert.equal(kept.since, activePlan.since);
assert.equal(kept.renews, activePlan.renews);
assert.equal(kept.receipt, 'local_keep');

const cancelledStillOn = {
  tier: 'premium',
  status: 'cancelled',
  since: NOW - 86400000,
  renews: NOW + 5 * 86400000,
  receipt: 'cancel_keep'
};
const keptCancel = core.reconcileStoreEntitlements(cancelledStillOn, [
  { itemId: 'lifehub_credits_100', purchaseToken: 'credits' }
], NOW);
assert.equal(keptCancel.status, 'cancelled');
assert.equal(keptCancel.renews, cancelledStillOn.renews);

const noPurchase = core.reconcileStoreEntitlements(activePlan, [], NOW);
assert.equal(noPurchase.tier, 'premium');
assert.equal(noPurchase.receipt, 'local_keep');

const lapsed = core.reconcileStoreEntitlements(
  { tier: 'premium', status: 'cancelled', since: NOW - 40 * 86400000, renews: NOW - 1000, receipt: 'old' },
  [{ itemId: 'lifehub_premium_monthly', purchaseToken: 'tok_renew' }],
  NOW
);
assert.equal(lapsed.tier, 'premium');
assert.equal(lapsed.status, 'active');
assert.equal(lapsed.receipt, 'tok_renew');

const skuAlias = core.reconcileStoreEntitlements({ tier: 'free' }, [
  { sku: 'lifehub_premium_monthly', purchaseToken: 'tok_sku' }
], NOW);
assert.equal(skuAlias.tier, 'premium');
assert.equal(skuAlias.receipt, 'tok_sku');

const src = fs.readFileSync(new URL('../billing-core.js', import.meta.url), 'utf8');
assert.equal(/\bdocument\b/.test(src), false);
assert.equal(/\blocalStorage\b/.test(src), false);
assert.equal(/\bwindow\./.test(src), false);

const en = JSON.parse(fs.readFileSync(new URL('../lang/en.json', import.meta.url), 'utf8'));
for (const key of [
  'plan.railLive',
  'plan.railPreview',
  'plan.creditsTitle',
  'plan.creditsRule',
  'plan.creditsBalance',
  'plan.creditsPreviewTopup',
  'plan.creditsStoreTopup',
  'plan.creditsSpendPremium',
  'plan.creditsLedger',
  'plan.creditsEmpty',
  'plan.partnerTitle',
  'plan.partnerBody',
  'plan.partnerCta',
  'plan.ledgerCredit',
  'lvl.topUpCredits',
  'lvl.forBiz',
  'lvl.forBizLead',
  'lvl.bizFree',
  'lvl.bizLocal',
  'lvl.bizFeatured',
  'lvl.bizPilot',
  'lvl.bizPricing',
  'lvl.bizEnquire',
  'lvl.voucherRedeem',
  'lvl.voucherGot',
  'lvl.voucherOwned',
  'lvl.partners',
  'lvl.placeholder'
]) {
  assert.equal(typeof en[key], 'string', key);
  assert.ok(en[key].length > 0, key);
}
assert.ok(en['plan.creditsBalance'].includes('{n}'));
assert.ok(en['plan.priceMonth'].includes('{price}'));

const version = fs.readFileSync(new URL('../version.json', import.meta.url), 'utf8');
const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert.match(version, /"version": "1\.9\.2"/);
assert.match(sw, /lifehub-v42/);
assert.match(sw, /\.\/billing-core\.js/);
assert.match(app, /const APP_VERSION = '1\.9\.2'/);
assert.match(app, /creditWallet/);
assert.match(app, /migrateMarketCredits/);
assert.match(app, /spendCredits\(S\.wallet/);
assert.match(app, /'cosmetics'/);
assert.match(app, /'marketplace'/);
assert.match(app, /'voucher'/);
assert.match(app, /lvl\.topUpCredits/);
assert.match(app, /#\/plan/);
assert.match(app, /lvl\.forBiz/);
assert.match(app, /mailto:support@lifehubapp\.app/);
assert.match(html, /billing-core\.js/);
assert.ok(html.indexOf('billing-core.js') < html.indexOf('app.js'));

const homeStart = app.indexOf('function renderHome(');
const homeEnd = app.indexOf('/* ---------- search ---------- */', homeStart);
const home = app.slice(homeStart, homeEnd);
assert.equal(home.includes('creditsTitle'), false);
assert.equal(home.includes('LifeHub Credits'), false);
assert.equal(home.includes('plan.credits'), false);
assert.equal(home.includes('lvl.forBiz'), false);
assert.equal(home.includes('For local businesses'), false);
assert.equal(home.includes('plan-legal'), false);
assert.match(app, /function renderPlan\(/);
assert.match(app.slice(app.indexOf('function renderPlan('), app.indexOf('async function upgrade(')), /plan-legal/);
assert.match(app.slice(app.indexOf('function renderPlan('), app.indexOf('async function upgrade(')), /href="terms\.html"/);
assert.match(app.slice(app.indexOf('function renderPlan('), app.indexOf('async function upgrade(')), /href="privacy\.html"/);
assert.match(app.slice(app.indexOf('function renderPlan('), app.indexOf('async function upgrade(')), /href="support\.html"/);

console.log('billing-core tests passed');
