import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scoreTender } from '../core/scoring.mjs';
import { ensureDefaultCompany, listRecommendations, listTendersForRescoring, openDatabase, updateCompanyProfile, upsertRecommendation } from '../services/storage/db.mjs';
import { tenderConditionSummary } from '../services/storage/conditions.mjs';
import { ensureTenderActionsTable, listTenderActions, removeTenderAction, saveTenderAction } from '../services/storage/actions.mjs';
import { ensureTenderChecklist, ensureTenderChecklistTable, listTenderChecklists, removeTenderChecklist, updateTenderChecklistItem } from '../services/storage/checklists.mjs';
import { buildDailyDigest } from '../services/digest/daily-digest.mjs';
import { isTenderOpen } from '../core/tender-time.mjs';
import { profileFromInput, topicCatalog } from '../services/profile/topics.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const db = openDatabase(); ensureTenderActionsTable(db); ensureTenderChecklistTable(db);
const demo = [{ id: 'demo-event', title: '지역 봄꽃축제 운영 대행 용역', agency: '샘플 문화관광과', deadlineAt: '12/11 10:00', description: '지역 축제 기획 및 현장 운영', region: '전국', smeOnly: true, requiredLicenses: [], field: '행사', minimumReferenceAmount: 100_000_000, budget: 180_000_000, requiresBriefing: true }];
const scoreable = (tender) => ({ ...tender, description: tender.description ?? tender.title, field: tender.field ?? null, requiredLicenses: tender.requiredLicenses ?? [], minimumReferenceAmount: tender.minimumReferenceAmount ?? 0, smeOnly: tender.smeOnly ?? false, requiresBriefing: tender.requiresBriefing ?? false, detailEnriched: tender.detailEnriched === true });
function rescore(company) { for (const row of listTendersForRescoring(db)) upsertRecommendation(db, company.id, row.id, scoreTender(company, scoreable(row.tender))); }
// 기존에 저장된 공고도 현재 회사 프로필·주제 기준으로 즉시 다시 계산합니다.
rescore(ensureDefaultCompany(db));
function json(response, status, value) { response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' }); response.end(JSON.stringify(value)); }
async function body(request) { const chunks = []; for await (const chunk of request) chunks.push(chunk); return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url, 'http://127.0.0.1');
  if (request.url === '/api/profile' && request.method === 'GET') return json(response, 200, { company: ensureDefaultCompany(db), topics: topicCatalog });
  if (request.url === '/api/profile' && request.method === 'PUT') { try { const profile = profileFromInput(await body(request), ensureDefaultCompany(db)); updateCompanyProfile(db, profile); rescore(profile); return json(response, 200, { company: profile, recommendedCount: listRecommendations(db, profile.id).length }); } catch { return json(response, 400, { error: '프로필을 저장하지 못했습니다.' }); } }
  if (request.url === '/api/recommendations') { const company = ensureDefaultCompany(db); const rows = listRecommendations(db).filter((tender) => isTenderOpen(tender.deadlineAt)); const tenders = rows.length ? rows.map((tender) => ({ ...tender, ...tenderConditionSummary(db, tender.id) })) : demo.map((tender) => ({ ...tender, recommendation: scoreTender(company, tender), detailEnriched: false, requiredLicenses: [], eligibleRegions: [], attachments: [] })); return json(response, 200, { company, tenders, source: rows.length ? 'g2b' : 'demo' }); }
  if (requestUrl.pathname === '/api/digest' && request.method === 'GET') { const company = ensureDefaultCompany(db); const tenders = listRecommendations(db, company.id).map((tender) => ({ ...tender, ...tenderConditionSummary(db, tender.id) })); return json(response, 200, buildDailyDigest({ company, tenders, actions: listTenderActions(db, company.id), checklists: listTenderChecklists(db, company.id) })); }
  if (requestUrl.pathname === '/api/tender-actions' && request.method === 'GET') { const company = ensureDefaultCompany(db); return json(response, 200, { actions: listTenderActions(db, company.id) }); }
  if (requestUrl.pathname.startsWith('/api/tender-actions/') && request.method === 'PUT') { try { const company = ensureDefaultCompany(db); const tenderId = decodeURIComponent(requestUrl.pathname.slice('/api/tender-actions/'.length)); const action = saveTenderAction(db, company.id, tenderId, await body(request)); if (action.status === 'bidding') ensureTenderChecklist(db, company.id, tenderId); return json(response, 200, { action }); } catch (error) { return json(response, 400, { error: error.message }); } }
  if (requestUrl.pathname.startsWith('/api/tender-actions/') && request.method === 'DELETE') { const company = ensureDefaultCompany(db); const tenderId = decodeURIComponent(requestUrl.pathname.slice('/api/tender-actions/'.length)); removeTenderAction(db, company.id, tenderId); removeTenderChecklist(db, company.id, tenderId); return json(response, 204, {}); }
  if (requestUrl.pathname === '/api/tender-checklists' && request.method === 'GET') { const company = ensureDefaultCompany(db); return json(response, 200, { items: listTenderChecklists(db, company.id) }); }
  if (requestUrl.pathname.startsWith('/api/tender-checklists/') && request.method === 'PUT') { try { const company = ensureDefaultCompany(db); const parts = requestUrl.pathname.slice('/api/tender-checklists/'.length).split('/').map(decodeURIComponent); if (parts.length !== 2) throw new Error('잘못된 체크리스트 주소입니다.'); const input = await body(request); updateTenderChecklistItem(db, company.id, parts[0], parts[1], input.isDone === true); return json(response, 200, { ok: true }); } catch (error) { return json(response, 400, { error: error.message }); } }
  const file = request.url === '/' ? 'index.html' : request.url.replace(/^\//, '');
  try { const content = await fs.readFile(path.join(here, 'public', file)); response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); response.end(content); } catch { response.writeHead(404); response.end('Not found'); }
});
server.listen(3000, '127.0.0.1', () => console.log('공고레이더 MVP: http://127.0.0.1:3000'));
