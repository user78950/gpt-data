import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scoreTender } from '../../packages/core/scoring.mjs';
import { ensureDefaultCompany, listRecommendations, openDatabase } from '../../services/storage/db.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const company = { name: '모노랩 주식회사', keywords: ['정보시스템', '유지관리', '플랫폼'], excludeKeywords: ['건축'], regions: ['서울특별시'], isSme: true, licenses: ['소프트웨어사업자'], minBudget: 50_000_000, maxBudget: 1_000_000_000, references: [{ name: '교육 플랫폼 운영', field: 'IT', amount: 400_000_000 }] };
const tenders = [
  { id: 'R-001', title: '2027년 교육행정 통합정보시스템 유지관리 용역', agency: '서울특별시교육청', deadline: '12/11 10:00', description: '통합 정보시스템 운영 및 유지관리', region: '서울특별시', smeOnly: true, requiredLicenses: ['소프트웨어사업자'], field: 'IT', minimumReferenceAmount: 300_000_000, budget: 840_000_000, requiresBriefing: true },
  { id: 'R-002', title: '온실가스 배출량 산정 플랫폼 기능개선 및 운영', agency: '한국환경공단', deadline: '12/15 14:00', description: '공공 플랫폼 기능개선 및 운영', region: '전국', smeOnly: true, requiredLicenses: ['소프트웨어사업자'], field: 'IT', minimumReferenceAmount: 200_000_000, budget: 310_000_000, requiresBriefing: false },
  { id: 'R-003', title: '디지털 아카이브 메타데이터 정비 및 이관 사업', agency: '국립중앙도서관', deadline: '12/18 15:00', description: '메타데이터 정비 및 시스템 이관', region: '전국', smeOnly: false, requiredLicenses: [], field: 'IT', minimumReferenceAmount: 500_000_000, budget: 260_000_000, requiresBriefing: false }
].map((tender) => ({ ...tender, recommendation: scoreTender(company, tender) })).sort((a, b) => b.recommendation.score - a.recommendation.score);

const db = openDatabase();
const storedCompany = ensureDefaultCompany(db);

const server = http.createServer(async (request, response) => {
  if (request.url === '/api/recommendations') {
    const storedTenders = listRecommendations(db);
    response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
    return response.end(JSON.stringify({ company: storedCompany, tenders: storedTenders.length ? storedTenders : tenders, source: storedTenders.length ? 'g2b' : 'demo' }));
  }
  const file = request.url === '/' ? 'index.html' : request.url.replace(/^\//, '');
  try { const body = await fs.readFile(path.join(here, 'public', file)); response.writeHead(200, { 'content-type': file.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); response.end(body); }
  catch { response.writeHead(404); response.end('Not found'); }
});
server.listen(3000, '127.0.0.1', () => console.log('공고레이더 MVP: http://127.0.0.1:3000'));
