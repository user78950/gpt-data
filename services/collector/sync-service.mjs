import { loadDotEnv } from './env.mjs';
import { fetchServiceNotices, fetchTenderConditions } from './g2b-client.mjs';
import { scoreTender } from '../../core/scoring.mjs';
import { ensureDefaultCompany, listTendersForRescoring, openDatabase, upsertRecommendation, upsertTender } from '../storage/db.mjs';

function formatG2bDate(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(date).reduce((value, part) => ({ ...value, [part.type]: part.value }), {});
  return `${parts.year}${parts.month}${parts.day}${parts.hour}${parts.minute}`;
}

const env = loadDotEnv();
const end = new Date();
const start = new Date(end.getTime() - 24 * 60 * 60 * 1000);
const result = await fetchServiceNotices({
  serviceKey: env.G2B_SERVICE_KEY, startDate: formatG2bDate(start), endDate: formatG2bDate(end), numOfRows: 100
});

const db = openDatabase();
const company = ensureDefaultCompany(db);
const scoreableTender = (tender) => ({
  ...tender,
  // 목록 API의 자격 필드는 아직 별도 상세 조회 전이므로 미확인 상태로 둡니다.
  description: tender.description ?? tender.title, field: tender.field ?? null,
  requiredLicenses: tender.requiredLicenses ?? [], minimumReferenceAmount: tender.minimumReferenceAmount ?? 0,
  smeOnly: tender.smeOnly ?? false, requiresBriefing: tender.requiresBriefing ?? false,
  detailEnriched: tender.detailEnriched === true
});
db.exec('BEGIN IMMEDIATE');
try {
  for (const tender of result.items) {
    const tenderId = upsertTender(db, tender);
    upsertRecommendation(db, company.id, tenderId, scoreTender(company, scoreableTender(tender)));
  }
  // 수집 페이지가 바뀌어도 이미 저장된 공고는 현재 추천 규칙으로 다시 계산합니다.
  for (const row of listTendersForRescoring(db)) {
    upsertRecommendation(db, company.id, row.id, scoreTender(company, scoreableTender(row.tender)));
  }
  db.exec('COMMIT');
} catch (error) {
  db.exec('ROLLBACK');
  throw error;
}
console.log(`동기화 완료 · ${result.items.length}건 저장 · ${result.totalCount}건 중 첫 페이지 처리`);
const enrichmentLimit = Math.max(0, Math.min(Number(env.G2B_ENRICH_LIMIT ?? 15), 30));
const candidates = result.items
  .map((tender) => ({ tender, recommendation: scoreTender(company, scoreableTender(tender)) }))
  .filter(({ recommendation }) => recommendation.decision === '검토 후보' || recommendation.decision === '우선 검토')
  .sort((a, b) => b.recommendation.score - a.recommendation.score)
  .slice(0, enrichmentLimit);

let enrichedCount = 0;
for (const { tender } of candidates) {
  try {
    const enriched = await fetchTenderConditions({ serviceKey: env.G2B_SERVICE_KEY, startDate: formatG2bDate(start), endDate: formatG2bDate(end), tender });
    db.exec('BEGIN IMMEDIATE');
    try {
      const tenderId = upsertTender(db, enriched);
      upsertRecommendation(db, company.id, tenderId, scoreTender(company, scoreableTender(enriched)));
      db.exec('COMMIT');
      if (enriched.detailEnriched) enrichedCount += 1;
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  } catch (error) {
    console.warn(`상세 조건 조회 건너뜀 (${tender.externalId}): ${error.message}`);
  }
}
console.log(`상세 조건 확인 ${enrichedCount}건 완료`);
db.close();
