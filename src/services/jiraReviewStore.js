/**
 * Forge Key-Value Store (KVS) persistence for Jira risk-review links.
 *
 * Design notes:
 * - Uses `@forge/kvs` with a separate `jira-review:` key prefix so `research:`
 *   records and `researchStore.js` remain untouched.
 * - Key format: `jira-review:<reportId>:<riskIndex>`
 * - Concurrency note: `@forge/kvs` does not provide an atomic conditional write
 *   (setIfAbsent / CAS). Checking `getLinkedReview()` before creating a Jira issue
 *   prevents duplicate tasks in normal sequential use, but simultaneous concurrent
 *   requests could still race before the link is written.
 */

import { kvs, WhereConditions } from '@forge/kvs';

const JIRA_REVIEW_PREFIX = 'jira-review:';
const KVS_PAGE_LIMIT = 20;
const MAX_LINKS_PER_REPORT = 100;

/**
 * Validates a research report ID.
 *
 * @param {unknown} reportId
 * @returns {string}
 */
function validateReportId(reportId) {
  const clean = typeof reportId === 'string' ? reportId.trim() : '';
  if (!clean || !/^[a-zA-Z0-9-]+$/.test(clean)) {
    throw new Error('Invalid research report ID.');
  }
  return clean;
}

/**
 * Validates a non-negative integer risk index.
 *
 * @param {unknown} riskIndex
 * @returns {number}
 */
function validateRiskIndex(riskIndex) {
  const parsed = Number(riskIndex);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error('Invalid risk index.');
  }
  return parsed;
}

/**
 * Builds the deterministic KVS key for a `(reportId, riskIndex)` pair.
 *
 * @param {string} reportId
 * @param {number} riskIndex
 * @returns {string}
 */
function buildReviewKey(reportId, riskIndex) {
  return `${JIRA_REVIEW_PREFIX}${reportId}:${riskIndex}`;
}

/**
 * Retrieves an existing Jira review link for a specific report and risk index.
 *
 * @param {string} reportId
 * @param {number} riskIndex
 * @returns {Promise<object | null>}
 */
export async function getLinkedReview(reportId, riskIndex) {
  const cleanReportId = validateReportId(reportId);
  const cleanRiskIndex = validateRiskIndex(riskIndex);

  const existing = await kvs.get(buildReviewKey(cleanReportId, cleanRiskIndex));
  return existing || null;
}

/**
 * Lists all Jira review links associated with a given research report,
 * returned as a map keyed by `riskIndex`.
 *
 * @param {string} reportId
 * @returns {Promise<Record<string, object>>}
 */
export async function getLinkedReviewsForRecord(reportId) {
  const cleanReportId = validateReportId(reportId);
  const prefix = `${JIRA_REVIEW_PREFIX}${cleanReportId}:`;
  const linksByIndex = {};
  let cursor = undefined;
  let count = 0;

  do {
    let queryBuilder = kvs
      .query()
      .where('key', WhereConditions.beginsWith(prefix))
      .limit(KVS_PAGE_LIMIT);

    if (cursor) {
      queryBuilder = queryBuilder.cursor(cursor);
    }

    const page = await queryBuilder.getMany();
    const results = Array.isArray(page?.results) ? page.results : [];

    for (const entry of results) {
      if (entry?.value && Number.isInteger(entry.value.riskIndex)) {
        linksByIndex[String(entry.value.riskIndex)] = entry.value;
        count += 1;
      }
    }

    cursor = page?.nextCursor;
  } while (cursor && count < MAX_LINKS_PER_REPORT);

  return linksByIndex;
}

/**
 * Saves a Jira issue link for a specific `(reportId, riskIndex)` pair.
 *
 * @param {object} params
 * @param {string} params.reportId
 * @param {number} params.riskIndex
 * @param {string} params.issueKey
 * @param {string} params.projectKey
 * @returns {Promise<object>}
 */
export async function saveLinkedReview({ reportId, riskIndex, issueKey, projectKey }) {
  const cleanReportId = validateReportId(reportId);
  const cleanRiskIndex = validateRiskIndex(riskIndex);

  const cleanIssueKey = typeof issueKey === 'string' ? issueKey.trim() : '';
  const cleanProjectKey = typeof projectKey === 'string' ? projectKey.trim() : '';

  if (!cleanIssueKey || !cleanProjectKey) {
    throw new Error('issueKey and projectKey are required to save a Jira review link.');
  }

  const linkRecord = {
    reportId: cleanReportId,
    riskIndex: cleanRiskIndex,
    issueKey: cleanIssueKey,
    issueUrl: `/browse/${cleanIssueKey}`,
    projectKey: cleanProjectKey,
    createdAt: new Date().toISOString()
  };

  await kvs.set(buildReviewKey(cleanReportId, cleanRiskIndex), linkRecord);
  return linkRecord;
}
