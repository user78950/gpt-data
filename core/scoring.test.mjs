import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreTender } from './scoring.mjs';

const company = { keywords: ['정보시스템', '유지관리'], excludeKeywords: ['건축'], regions: ['서울특별시'], isSme: true, licenses: ['소프트웨어사업자'], minBudget: 50_000_000, maxBudget: 1_000_000_000, references: [{ name: '교육 플랫폼 운영', field: 'IT', amount: 400_000_000 }] };

test('eligible IT maintenance tender is recommended with evidence', () => {
  const result = scoreTender(company, { title: '교육행정 정보시스템 유지관리', description: '통합 정보시스템 운영', region: '서울특별시', smeOnly: true, requiredLicenses: ['소프트웨어사업자'], field: 'IT', minimumReferenceAmount: 300_000_000, budget: 840_000_000, requiresBriefing: true });
  assert.equal(result.decision, '우선 검토');
  assert.ok(result.score >= 75);
  assert.ok(result.cautions.length > 0);
});

test('excluded keyword is never recommended', () => {
  const result = scoreTender(company, { title: '건축 정보시스템 유지관리', description: '건축', region: '서울특별시', smeOnly: false, requiredLicenses: [], field: 'IT', budget: 100_000_000 });
  assert.equal(result.decision, '제외 또는 재확인');
});
