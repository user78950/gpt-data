const norm = (value = '') => String(value).toLowerCase().replaceAll(' ', '');
const includesAny = (haystack, needles = []) => needles.some((needle) => norm(haystack).includes(norm(needle)));

export function scoreTender(company, tender) {
  let score = 0;
  const reasons = [];
  const cautions = [];
  const blockers = [];
  const searchableText = `${tender.title} ${tender.description ?? ''}`;
  const focusMatched = includesAny(searchableText, company.keywords);
  if (focusMatched) { score += 25; reasons.push('행사·영상·디자인 분야의 키워드가 공고 내용과 일치합니다.'); }
  else cautions.push('선호 분야를 뒷받침하는 키워드가 부족해 1차 후보로만 분류합니다.');
  if (company.recentBids?.length && includesAny(searchableText, company.recentBids)) { score += 10; reasons.push('최근 참여한 공고와 비슷한 제목 신호가 있습니다.'); }
  if (includesAny(searchableText, company.excludeKeywords)) { score -= 45; blockers.push('제외 키워드가 포함되어 있습니다.'); }
  if (!tender.region || tender.region === '전국' || company.regions.includes(tender.region)) { score += 15; reasons.push('참여 가능 지역 조건에 맞습니다.'); }
  else blockers.push(`${tender.region} 지역 제한을 확인해야 합니다.`);
  if (!tender.smeOnly || company.isSme) { score += 15; reasons.push('중소기업 참가 조건을 충족합니다.'); }
  else blockers.push('중소기업 제한 공고입니다.');
  if (!tender.requiredLicenses?.length || tender.requiredLicenses.every((license) => company.licenses.includes(license))) { score += 20; reasons.push('필수 면허·자격 조건이 프로필과 일치합니다.'); }
  else cautions.push(`확인 필요: ${tender.requiredLicenses.filter((license) => !company.licenses.includes(license)).join(', ')}`);
  const similar = company.references.find((reference) => reference.field === tender.field && reference.amount >= tender.minimumReferenceAmount);
  if (similar) { score += 15; reasons.push(`유사 실적 요건을 충족하는 프로젝트가 있습니다 (${similar.name}).`); }
  else if (tender.minimumReferenceAmount) cautions.push('유사 실적의 금액·기간 조건을 원문에서 확인해야 합니다.');
  if (tender.budget >= company.minBudget && tender.budget <= company.maxBudget) { score += 10; reasons.push('회사에서 선호하는 사업 규모입니다.'); }
  if (tender.requiresBriefing) cautions.push('현장설명회 또는 사전설명 참여 여부를 확인해야 합니다.');
  if (tender.detailEnriched === false) { score = Math.min(score, 74); cautions.unshift('목록 데이터 기반 1차 매칭입니다. 면허·실적·참가자격은 상세 공고에서 확인해야 합니다.'); }
  const finalScore = Math.max(0, Math.min(100, score));
  const decision = blockers.length ? '제외 또는 재확인' : !focusMatched ? '낮은 우선순위' : finalScore >= 75 ? '우선 검토' : finalScore >= 50 ? '검토 후보' : '낮은 우선순위';
  return { score: finalScore, decision, reasons, cautions, blockers };
}
