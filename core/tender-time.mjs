/** 나라장터의 `YYYY-MM-DD HH:mm:ss` 마감일을 한국 시간 기준으로 판정합니다. */
export function isTenderOpen(deadlineAt, now = new Date()) {
  if (!deadlineAt) return true;
  const value = String(deadlineAt).trim();
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(?::\d{2})?$/.test(value)
    ? `${value.replace(' ', 'T')}+09:00`
    : value;
  const deadline = new Date(normalized);
  return Number.isNaN(deadline.getTime()) || deadline.getTime() > now.getTime();
}
