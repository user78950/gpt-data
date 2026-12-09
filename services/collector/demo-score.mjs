import { scoreTender } from '../../packages/core/scoring.mjs';
const company = { keywords: ['정보시스템', '유지관리'], excludeKeywords: ['건축'], regions: ['서울특별시'], isSme: true, licenses: ['소프트웨어사업자'], minBudget: 50_000_000, maxBudget: 1_000_000_000, references: [{ name: '교육 플랫폼 운영', field: 'IT', amount: 400_000_000 }] };
const tender = { title: '교육행정 정보시스템 유지관리', description: '통합 정보시스템 운영', region: '서울특별시', smeOnly: true, requiredLicenses: ['소프트웨어사업자'], field: 'IT', minimumReferenceAmount: 300_000_000, budget: 840_000_000, requiresBriefing: true };
console.log(JSON.stringify(scoreTender(company, tender), null, 2));
