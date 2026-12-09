const BASE_URL = 'https://apis.data.go.kr/1230000/ad/BidPublicInfoService02';

function decodedKey(serviceKey) {
  try { return decodeURIComponent(serviceKey); } catch { return serviceKey; }
}

function asItems(payload) {
  const rawItems = payload?.response?.body?.items ?? [];
  // 나라장터 API는 JSON 응답에서 `items`를 배열로, XML 변환 응답에서는
  // `items.item`으로 반환할 수 있어 두 형식을 모두 수용합니다.
  const items = Array.isArray(rawItems) ? rawItems : rawItems.item ?? [];
  return Array.isArray(items) ? items : [items];
}

/**
 * 용역 공고를 먼저 가져옵니다. 물품·공사·외자는 같은 인터페이스의 별도
 * operation을 추가해 확장합니다. 요청일 범위는 최대 7일로 제한합니다.
 */
export async function fetchServiceNotices({ serviceKey, startDate, endDate, pageNo = 1, numOfRows = 50 }) {
  if (!serviceKey) throw new Error('G2B_SERVICE_KEY가 없습니다. .env에만 넣어 주세요.');
  const url = new URL(`${BASE_URL}/getBidPblancListInfoServc02`);
  url.search = new URLSearchParams({
    serviceKey: decodedKey(serviceKey), pageNo: String(pageNo), numOfRows: String(numOfRows),
    inqryDiv: '1', inqryBgnDt: startDate, inqryEndDt: endDate, type: 'json'
  }).toString();

  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  const payload = await response.json().catch(() => null);
  const header = payload?.response?.header;
  if (!response.ok || header?.resultCode !== '00') {
    throw new Error(`나라장터 API 호출 실패: ${header?.resultMsg ?? `HTTP ${response.status}`}`);
  }
  return { totalCount: Number(payload.response.body.totalCount ?? 0), items: asItems(payload).map(mapG2bTender) };
}

export function mapG2bTender(raw) {
  return {
    externalId: raw.bidNtceNo,
    order: raw.bidNtceOrd,
    title: raw.bidNtceNm,
    agency: raw.ntceInsttNm,
    demandAgency: raw.dminsttNm,
    postedAt: raw.bidNtceDt,
    deadlineAt: raw.bidClseDt,
    budget: Number(raw.presmptPrce || 0),
    contractMethod: raw.cntrctCnclsMthdNm,
    region: raw.prtcptLmtRgnNm || '전국',
    sourceUrl: raw.bidNtceDtlUrl || null
  };
}
