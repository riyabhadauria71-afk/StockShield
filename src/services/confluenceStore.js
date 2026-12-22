
import { kvs, WhereConditions } from '@forge/kvs';

const PREFIX = 'confluence:';

function validateReportId(id) {
  const clean = typeof id === 'string' ? id.trim() : '';

  if (!clean || !/^[a-zA-Z0-9-]+$/.test(clean)) {
    throw new Error('Invalid research report ID.');
  }

  return clean;
}

export async function getPublishedReport(reportId) {
  const id = validateReportId(reportId);
  return (await kvs.get(`${PREFIX}${id}`)) || null;
}

export async function savePublishedReport(params) {
  const reportId = validateReportId(params?.reportId);
  const pageId = String(params?.pageId || '').trim();
  const spaceId = String(params?.spaceId || '').trim();

  if (!pageId || !spaceId) {
    throw new Error('Confluence page ID and space ID are required.');
  }

  const record = {
    reportId,
    pageId,
    spaceId,
    spaceName: String(params.spaceName || ''),
    title: String(params.title || ''),
    webui: String(params.webui || ''),
    publishedAt: new Date().toISOString()
  };

  await kvs.set(`${PREFIX}${reportId}`, record);

  return record;
}

export async function listPublishedReports() {
  const history = await kvs.query()
  .where('key', WhereConditions.beginsWith(PREFIX))
    .limit(100)
    .getMany();

  return (history.results || [])
    .map((entry) => entry.value)
    .filter(Boolean)
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}
