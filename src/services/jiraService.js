/**
 * Server-side Jira Cloud REST API v3 integration for StockShield Team Intelligence.
 *
 * Security & privacy notes:
 * - Uses `api.asUser().requestJira(...)` so Jira enforces the active user's permissions.
 * - Uses `route` template literals from `@forge/api` for safe URL construction.
 * - Never logs full request bodies, financial details, or risk evidence.
 */

import api, { route } from '@forge/api';

const PROJECT_KEY_REGEX = /^[A-Z][A-Z0-9_]{0,29}$/;
const MAX_SUMMARY_LENGTH = 255;
const PROJECT_PAGE_SIZE = 50;
const MAX_PROJECT_PAGES = 20;

/**
 * Validates a Jira project key format.
 *
 * @param {unknown} projectKey
 * @returns {string}
 */
export function validateProjectKey(projectKey) {
  const clean = typeof projectKey === 'string' ? projectKey.trim().toUpperCase() : '';
  if (!clean || !PROJECT_KEY_REGEX.test(clean)) {
    throw new Error('Invalid Jira project key.');
  }
  return clean;
}

/**
 * Extracts a safe, user-facing error message from a failed Jira REST response.
 *
 * @param {Response} response
 * @param {string} fallbackMessage
 * @returns {Promise<string>}
 */
async function extractJiraError(response, fallbackMessage) {
  if (response.status === 401 || response.status === 403) {
    return 'You do not have permission to perform this action in the selected Jira project.';
  }
  if (response.status === 404) {
    return 'The requested Jira project or resource was not found.';
  }

  const errorData = await response.json().catch(() => null);
  const errorMessages = Array.isArray(errorData?.errorMessages) ? errorData.errorMessages : [];
  const fieldErrors = errorData?.errors && typeof errorData.errors === 'object'
    ? Object.values(errorData.errors)
    : [];

  const combined = [...errorMessages, ...fieldErrors]
    .filter((msg) => typeof msg === 'string' && msg.trim().length > 0)
    .join(' ');

  return combined || `${fallbackMessage} (HTTP ${response.status}).`;
}

/**
 * Lists all Jira projects accessible to the current user, following Jira's
 * `startAt` / `isLast` / `total` pagination with a hard page cap to prevent infinite loops.
 *
 * @returns {Promise<Array<{ id: string, key: string, name: string }>>}
 */
export async function listAccessibleProjects() {
  const projects = [];
  let startAt = 0;

  for (let page = 0; page < MAX_PROJECT_PAGES; page += 1) {
    const response = await api.asUser().requestJira(
      route`/rest/api/3/project/search?startAt=${startAt}&maxResults=${PROJECT_PAGE_SIZE}&orderBy=name`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json'
        }
      }
    );

    if (!response.ok) {
      const message = await extractJiraError(response, 'Unable to list Jira projects');
      throw new Error(message);
    }

    const data = await response.json().catch(() => null);
    const values = Array.isArray(data?.values) ? data.values : [];

    for (const project of values) {
      if (project && typeof project.key === 'string' && typeof project.name === 'string') {
        projects.push({
          id: String(project.id || project.key),
          key: project.key,
          name: project.name
        });
      }
    }

    if (values.length === 0 || data?.isLast === true) {
      break;
    }

    const nextStartAt = startAt + values.length;
    if (typeof data?.total === 'number' && nextStartAt >= data.total) {
      break;
    }

    startAt = nextStartAt;
  }

  return projects;
}

/**
 * Resolves a valid non-subtask issue type ID (preferring "Task") for a Jira project.
 *
 * @param {string} projectKey
 * @returns {Promise<string>}
 */
