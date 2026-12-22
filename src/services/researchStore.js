/**
 * Forge Key-Value Store (KVS) persistence layer for StockShield research history.
 *
 * Design notes:
 * - Uses `@forge/kvs` (requires `storage:app` scope in manifest.yml).
 * - Does NOT store raw user-submitted financialInfo by default to protect sensitive data.
 * - Note: The stored AI `analysis` object itself may still contain sensitive financial details
 *   (such as summarized metrics, figures, or risk evidence) and must never be logged.
 * - Uses a reverse-timestamp key prefix (`research:<reverseEpochMs>-<random>`) so
 *   KVS's ascending lexicographical key order returns the newest records first.
 * - Handles KVS pagination (`nextCursor` + page limit of 20) up to a 100-record cap.
 */

import crypto from 'crypto';
import { kvs, WhereConditions } from '@forge/kvs';

const RESEARCH_KEY_PREFIX = 'research:';
const MAX_EPOCH_MS = 9999999999999;
const KVS_PAGE_LIMIT = 20;
const MAX_HISTORY_RECORDS = 100;
const VALID_RISK_LEVELS = ['Low', 'Medium', 'High'];

/**
 * Generates a sortable ID whose lexicographical order is newest-first.
 *
 * @param {number} timestampMs
 * @returns {string}
 */
function createSortableRecordId(timestampMs) {
  const reverseTimestamp = String(Math.max(0, MAX_EPOCH_MS - timestampMs)).padStart(13, '0');
  const randomSuffix = crypto.randomBytes(4).toString('hex');
  return `${reverseTimestamp}-${randomSuffix}`;
}

/**
 * Validates and normalizes inputs to `saveResearchRecord()` before persisting to KVS.
 * Ensures only expected structured analysis fields are stored (never raw financialInfo).
 *
 * @param {unknown} params
 * @returns {{ companyName: string, modelUsed: string, analysis: object }}
 */
function validateSaveInput(params) {
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    throw new Error('Invalid research record payload.');
  }

  const companyName = typeof params.companyName === 'string' ? params.companyName.trim() : '';
  if (!companyName) {
    throw new Error('companyName is required to save a research record.');
  }

  const modelUsed = typeof params.modelUsed === 'string' ? params.modelUsed.trim() : '';
  if (!modelUsed) {
    throw new Error('modelUsed is required to save a research record.');
  }

  const analysis = params.analysis;
  if (!analysis || typeof analysis !== 'object' || Array.isArray(analysis)) {
    throw new Error('analysis must be a valid object.');
  }

  if (!VALID_RISK_LEVELS.includes(analysis.overallRiskLevel)) {
    throw new Error('analysis.overallRiskLevel must be Low, Medium, or High.');
  }

  const summary = typeof analysis.summary === 'string' ? analysis.summary.trim() : '';
  if (!summary) {
    throw new Error('analysis.summary is required to save a research record.');
  }

  if (
    !Array.isArray(analysis.metricsExplained) ||
    !Array.isArray(analysis.risks) ||
    !Array.isArray(analysis.limitations)
  ) {
    throw new Error('analysis must include metricsExplained, risks, and limitations arrays.');
  }

  const metricsExplained = analysis.metricsExplained.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error('analysis.metricsExplained contains an invalid entry.');
    }

    const metric = typeof item.metric === 'string' ? item.metric.trim() : '';
    const valueOrContext = typeof item.valueOrContext === 'string' ? item.valueOrContext.trim() : '';
    const explanation = typeof item.explanation === 'string' ? item.explanation.trim() : '';

    if (!metric || !valueOrContext || !explanation) {
      throw new Error(
        'analysis.metricsExplained entries must include non-empty metric, valueOrContext, and explanation strings.'
      );
    }

    return {
      metric,
      valueOrContext,
      explanation
    };
  });

  const risks = analysis.risks.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error('analysis.risks contains an invalid entry.');
    }

    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const severity = VALID_RISK_LEVELS.includes(item.severity) ? item.severity : null;
    const reasoning = typeof item.reasoning === 'string' ? item.reasoning.trim() : '';
    const evidence = typeof item.evidence === 'string' ? item.evidence.trim() : '';

    if (!severity) {
      throw new Error('analysis.risks entries must have a severity of Low, Medium, or High.');
    }
    if (!title || !reasoning || !evidence) {
      throw new Error(
        'analysis.risks entries must include non-empty title, reasoning, and evidence strings.'
      );
    }

    return {
      title,
      severity,
      reasoning,
      evidence
    };
  });

  const limitations = analysis.limitations.map((item) => {
    if (typeof item !== 'string' || !item.trim()) {
      throw new Error('analysis.limitations must contain only non-empty strings.');
    }
    return item.trim();
  });

  return {
    companyName,
    modelUsed,
    analysis: {
      summary,
      overallRiskLevel: analysis.overallRiskLevel,
      metricsExplained,
      risks,
      limitations
    }
  };
}

