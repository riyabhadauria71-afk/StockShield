/**
 * Backend Forge resolvers for the StockShield Team Intelligence Global Page.
 *
 * Security notes:
 * - Never logs raw user financial inputs or API credentials.
 * - Returns structured `{ ok, ... }` responses so the UI Kit frontend can
 *   handle validation and API errors cleanly.
 */

import Resolver from '@forge/resolver';
import { analyzeFinancialData } from '../services/geminiService';
import {
  getResearchRecord,
  listResearchHistory,
  saveResearchRecord
} from '../services/researchStore';
import {
  getLinkedReview,
  getLinkedReviewsForRecord,
  saveLinkedReview
} from '../services/jiraReviewStore';
import {
  createRiskIssue,
  listAccessibleProjects,
  validateProjectKey
} from '../services/jiraService';
import {
  listConfluenceSpaces,
  publishResearchReport
} from '../services/confluenceService';

import {
  getPublishedReport,
  savePublishedReport
} from '../services/confluenceStore';

const resolver = new Resolver();

/**
 * Runs a Gemini financial risk analysis on user-submitted company data
 * and saves the structured result (without raw financialInfo) to Forge KVS.
 */
resolver.define('analyzeCompany', async (req) => {
  try {
    const payload = req?.payload || {};
    const result = await analyzeFinancialData({
      companyName: payload.companyName,
      financialInfo: payload.financialInfo
    });

    const record = await saveResearchRecord({
      companyName: result.companyName,
      modelUsed: result.modelUsed,
      analysis: result.analysis
    });

    return { ok: true, record };
  } catch (error) {
    console.error('analyzeCompany failed:', error?.message || 'Unknown error');
    return {
      ok: false,
      error: error?.message || 'Unable to complete financial analysis.'
    };
  }
});

/**
 * Retrieves paginated research history records (newest-first, up to 100 records).
 */
resolver.define('getResearchHistory', async (req) => {
  try {
    const limit = req?.payload?.limit;
    const items = await listResearchHistory(limit);
    return { ok: true, items };
  } catch (error) {
    console.error('getResearchHistory failed:', error?.message || 'Unknown error');
    return {
      ok: false,
      error: error?.message || 'Unable to load research history.'
    };
  }
});

/**
 * Retrieves a single saved research record by ID.
 */
resolver.define('getResearchById', async (req) => {
  try {
    const id = req?.payload?.id;
    const record = await getResearchRecord(id);

    if (!record) {
      return { ok: false, error: 'Research record not found.' };
    }

    return { ok: true, record };
  } catch (error) {
    console.error('getResearchById failed:', error?.message || 'Unknown error');
    return {
      ok: false,
      error: error?.message || 'Unable to load research record.'
    };
  }
});

/**
 * Lists Jira projects accessible to the current user.
 */
resolver.define('getJiraProjects', async () => {
  try {
    const projects = await listAccessibleProjects();
    return { ok: true, projects };
  } catch (error) {
    console.error('getJiraProjects failed:', error?.message || 'Unknown error');
    return {
      ok: false,
      error: error?.message || 'Unable to load Jira projects.'
    };
  }
});

/**
 * Retrieves existing Jira review task links for a saved research report.
 */
resolver.define('getJiraReviewsForRecord', async (req) => {
  try {
    const reportId = req?.payload?.reportId;
    const linksByIndex = await getLinkedReviewsForRecord(reportId);
    return { ok: true, linksByIndex };
  } catch (error) {
    console.error('getJiraReviewsForRecord failed:', error?.message || 'Unknown error');
    return {
      ok: false,
      error: error?.message || 'Unable to load Jira review links.'
    };
  }
});

/**
 * Creates a Jira risk-review task for a specific risk from a saved research report.
 * Always reads risk details from the saved KVS report (never from frontend text)
 * and checks for an existing Jira link before creating a new issue.
 */
