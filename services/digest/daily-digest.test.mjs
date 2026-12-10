import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDailyDigest } from './daily-digest.mjs';

const tender = (id, decision, score) => ({ id, title: `${id} 공고`, agency: '테스트 기관', deadlineAt: '2026-12-10 18:00', recommendation: { decision, score, reasons: ['행사 분야와 일치합니다.'] } });

test('daily digest prioritizes bidding and recommended tenders', () => {
  const digest = buildDailyDigest({
    company: { name: '테스트 스튜디오' },
    tenders: [tender('candidate', '검토 후보', 60), tender('priority', '우선 검토', 80), tender('ready', '검토 후보', 55)],
    actions: [{ tenderId: 'ready', status: 'bidding' }],
    checklists: [{ tenderId: 'ready', isDone: 1 }, { tenderId: 'ready', isDone: 0 }],
    now: new Date('2026-12-10T00:00:00+09:00')
  });
  assert.equal(digest.summary.priority, 1);
  assert.equal(digest.summary.ready, 1);
  assert.match(digest.subject, /테스트 스튜디오/);
  assert.match(digest.text, /준비 1\/2/);
});

test('daily digest omits already closed tenders', () => {
  const digest = buildDailyDigest({
    company: { name: '테스트 스튜디오' },
    tenders: [{ ...tender('closed', '검토 후보', 70), deadlineAt: '2026-12-09 12:00:00' }, tender('open', '검토 후보', 60)],
    now: new Date('2026-12-10T09:00:00+09:00')
  });
  assert.equal(digest.tenders.length, 1);
  assert.equal(digest.tenders[0].id, 'open');
});
