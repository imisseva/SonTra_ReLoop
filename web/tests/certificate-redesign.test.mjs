import assert from 'node:assert/strict';
import { after, afterEach, before, test } from 'node:test';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { createServer } from 'vite';

let server;
let badgeMod;
let rewardServiceMod;
let CertificateModal;
let CertificateVerifyPage;
let originalFetchMyCertificates;
let originalVerifyCertificate;
const mounted = new Set();

function collectText(node) {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  return collectText(node.children || []);
}

async function flush(ms = 30) {
  await new Promise((r) => setTimeout(r, ms));
}

before(async () => {
  server = await createServer({
    root: process.cwd(),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'error',
  });
  badgeMod = await server.ssrLoadModule('/src/utils/certificateBadges.js');
  rewardServiceMod = await server.ssrLoadModule('/src/services/rewardService.js');
  ({ default: CertificateModal } = await server.ssrLoadModule('/src/features/dashboard/components/CertificateModal.jsx'));
  ({ default: CertificateVerifyPage } = await server.ssrLoadModule('/src/features/public/pages/CertificateVerifyPage.jsx'));
  originalFetchMyCertificates = rewardServiceMod.default.fetchMyCertificates;
  originalVerifyCertificate = rewardServiceMod.default.verifyCertificate;
});

afterEach(() => {
  for (const r of mounted) {
    act(() => r.unmount());
  }
  mounted.clear();
  rewardServiceMod.default.fetchMyCertificates = originalFetchMyCertificates;
  rewardServiceMod.default.verifyCertificate = originalVerifyCertificate;
});

after(async () => {
  await server?.close();
});

test('certificateBadges classifies all 4 activity badge categories and computes achievement tiers', () => {
  assert.equal(badgeMod.classifyActivityBadge({ challenge_title: 'Thu gom rác nhựa bãi Bụt' }).id, 'plastic_cleanup');
  assert.equal(badgeMod.classifyActivityBadge({ challenge_title: 'Trekking Đỉnh Bàn Cờ' }).id, 'green_trekking');
  assert.equal(badgeMod.classifyActivityBadge({ challenge_title: 'Bảo vệ rừng nguyên sinh Voọc' }).id, 'forest_guard');
  assert.equal(badgeMod.classifyActivityBadge({ challenge_title: 'Green Quest cuối tuần' }).id, 'green_quest');

  assert.equal(badgeMod.resolveAchievementTier({ reward_points: 50, trash_kg: 0 }).key, 'starter');
  assert.equal(badgeMod.resolveAchievementTier({ reward_points: 100, trash_kg: 0 }).key, 'silver');
  assert.equal(badgeMod.resolveAchievementTier({ reward_points: 180, trash_kg: 0 }).key, 'gold');
  assert.equal(badgeMod.resolveAchievementTier({ reward_points: 350, trash_kg: 0 }).key, 'emerald');
  assert.equal(badgeMod.resolveAchievementTier({ reward_points: 40, trash_kg: 5.5 }).key, 'emerald');

  const emptyProgress = badgeMod.buildBadgeCollectionProgress([]);
  assert.equal(emptyProgress.length, 4);
  assert.equal(emptyProgress.every((b) => !b.unlocked && b.count === 0), true);

  const progress = badgeMod.buildBadgeCollectionProgress([
    { challenge_title: 'Thu gom rác nhựa', reward_points: 100 },
    { challenge_title: 'Trekking Sơn Trà', reward_points: 120 },
  ]);
  assert.equal(progress.find((b) => b.id === 'plastic_cleanup').unlocked, true);
  assert.equal(progress.find((b) => b.id === 'green_trekking').unlocked, true);
  assert.equal(progress.find((b) => b.id === 'forest_guard').unlocked, false);
});

test('CertificateModal renders luxury certificate with badge shelf, RE-Points, and PDF download CTA', async () => {
  rewardServiceMod.default.fetchMyCertificates = async () => [
    {
      id: 6,
      certificate_code: 'SRL-2026-000075',
      challenge_title: 'Thu gom rác',
      badge_name: 'Chiến Binh Bãi Biển',
      customer_name: 'Phong Nguyễn',
      issued_date: '29/12/2026',
      reward_points: 100,
      trash_kg: 1.5,
      tour_title: 'Trekking Đỉnh Bàn Cờ',
    },
  ];

  let renderer;
  await act(async () => {
    renderer = TestRenderer.create(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/dashboard/profile'] },
        React.createElement(CertificateModal, { isOpen: true, onClose() {} })
      )
    );
    mounted.add(renderer);
    await flush(40);
  });

  const text = collectText(renderer.root);
  assert.match(text, /SonTra ReLoop/);
  assert.match(text, /Chứng Nhận/);
  assert.match(text, /Phong Nguyễn/);
  assert.match(text, /Thu gom rác/);
  assert.match(text, /Chiến Binh Bãi Biển/);
  assert.match(text, /SRL-2026-000075/);
  assert.match(text, /29\/12\/2026/);
  assert.match(text, /\+\s*100/);
  assert.match(text, /1\.5\s+kg/);
  assert.match(text, /Tải chứng nhận PDF/);
  assert.match(text, /Bộ sưu tập huy hiệu hành động xanh/);
});

test('CertificateVerifyPage renders verified certificate and invalid state properly', async () => {
  rewardServiceMod.default.verifyCertificate = async (code) => {
    if (code === 'SRL-2026-000075') {
      return {
        is_valid: true,
        certificate_code: 'SRL-2026-000075',
        challenge_title: 'Thu gom rác',
        customer_name: 'Phong Nguyễn',
        issued_date: '29/12/2026',
        reward_points: 100,
        trash_kg: 0,
      };
    }
    throw { response: { data: { error: 'Không tìm thấy chứng nhận điện tử với mã này.' } } };
  };

  let validRenderer;
  await act(async () => {
    validRenderer = TestRenderer.create(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/verify/SRL-2026-000075'] },
        React.createElement(
          Routes,
          null,
          React.createElement(Route, { path: '/verify/:code', element: React.createElement(CertificateVerifyPage) })
        )
      )
    );
    mounted.add(validRenderer);
    await flush(40);
  });

  const validText = collectText(validRenderer.root);
  assert.match(validText, /Chứng nhận điện tử đã xác thực chính thức/);
  assert.match(validText, /Phong Nguyễn/);
  assert.match(validText, /Tải chứng nhận PDF/);

  let invalidRenderer;
  await act(async () => {
    invalidRenderer = TestRenderer.create(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/verify/INVALID-999'] },
        React.createElement(
          Routes,
          null,
          React.createElement(Route, { path: '/verify/:code', element: React.createElement(CertificateVerifyPage) })
        )
      )
    );
    mounted.add(invalidRenderer);
    await flush(40);
  });

  const invalidText = collectText(invalidRenderer.root);
  assert.match(invalidText, /Chứng nhận không hợp lệ/);
});
