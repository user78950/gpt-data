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

function unique(values) {
  return [...new Set(values.filter(Boolean).map((value) => String(value).trim()).filter(Boolean))];
}

async function fetchOperation(operation, serviceKey, params) {
  const url = new URL(`${BASE_URL}/${operation}`);
  url.search = new URLSearchParams({
    serviceKey: decodedKey(serviceKey), pageNo: '1', numOfRows: '100', type: 'json',
    ...Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''))
  }).toString();
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  const payload = await response.json().catch(() => null);
  const header = payload?.response?.header;
  if (!response.ok || header?.resultCode !== '00') throw new Error(`${operation}: ${header?.resultMsg ?? `HTTP ${response.status}`}`);
  return asItems(payload);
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

/** 1차 후보에만 면허·지역·첨부 문서를 별도 조회합니다. */
export async function fetchTenderConditions({ serviceKey, startDate, endDate, tender }) {
  if (!serviceKey) throw new Error('G2B_SERVICE_KEY가 없습니다.');
  const params = { inqryDiv: '1', inqryBgnDt: startDate, inqryEndDt: endDate, bidNtceNo: tender.externalId, bidNtceOrd: tender.order ?? '0' };
  const operations = [
    ['licenses', 'getBidPblancListInfoLicenseLimit02'],
    ['eligibleRegions', 'getBidPblancListInfoPrtcptPsblRgn02'],
    ['attachments', 'getBidPblancListInfoAtchFileInfo02']
  ];
  const settled = await Promise.allSettled(operations.map(([, operation]) => fetchOperation(operation, serviceKey, params)));
  const isCurrentNotice = (item) => String(item.bidNtceNo ?? '') === String(tender.externalId) && (!item.bidNtceOrd || String(item.bidNtceOrd) === String(tender.order ?? '0'));
  const verified = settled.map((item) => item.status === 'fulfilled' ? { ...item, value: item.value.filter(isCurrentNotice) } : item);
  const result = (name) => verified[operations.findIndex(([key]) => key === name)];
  const licenses = result('licenses');
  const regions = result('eligibleRegions');
  const attachments = result('attachments');
  const failures = settled.map((item, index) => item.status === 'rejected' ? operations[index][0] : null).filter(Boolean);
  const hasMatchedDetail = [licenses, regions, attachments].some((item) => item.status === 'fulfilled' && item.value.length > 0);
  if (!hasMatchedDetail) failures.push('notice-not-matched');
  return {
    ...tender,
    requiredLicenses: licenses.status === 'fulfilled' ? unique(licenses.value.map((item) => item.indstrytyNm ?? item.lmtIndstrytyNm ?? item.licenseNm)) : [],
    eligibleRegions: regions.status === 'fulfilled' ? unique(regions.value.map((item) => item.prtcptPsblRgnNm ?? item.prtcptLmtRgnNm ?? item.rgnNm)) : [],
    attachments: attachments.status === 'fulfilled' ? unique(attachments.value.map((item) => item.atchFileNm ?? item.fileNm ?? item.fileName)) : [],
    // 상세 API가 날짜 전체 결과를 주는 경우가 있어, 공고번호가 일치한 행이 있을 때만 검증 완료로 표시합니다.
    detailEnriched: failures.length === 0,
    detailCheckedAt: new Date().toISOString(),
    detailCheckFailures: failures
  };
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
