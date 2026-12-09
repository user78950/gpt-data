/** 저장된 공고의 상세 조건 요약을 화면용으로 꺼냅니다. */
export function tenderConditionSummary(db, externalId) {
  const row = db.prepare('SELECT source_json FROM tenders WHERE external_id=? ORDER BY notice_order DESC LIMIT 1').get(externalId);
  const source = row ? JSON.parse(row.source_json) : {};
  return {
    detailEnriched: source.detailEnriched === true,
    detailCheckedAt: source.detailCheckedAt ?? null,
    requiredLicenses: source.requiredLicenses ?? [],
    eligibleRegions: source.eligibleRegions ?? [],
    attachments: source.attachments ?? [],
    detailCheckFailures: source.detailCheckFailures ?? []
  };
}
