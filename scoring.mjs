const norm = (value = '') => String(value).toLowerCase().replaceAll(' ', '');
const includesAny = (haystack, needles) => needles.some((needle) => norm(haystack).includes(norm(needle)));

/**
 * Returns a transparent recommendation, not a legal eligibility decision.
 * Every positive/negative signal becomes visible to the user as evidence.
 */
export function scoreTender(company, tender) {
  let score = 0;
  const reasons = [];
  const cautions = [];
  const blockers = [];

  if (includesAny(`${tender.title} ${tender.description}`, company.keywords)) {
    score += 25;
    reasons.push('관심 분야·키워드가 공고 내용과 일치합니다.');
  }
  if (includesAny(`${tender.title} ${tender.description}`, company.excludeKeywords)) {
    score -= 45;
    blockers.push('제외 키워드가 포함되어 있습니다.');
  }
  if (!tender.region || tender.region === '전국' || company.regions.includes(tender.region)) {
    score += 15;
    reasons.push('참여 가능 지역 조건에 맞습니다.');
  } else {
    blockers.push(`${tender.region} 지역 제한을 확인해야 합니다.`);
  }
  if (!tender.smeOnly || company.isSme) {
    score += 15;
    reasons.push('중소기업 참가 조건을 충족합니다.');
  } else {
    blockers.push('중소기업 제한 공고입니다.');
  }
  if (!tender.requiredLicenses?.length || tender.requiredLicenses.every((license) => company.licenses.includes(license))) {
    score += 20;
    reasons.push('필수 면허·자격 조건이 프로필과 일치합니다.');
  } else {
    cautions.push(`확인 필요: ${tender.requiredLicenses.filter((license) => !company.licenses.includes(license)).join(', ')}`);
  }
  const similarProject = company.references.find((reference) => reference.field === tender.field && reference.amount >= tender.minimumReferenceAmount);
  if (similarProject) {
    score += 15;
    reasons.push(`유사 실적 요건을 충족하는 프로젝트가 있습니다 (${similarProject.name}).`);
  } else if (tender.minimumReferenceAmount) {
    cautions.push('유사 실적의 금액·기간 조건을 원문에서 확인해야 합니다.');
  }
  if (tender.budget >= company.minBudget && tender.budget <= company.maxBudget) {
    score += 10;
    reasons.push('회사에서 선호하는 사업 규모입니다.');
  }
  if (tender.requiresBriefing) cautions.push('현장설명회 또는 사전설명 참여 여부를 확인해야 합니다.');

  if (tender.detailEnriched === false) {
    // 목록 API만으로는 면허제한·참가자격·실적 세부요건을 모두 알 수 없습니다.
    // 상세 조회 전에는 과신을 막기 위해 1차 추천 점수를 제한합니다.
    score = Math.min(score, 74);
    cautions.unshift('목록 데이터 기반 1차 매칭입니다. 면허·실적·참가자격은 상세 공고에서 확인해야 합니다.');
  }
  const finalScore = Math.max(0, Math.min(100, score));
  const decision = blockers.length ? '제외 또는 재확인' : finalScore >= 75 ? '우선 검토' : finalScore >= 50 ? '검토 후보' : '낮은 우선순위';
  return { score: finalScore, decision, reasons, cautions, blockers };
}
