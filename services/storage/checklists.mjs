const defaultItems = [
  '나라장터 원문·과업지시서 확인',
  '참가자격·면허·지역 제한 확인',
  '유사 실적·투입 인력 조건 확인',
  '견적과 예상 수익성 검토',
  '제안서·제출 서류 준비',
  '전자입찰 제출 마감 재확인'
];

function findTender(db, tenderExternalId) {
  return db.prepare('SELECT id FROM tenders WHERE external_id=? ORDER BY notice_order DESC LIMIT 1').get(tenderExternalId);
}

export function ensureTenderChecklistTable(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS tender_checklist_items (
    id INTEGER PRIMARY KEY,
    company_id INTEGER NOT NULL REFERENCES companies(id),
    tender_id INTEGER NOT NULL REFERENCES tenders(id),
    label TEXT NOT NULL,
    is_done INTEGER NOT NULL DEFAULT 0 CHECK(is_done IN (0,1)),
    sort_order INTEGER NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(company_id, tender_id, sort_order)
  ) STRICT;`);
}

export function ensureTenderChecklist(db, companyId, tenderExternalId) {
  const tender = findTender(db, tenderExternalId);
  if (!tender) throw new Error('공고를 찾을 수 없습니다.');
  const count = db.prepare('SELECT COUNT(*) AS count FROM tender_checklist_items WHERE company_id=? AND tender_id=?').get(companyId, tender.id).count;
  if (!count) {
    const insert = db.prepare('INSERT INTO tender_checklist_items (company_id,tender_id,label,sort_order) VALUES (?,?,?,?)');
    defaultItems.forEach((label, index) => insert.run(companyId, tender.id, label, index + 1));
  }
}

export function listTenderChecklists(db, companyId) {
  return db.prepare(`SELECT t.external_id AS tenderId, c.id, c.label, c.is_done AS isDone, c.sort_order AS sortOrder
    FROM tender_checklist_items c JOIN tenders t ON t.id=c.tender_id
    WHERE c.company_id=? ORDER BY t.external_id,c.sort_order`).all(companyId);
}

export function updateTenderChecklistItem(db, companyId, tenderExternalId, itemId, isDone) {
  const tender = findTender(db, tenderExternalId);
  if (!tender) throw new Error('공고를 찾을 수 없습니다.');
  const result = db.prepare(`UPDATE tender_checklist_items SET is_done=?,updated_at=CURRENT_TIMESTAMP
    WHERE id=? AND company_id=? AND tender_id=?`).run(isDone ? 1 : 0, Number(itemId), companyId, tender.id);
  if (!result.changes) throw new Error('체크리스트 항목을 찾을 수 없습니다.');
}

export function removeTenderChecklist(db, companyId, tenderExternalId) {
  const tender = findTender(db, tenderExternalId);
  if (tender) db.prepare('DELETE FROM tender_checklist_items WHERE company_id=? AND tender_id=?').run(companyId, tender.id);
}