/**
 * Normalizes `maxRecords` to a positive integer capped at MAX_HISTORY_RECORDS (100).
 *
 * @param {unknown} maxRecords
 * @returns {number}
 */
function normalizeMaxRecords(maxRecords) {
  if (maxRecords === undefined || maxRecords === null || maxRecords === '') {
    return MAX_HISTORY_RECORDS;
  }

  const parsed = Number(maxRecords);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return MAX_HISTORY_RECORDS;
  }

  return Math.min(Math.floor(parsed), MAX_HISTORY_RECORDS);
}

/**
 * Persists a completed financial risk analysis in Forge KVS without storing
 * the raw user-provided financial text.
 *
 * @param {object} params
 * @param {string} params.companyName
 * @param {string} params.modelUsed
 * @param {object} params.analysis
 * @returns {Promise<object>}
 */
export async function saveResearchRecord(params) {
  const { companyName, modelUsed, analysis } = validateSaveInput(params);
  const nowMs = Date.now();
  const id = createSortableRecordId(nowMs);
  const storageKey = `${RESEARCH_KEY_PREFIX}${id}`;

  const record = {
    id,
    companyName,
    overallRiskLevel: analysis.overallRiskLevel,
    modelUsed,
    createdAt: new Date(nowMs).toISOString(),
    analysis
  };

  await kvs.set(storageKey, record);
  return record;
}

/**
 * Retrieves a single research record by its ID.
 *
 * @param {string} id
 * @returns {Promise<object | null>}
 */
export async function getResearchRecord(id) {
  const cleanId = typeof id === 'string' ? id.trim() : '';
  if (!cleanId || !/^[a-zA-Z0-9-]+$/.test(cleanId)) {
    throw new Error('Invalid research record ID.');
  }

  const record = await kvs.get(`${RESEARCH_KEY_PREFIX}${cleanId}`);
  return record || null;
}

/**
 * Lists up to `maxRecords` (capped at 100) research history records ordered newest-first.
 * Properly handles KVS `{ results, nextCursor }` pagination.
 *
 * @param {number} [maxRecords=100]
 * @returns {Promise<object[]>}
 */
export async function listResearchHistory(maxRecords = MAX_HISTORY_RECORDS) {
  const cappedMax = normalizeMaxRecords(maxRecords);
  const collected = [];
  let cursor = undefined;

  do {
    const remaining = cappedMax - collected.length;
    const pageLimit = Math.min(KVS_PAGE_LIMIT, remaining);

    let queryBuilder = kvs
      .query()
      .where('key', WhereConditions.beginsWith(RESEARCH_KEY_PREFIX))
      .limit(pageLimit);

    if (cursor) {
      queryBuilder = queryBuilder.cursor(cursor);
    }

    const page = await queryBuilder.getMany();
    const results = Array.isArray(page?.results) ? page.results : [];

    for (const entry of results) {
      if (entry && entry.value) {
        collected.push(entry.value);
      }
    }

    cursor = page?.nextCursor;
  } while (cursor && collected.length < cappedMax);

  // Defensive sort by createdAt descending in case of clock skew.
  collected.sort((a, b) => {
    const timeA = Date.parse(a?.createdAt || '') || 0;
    const timeB = Date.parse(b?.createdAt || '') || 0;
    return timeB - timeA;
  });

  return collected.slice(0, cappedMax);
}
