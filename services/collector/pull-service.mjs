import { loadDotEnv } from './env.mjs';
import { fetchServiceNotices } from './g2b-client.mjs';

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
  serviceKey: env.G2B_SERVICE_KEY,
  startDate: formatG2bDate(start),
  endDate: formatG2bDate(end)
});

console.log(`API 연결 성공 · 최근 24시간 용역 공고 ${result.totalCount}건`);
for (const tender of result.items.slice(0, 5)) {
  console.log(`- ${tender.title} | ${tender.agency ?? '기관 미상'} | 마감 ${tender.deadlineAt ?? '미상'}`);
}