async function resolveTaskIssueTypeId(projectKey) {
  const cleanProjectKey = validateProjectKey(projectKey);

  const response = await api.asUser().requestJira(
    route`/rest/api/3/issue/createmeta/${cleanProjectKey}/issuetypes`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json'
      }
    }
  );

  if (!response.ok) {
    const message = await extractJiraError(response, 'Unable to load issue types for project');
    throw new Error(message);
  }

  const data = await response.json().catch(() => null);
  const issueTypes = Array.isArray(data?.issueTypes)
    ? data.issueTypes
    : Array.isArray(data?.values)
      ? data.values
      : [];

  const nonSubtasks = issueTypes.filter((it) => it && !it.subtask && it.id);
  if (nonSubtasks.length === 0) {
    throw new Error(`No standard issue types are available in project ${cleanProjectKey}.`);
  }

  const taskType = nonSubtasks.find(
    (it) => typeof it.name === 'string' && it.name.trim().toLowerCase() === 'task'
  );

  return String((taskType || nonSubtasks[0]).id);
}

/**
 * Builds a valid Atlassian Document Format (ADF) description for a risk-review task.
 *
 * @param {object} params
 * @param {string} params.companyName
 * @param {string} params.reportId
 * @param {object} params.risk
 * @returns {object}
 */
function buildRiskDescriptionAdf({ companyName, reportId, risk }) {
  return {
    type: 'doc',
    version: 1,
    content: [
      {
        type: 'heading',
        attrs: { level: 3 },
        content: [{ type: 'text', text: 'StockShield Risk Investigation' }]
      },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Company: ', marks: [{ type: 'strong' }] },
          { type: 'text', text: companyName }
        ]
      },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Risk Title: ', marks: [{ type: 'strong' }] },
          { type: 'text', text: risk.title }
        ]
      },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Severity: ', marks: [{ type: 'strong' }] },
          { type: 'text', text: risk.severity }
        ]
      },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Research Report ID: ', marks: [{ type: 'strong' }] },
          { type: 'text', text: reportId }
        ]
      },
      {
        type: 'heading',
        attrs: { level: 4 },
        content: [{ type: 'text', text: 'Reasoning' }]
      },
      {
        type: 'paragraph',
        content: [{ type: 'text', text: risk.reasoning }]
      },
      {
        type: 'heading',
        attrs: { level: 4 },
        content: [{ type: 'text', text: 'Supporting Evidence' }]
      },
      {
        type: 'paragraph',
        content: [{ type: 'text', text: risk.evidence }]
      }
    ]
  };
}

/**
 * Creates a Jira risk-review task in the selected project via POST /rest/api/3/issue.
 *
 * @param {object} params
 * @param {string} params.projectKey
 * @param {string} params.companyName
 * @param {string} params.reportId
 * @param {object} params.risk
 * @returns {Promise<{ issueKey: string, issueId: string, issueUrl: string, projectKey: string }>}
 */
export async function createRiskIssue({ projectKey, companyName, reportId, risk }) {
  const cleanProjectKey = validateProjectKey(projectKey);
  const issueTypeId = await resolveTaskIssueTypeId(cleanProjectKey);

  const severityLabel = String(risk.severity || 'MEDIUM').toUpperCase();
  const rawSummary = `[StockShield][${severityLabel}] ${companyName}: ${risk.title}`;
  const summary = rawSummary.length > MAX_SUMMARY_LENGTH
    ? `${rawSummary.slice(0, MAX_SUMMARY_LENGTH - 3)}...`
    : rawSummary;

  const bodyData = {
    fields: {
      project: { key: cleanProjectKey },
      issuetype: { id: issueTypeId },
      summary,
      description: buildRiskDescriptionAdf({ companyName, reportId, risk })
    }
  };

  const response = await api.asUser().requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(bodyData)
  });

  if (!response.ok) {
    const message = await extractJiraError(response, 'Failed to create Jira risk-review task');
    throw new Error(message);
  }

  const created = await response.json().catch(() => null);
  if (!created || typeof created.key !== 'string' || !created.key) {
    throw new Error('Jira created the issue but did not return an issue key.');
  }

  return {
    issueKey: created.key,
    issueId: String(created.id || ''),
    issueUrl: `/browse/${created.key}`,
    projectKey: cleanProjectKey
  };
}
