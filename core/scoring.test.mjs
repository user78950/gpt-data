import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreTender } from './scoring.mjs';
const company = { keywords: ['축제', '행사', '홍보영상', '영상 제작', '디자인'], excludeKeywords: ['청소', '경비', 'CCTV', '영상회의', '버스 임차'], regions: ['전국'], isSme: true, licenses: [], minBudget: 10_000_000, maxBudget: 1_000_000_000, references: [{ name: '지역 축제 운영 대행', field: '행사', amount: 180_000_000 }] };
test('event tender is recommended with evidence', () => { const result = scoreTender(company, { title: '2027년 지역 봄꽃축제 운영 대행 용역', description: '축제 기획 및 현장 운영', region: '전국', smeOnly: true, requiredLicenses: [], field: '행사', minimumReferenceAmount: 100_000_000, budget: 180_000_000, requiresBriefing: true }); assert.equal(result.decision, '우선 검토'); assert.ok(result.score >= 75); });
test('cctv event keyword noise is excluded', () => { const result = scoreTender(company, { title: '축제장 CCTV 영상장비 설치', description: 'CCTV 설치 공사', region: '전국', smeOnly: false, requiredLicenses: [], field: '행사', budget: 100_000_000 }); assert.equal(result.decision, '제외 또는 재확인'); });
test('unrelated notices do not become candidates', () => { const result = scoreTender(company, { title: '청사 전기설비 정기 안전점검 용역', description: '전기설비 점검', region: '전국', smeOnly: false, requiredLicenses: [], budget: 30_000_000 }); assert.equal(result.decision, '낮은 우선순위'); });
