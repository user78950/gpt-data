import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dataDirectory = path.resolve(process.cwd(), 'data');
const databasePath = path.join(dataDirectory, 'radar.db');

export const defaultCompany = {
  id: 1,
  name: '모노랩 주식회사',
  keywords: ['정보시스템', '유지관리', '플랫폼'],
  excludeKeywords: ['건축'],
  regions: ['서울특별시'],
  isSme: true,
  licenses: ['소프트웨어사업자'],
  minBudget: 50_000_000,
  maxBudget: 1_000_000_000,
  references: [{ name: '교육 플랫폼 운영', field: 'IT', amount: 400_000_000 }]
};

export function openDatabase() {
  fs.mkdirSync(dataDirectory, { recursive: true });
  const db = new DatabaseSync(databasePath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS companies (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      profile_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) STRICT;
    CREATE TABLE IF NOT EXISTS tenders (
      id INTEGER PRIMARY KEY,
      external_id TEXT NOT NULL,
      notice_order TEXT NOT NULL DEFAULT '0',
      title TEXT NOT NULL,
      agency TEXT,
      demand_agency TEXT,
      posted_at TEXT,
      deadline_at TEXT,
      budget INTEGER NOT NULL DEFAULT 0,
      contract_method TEXT,
      region TEXT,
      source_url TEXT,
      source_json TEXT NOT NULL,
      first_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(external_id, notice_order)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS recommendations (
      company_id INTEGER NOT NULL REFERENCES companies(id),
      tender_id INTEGER NOT NULL REFERENCES tenders(id),
      score INTEGER NOT NULL,
      decision TEXT NOT NULL,
      reasons_json TEXT NOT NULL,
      cautions_json TEXT NOT NULL,
      blockers_json TEXT NOT NULL,
      calculated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY(company_id, tender_id)
    ) STRICT;
  `);
  return db;
}

export function ensureDefaultCompany(db) {
  db.prepare(`
    INSERT INTO companies (id, name, profile_json) VALUES (?, ?, ?)
    ON CONFLICT(id) DO NOTHING
  `).run(defaultCompany.id, defaultCompany.name, JSON.stringify(defaultCompany));
  const row = db.prepare('SELECT profile_json FROM companies WHERE id = ?').get(defaultCompany.id);
  return JSON.parse(row.profile_json);
}

export function upsertTender(db, tender) {
  db.prepare(`
    INSERT INTO tenders (
      external_id, notice_order, title, agency, demand_agency, posted_at, deadline_at,
      budget, contract_method, region, source_url, source_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(external_id, notice_order) DO UPDATE SET
      title = excluded.title, agency = excluded.agency, demand_agency = excluded.demand_agency,
      posted_at = excluded.posted_at, deadline_at = excluded.deadline_at, budget = excluded.budget,
      contract_method = excluded.contract_method, region = excluded.region, source_url = excluded.source_url,
      source_json = excluded.source_json, last_seen_at = CURRENT_TIMESTAMP
  `).run(
    tender.externalId, tender.order ?? '0', tender.title, tender.agency, tender.demandAgency,
    tender.postedAt, tender.deadlineAt, tender.budget, tender.contractMethod, tender.region,
    tender.sourceUrl, JSON.stringify(tender)
  );
  return db.prepare('SELECT id FROM tenders WHERE external_id = ? AND notice_order = ?').get(tender.externalId, tender.order ?? '0').id;
}

export function upsertRecommendation(db, companyId, tenderId, recommendation) {
  db.prepare(`
    INSERT INTO recommendations (company_id, tender_id, score, decision, reasons_json, cautions_json, blockers_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(company_id, tender_id) DO UPDATE SET
      score = excluded.score, decision = excluded.decision, reasons_json = excluded.reasons_json,
      cautions_json = excluded.cautions_json, blockers_json = excluded.blockers_json,
      calculated_at = CURRENT_TIMESTAMP
  `).run(companyId, tenderId, recommendation.score, recommendation.decision,
    JSON.stringify(recommendation.reasons), JSON.stringify(recommendation.cautions), JSON.stringify(recommendation.blockers));
}

export function listTendersForRescoring(db) {
  return db.prepare('SELECT id, source_json FROM tenders').all().map((row) => ({ id: row.id, tender: JSON.parse(row.source_json) }));
}

export function listRecommendations(db, companyId = defaultCompany.id, limit = 50) {
  return db.prepare(`
    SELECT t.external_id AS id, t.title, t.agency, t.demand_agency AS demandAgency, t.posted_at AS postedAt,
      t.deadline_at AS deadlineAt, t.budget, t.contract_method AS contractMethod, t.region, t.source_url AS sourceUrl,
      r.score, r.decision, r.reasons_json, r.cautions_json, r.blockers_json
    FROM recommendations r JOIN tenders t ON t.id = r.tender_id
    WHERE r.company_id = ? ORDER BY r.score DESC, t.deadline_at ASC LIMIT ?
  `).all(companyId, limit).map((row) => ({
    ...row,
    recommendation: {
      score: row.score, decision: row.decision, reasons: JSON.parse(row.reasons_json),
      cautions: JSON.parse(row.cautions_json), blockers: JSON.parse(row.blockers_json)
    }
  }));
}
