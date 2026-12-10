const validStatuses = new Set(['reviewing', 'bidding', 'on-hold']);

export function ensureTenderActionsTable(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS tender_actions (
    company_id INTEGER NOT NULL REFERENCES companies(id),
    tender_id INTEGER NOT NULL REFERENCES tenders(id),
    status TEXT NOT NULL CHECK(status IN ('reviewing','bidding','on-hold')),
    note TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(company_id, tender_id)
  ) STRICT;`);
}

export function listTenderActions(db, companyId) {
  return db.prepare(`SELECT t.external_id AS tenderId, a.status, a.note, a.updated_at AS updatedAt
    FROM tender_actions a JOIN tenders t ON t.id=a.tender_id
    WHERE a.company_id=? ORDER BY a.updated_at DESC`).all(companyId);
}

export function saveTenderAction(db, companyId, tenderExternalId, input) {
  const status = String(input.status ?? '');
  if (!validStatuses.has(status)) throw new Error('지원하지 않는 공고 상태입니다.');
  const tender = db.prepare('SELECT id FROM tenders WHERE external_id=? ORDER BY notice_order DESC LIMIT 1').get(tenderExternalId);
  if (!tender) throw new Error('공고를 찾을 수 없습니다.');
  const note = String(input.note ?? '').trim().slice(0, 500);
  db.prepare(`INSERT INTO tender_actions (company_id,tender_id,status,note)
    VALUES (?,?,?,?) ON CONFLICT(company_id,tender_id) DO UPDATE SET
    status=excluded.status,note=excluded.note,updated_at=CURRENT_TIMESTAMP`).run(companyId, tender.id, status, note);
  return { tenderId: tenderExternalId, status, note };
}

export function removeTenderAction(db, companyId, tenderExternalId) {
  const tender = db.prepare('SELECT id FROM tenders WHERE external_id=? ORDER BY notice_order DESC LIMIT 1').get(tenderExternalId);
  if (tender) db.prepare('DELETE FROM tender_actions WHERE company_id=? AND tender_id=?').run(companyId, tender.id);
}
