import { loadDotEnv } from './env.mjs';
import { fetchServiceNotices } from './g2b-client.mjs';
import { scoreTender } from '../../packages/core/scoring.mjs';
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
const preliminaryTender = (tender) => ({
  ...tender,
  // 목록 API의 자격 필드는 아직 별도 상세 조회 전이므로 미확인 상태로 둡니다.
  description: tender.title, field: null, requiredLicenses: [], minimumReferenceAmount: 0,
  smeOnly: false, requiresBriefing: false, detailEnriched: false
});
db.exec('BEGIN IMMEDIATE');
try {
  for (const tender of result.items) {
    const tenderId = upsertTender(db, tender);
    upsertRecommendation(db, company.id, tenderId, scoreTender(company, preliminaryTender(tender)));
  }
  // 수집 페이지가 바뀌어도 이미 저장된 공고는 현재 추천 규칙으로 다시 계산합니다.
  for (const row of listTendersForRescoring(db)) {
    upsertRecommendation(db, company.id, row.id, scoreTender(company, preliminaryTender(row.tender)));
  }
  db.exec('COMMIT');
} catch (error) {
  db.exec('ROLLBACK');
  throw error;
}
console.log(`동기화 완료 · ${result.items.length}건 저장 · ${result.totalCount}건 중 첫 페이지 처리`);
db.close();
