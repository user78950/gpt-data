export const topicCatalog = {
  event: {
    label: '행사·축제',
    keywords: ['축제', '행사', '박람회', '기념식', '개막식', '축제 운영', '행사 운영', '행사 대행'],
    excludes: ['청소', '경비', '버스 임차', '차량 임차', '천막', '물품 구매']
  },
  video: {
    label: '홍보영상·콘텐츠',
    keywords: ['홍보영상', '영상 제작', '콘텐츠 제작', '유튜브', '숏폼', '기록영상', '송출 대행'],
    excludes: ['CCTV', '영상회의', '유지관리', '장비 구매', '설치 공사']
  },
  design: {
    label: '디자인·홍보물',
    keywords: ['브랜드', 'BI', '캐릭터', '디자인', '리플릿', '소식지', '홍보물'],
    excludes: ['인테리어 공사', '물품 구매', '제작설치', '설치 공사']
  }
};

const unique = (items) => [...new Set(items.map((item) => item.trim()).filter(Boolean))];
const splitTerms = (value = '') => unique(String(value).split(/[,\n]/));

export function profileFromInput(input = {}, baseProfile) {
  const topics = Array.isArray(input.topics) ? input.topics.filter((topic) => topicCatalog[topic]) : [];
  const selectedTopics = topics.length ? topics : ['event', 'video', 'design'];
  const catalog = selectedTopics.map((topic) => topicCatalog[topic]);
  const customKeywords = splitTerms(input.customKeywords);
  const customExcludes = splitTerms(input.customExcludes);
  const recentBids = splitTerms(input.recentBids);
  return {
    ...baseProfile,
    name: String(input.name ?? baseProfile.name).trim().slice(0, 80) || baseProfile.name,
    topics: selectedTopics,
    customKeywords,
    customExcludes,
    recentBids,
    keywords: unique([...catalog.flatMap((topic) => topic.keywords), ...customKeywords]),
    excludeKeywords: unique([...catalog.flatMap((topic) => topic.excludes), ...customExcludes])
  };
}
