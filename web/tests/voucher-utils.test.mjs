import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  computeVoucherDiscount,
  evaluateCartVoucherEligibility,
  evaluateVoucherEligibility,
} from '../src/utils/voucherUtils.js';

const FUTURE_ISO = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const PAST_ISO = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

test('computeVoucherDiscount never falls back to 15% when percent and amount are absent', () => {
  assert.equal(computeVoucherDiscount({ code: 'EMPTY' }, 500000), 0);
  assert.equal(computeVoucherDiscount({ code: 'GIFT', reward_type: 'gift' }, 500000), 0);
});

test('computeVoucherDiscount respects percent cap and fixed amount', () => {
  assert.equal(
    computeVoucherDiscount({ discount_type: 'percent', discount_percent: 10, max_discount: 25000 }, 500000),
    25000
  );
  assert.equal(
    computeVoucherDiscount({ discount_type: 'fixed', discount_amount: 10000, max_discount: 10000 }, 500000),
    10000
  );
});

test('evaluateVoucherEligibility checks status, date window, scope, flash sale, and platform cap', () => {
  const tour = { id: 10, vendor_id: 1, tour_type: 'shared', campaign_item_id: null };

  // Valid platform 5% capped at 25k on 450k order (discount 22.5k <= 5%)
  const validPlat = {
    code: 'PLAT5',
    is_active: true,
    status: 'unused',
    effective_from: PAST_ISO,
    effective_to: FUTURE_ISO,
    funding_source: 'platform',
    discount_type: 'percent',
    discount_percent: 5,
    max_discount: 25000,
    min_order_value: 200000,
    applicable_tour_types: ['shared'],
    stackable_with_flash: false,
  };
  assert.equal(evaluateVoucherEligibility(validPlat, 450000, tour).eligible, true);

  // Used / inactive / upcoming / expired / gift
  assert.equal(evaluateVoucherEligibility({ ...validPlat, status: 'used' }, 450000, tour).eligible, false);
  assert.equal(evaluateVoucherEligibility({ ...validPlat, is_active: false }, 450000, tour).eligible, false);
  assert.equal(evaluateVoucherEligibility({ ...validPlat, effective_from: FUTURE_ISO }, 450000, tour).eligible, false);
  assert.equal(evaluateVoucherEligibility({ ...validPlat, effective_to: PAST_ISO }, 450000, tour).eligible, false);
  assert.equal(evaluateVoucherEligibility({ ...validPlat, reward_type: 'gift' }, 450000, tour).eligible, false);

  // Wrong tour type & Flash Sale non-stackable
  assert.equal(evaluateVoucherEligibility(validPlat, 450000, { ...tour, tour_type: 'private' }).eligible, false);
  assert.equal(evaluateVoucherEligibility(validPlat, 450000, { ...tour, campaign_item_id: 99 }).eligible, false);

  // Platform fixed 20k on 230k exceeds 5% (11.5k) -> rejected
  const overCap = {
    ...validPlat,
    discount_type: 'fixed',
    discount_percent: null,
    discount_amount: 20000,
    max_discount: 20000,
  };
  assert.equal(evaluateVoucherEligibility(overCap, 230000, tour).eligible, false);
  assert.equal(evaluateVoucherEligibility(overCap, 500000, tour).eligible, true);
});

test('evaluateCartVoucherEligibility rejects platform voucher exceeding 5% on eligible subtotal', () => {
  const items = [
    { tour_id: 1, vendor_id: 1, tour_type: 'shared', unit_price: 230000, adults_count: 1, children_count: 0 },
  ];
  const badPlat = {
    code: 'PLAT30K',
    funding_source: 'platform',
    discount_type: 'fixed',
    discount_amount: 30000,
    min_order_value: 200000,
    effective_from: PAST_ISO,
    effective_to: FUTURE_ISO,
  };
  assert.equal(evaluateCartVoucherEligibility(badPlat, 230000, items).eligible, false);
});