resolver.define('createRiskReviewTask', async (req) => {
  try {
    const payload = req?.payload || {};
    const reportId = typeof payload.reportId === 'string' ? payload.reportId.trim() : '';
    const riskIndex = Number(payload.riskIndex);
    const projectKey = validateProjectKey(payload.projectKey);

    if (!reportId) {
      return { ok: false, error: 'Research report ID is required.' };
    }
    if (!Number.isInteger(riskIndex) || riskIndex < 0) {
      return { ok: false, error: 'Valid risk index is required.' };
    }

    const report = await getResearchRecord(reportId);
    if (!report || !report.analysis) {
      return { ok: false, error: 'Saved research report not found.' };
    }

    const risks = Array.isArray(report.analysis.risks) ? report.analysis.risks : [];
    if (riskIndex >= risks.length) {
      return { ok: false, error: 'Selected risk index is out of range for this report.' };
    }

    const existingReview = await getLinkedReview(reportId, riskIndex);
    if (existingReview) {
      return {
        ok: false,
        duplicate: true,
        existingReview,
        error: `A Jira task (${existingReview.issueKey}) has already been created for this risk.`
      };
    }

    const risk = risks[riskIndex];
    const created = await createRiskIssue({
      projectKey,
      companyName: report.companyName,
      reportId: report.id,
      risk
    });

    const savedLink = await saveLinkedReview({
      reportId: report.id,
      riskIndex,
      issueKey: created.issueKey,
      projectKey: created.projectKey
    });

    return {
      ok: true,
      review: savedLink,
      issueKey: created.issueKey,
      issueUrl: created.issueUrl
    };
  } catch (error) {
    console.error('createRiskReviewTask failed:', error?.message || 'Unknown error');
    return {
      ok: false,
      error: error?.message || 'Unable to create Jira risk-review task.'
    };
  }
});
resolver.define('getConfluenceSpaces', async () => {
  try {
    const spaces = await listConfluenceSpaces();
    return { ok: true, spaces };
  } catch (error) {
    console.error('getConfluenceSpaces failed:', error?.message || 'Unknown error');
    return {
      ok: false,
      error: error?.message || 'Unable to load Confluence spaces.'
    };
  }
});

resolver.define('getConfluencePublication', async (req) => {
  try {
    const reportId = req?.payload?.reportId;

    if (typeof reportId !== 'string' || !reportId.trim()) {
      return { ok: false, error: 'A valid research report ID is required.' };
    }

    const publication = await getPublishedReport(reportId);

    return { ok: true, publication };
  } catch (error) {
    console.error('getConfluencePublication failed:', error?.message || 'Unknown error');
    return {
      ok: false,
      error: error?.message || 'Unable to check publication status.'
    };
  }
});

resolver.define('publishConfluenceReport', async (req) => {
  try {
    const reportId = req?.payload?.reportId;
    const spaceId = req?.payload?.spaceId;

    if (typeof reportId !== 'string' || !reportId.trim()) {
      return { ok: false, error: 'A valid research report ID is required.' };
    }

    if (typeof spaceId !== 'string' || !spaceId.trim()) {
      return { ok: false, error: 'Please select a Confluence space.' };
    }

    // Always load the trusted report from Forge storage.
    const report = await getResearchRecord(reportId.trim());

    if (!report || !report.analysis) {
      return { ok: false, error: 'Saved research report not found.' };
    }

    // Prevent publishing the same research report more than once.
    const existing = await getPublishedReport(reportId.trim());

    if (existing) {
      return {
        ok: false,
        duplicate: true,
        publication: existing,
        error: 'This research report has already been published to Confluence.'
      };
    }

    const created = await publishResearchReport(report, spaceId);

    const publication = await savePublishedReport({
      reportId: report.id,
      pageId: created.pageId,
      spaceId: created.spaceId,
      title: created.title,
      webui: created.webui
    });

    return { ok: true, publication };
  } catch (error) {
    console.error('publishConfluenceReport failed:', error?.message || 'Unknown error');
    return {
      ok: false,
      error: error?.message || 'Unable to publish the research report.'
    };
  }
});
export const handler = resolver.getDefinitions();
