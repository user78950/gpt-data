import { ensureTenderActionsTable, listTenderActions } from '../storage/actions.mjs';
import { ensureTenderChecklistTable, listTenderChecklists } from '../storage/checklists.mjs';
import { ensureDefaultCompany, listRecommendations, openDatabase } from '../storage/db.mjs';
import { buildDailyDigest } from './daily-digest.mjs';

const db = openDatabase();
ensureTenderActionsTable(db);
ensureTenderChecklistTable(db);
const company = ensureDefaultCompany(db);
const digest = buildDailyDigest({ company, tenders: listRecommendations(db, company.id), actions: listTenderActions(db, company.id), checklists: listTenderChecklists(db, company.id) });
console.log(`제목: ${digest.subject}\n\n${digest.text}`);
db.close();
