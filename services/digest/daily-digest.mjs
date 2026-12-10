const statusLabel = { reviewing: '검토 중', bidding: '참여 준비', 'on-hold': '보류' };
import { isTenderOpen } from '../../core/tender-time.mjs';

function deadlineLabel(value) {
  return value ? `마감 ${value}` : '마감일 확인 필요';
}

export function buildDailyDigest({ company, tenders, actions = [], checklists = [], now = new Date() }) {
  const openTenders = tenders.filter((tender) => isTenderOpen(tender.deadlineAt, now));
  const actionByTender = new Map(actions.map((action) => [action.tenderId, action]));
  const checklistByTender = new Map();
  for (const item of checklists) {
    const list = checklistByTender.get(item.tenderId) ?? [];
    list.push(item);
    checklistByTender.set(item.tenderId, list);
  }

  const ready = openTenders.filter((tender) => actionByTender.get(tender.id)?.status === 'bidding');
  const priority = openTenders.filter((tender) => tender.recommendation.decision === '우선 검토');
  const candidates = openTenders.filter((tender) => tender.recommendation.decision === '검토 후보');
  const ordered = [...new Map([...ready, ...priority, ...candidates].map((tender) => [tender.id, tender])).values()]
    .sort((left, right) => right.recommendation.score - left.recommendation.score)
    .slice(0, 8);
  const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' }).format(now);
  const subject = `${company.name}님, 오늘 검토할 나라장터 공고 ${ordered.length}건`;
  const lines = [
    `${date} 공고레이더 브리핑`,
    `우선 검토 ${priority.length}건 · 검토 후보 ${candidates.length}건 · 참여 준비 ${ready.length}건`,
    ''
  ];
  for (const tender of ordered) {
    const action = actionByTender.get(tender.id);
    const list = checklistByTender.get(tender.id) ?? [];
    const progress = list.length ? ` · 준비 ${list.filter((item) => item.isDone).length}/${list.length}` : '';
    lines.push(`- ${tender.title}`);
    lines.push(`  ${tender.agency ?? '발주기관 미상'} · ${deadlineLabel(tender.deadlineAt)} · ${tender.recommendation.score}점${action ? ` · ${statusLabel[action.status]}` : ''}${progress}`);
    lines.push(`  ${tender.recommendation.reasons[0] ?? '프로필 조건에 맞는 공고입니다.'}`);
  }
  return {
    subject,
    date,
    summary: { priority: priority.length, candidates: candidates.length, ready: ready.length, total: ordered.length },
    tenders: ordered,
    text: lines.join('\n')
  };
}
