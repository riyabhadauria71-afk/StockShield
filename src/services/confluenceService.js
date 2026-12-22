
import api, { route } from '@forge/api';

const MAX_TEXT_LENGTH = 12000;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function paragraph(text) {
  return `<p>${escapeHtml(text)}</p>`;
}

function buildReportHtml(report) {
  const analysis = report.analysis;
  const metrics = analysis.metricsExplained || [];
  const risks = analysis.risks || [];
  const limitations = analysis.limitations || [];

  const sections = [
    '<h1>StockShield Financial Risk Research Report</h1>',
    '<h2>Company Overview</h2>',
    paragraph(report.companyName),
    paragraph(`Overall Risk Level: ${analysis.overallRiskLevel}`),
    paragraph(`Research Report ID: ${report.id}`),
    paragraph(`Analysis Date: ${report.createdAt}`),
    '<h2>Executive Summary</h2>',
    paragraph(analysis.summary),
    '<h2>Financial Metrics Explained</h2>',
    ...metrics.flatMap((item) => [
      `<h3>${escapeHtml(item.metric)}</h3>`,
      paragraph(`Value or Context: ${item.valueOrContext}`),
      paragraph(item.explanation)
    ]),
    '<h2>Identified Financial Risks</h2>'
  ];

  risks.forEach((risk, index) => {
    sections.push(
      `<h3>${index + 1}. ${escapeHtml(risk.title)}</h3>`,
      paragraph(`Severity: ${risk.severity}`),
      paragraph(`Reasoning: ${risk.reasoning}`),
      paragraph(`Supporting Evidence: ${risk.evidence}`)
    );
  });

  sections.push('<h2>Research Limitations</h2>');

  limitations.forEach((item) => {
    sections.push(`<p>${escapeHtml(item)}</p>`);
  });

  sections.push(
    '<hr />',
    '<p>Generated using StockShield Team Intelligence. AI-generated research should be independently verified and is not investment advice.</p>'
  );

  const html = sections.join('');

  if (html.length > MAX_TEXT_LENGTH) {
    throw new Error('Report is too large to publish. Reduce the report content first.');
  }

  return html;
}

async function readResponse(response, action) {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      data?.message ||
      data?.errors?.[0]?.message ||
      `Confluence ${action} failed (${response.status}).`;

    throw new Error(message);
  }

  return data;
}

export async function listConfluenceSpaces() {
  const response = await api.asUser().requestConfluence(
    route`/wiki/api/v2/spaces?limit=100&status=current`
  );

  const data = await readResponse(response, 'space listing');

  return (Array.isArray(data.results) ? data.results : []).map((space) => ({
    id: String(space.id),
    name: space.name,
    key: space.key || ''
  }));
}

export async function publishResearchReport(report, spaceId) {
  const cleanSpaceId = typeof spaceId === 'string' ? spaceId.trim() : '';

  if (!cleanSpaceId || !/^\d+$/.test(cleanSpaceId)) {
    throw new Error('Please select a valid Confluence space.');
  }

  if (!report?.id || !report?.analysis) {
    throw new Error('A valid saved research report is required.');
  }

  const title = `StockShield Risk Report - ${report.companyName} - ${report.id}`;

  const payload = {
    spaceId: Number(cleanSpaceId),
    status: 'current',
    title,
    body: {
      representation: 'storage',
      value: buildReportHtml(report)
    }
  };

  const response = await api.asUser().requestConfluence(
    route`/wiki/api/v2/pages`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    }
  );

  const page = await readResponse(response, 'page creation');

  if (!page.id) {
    throw new Error('Confluence did not return a page ID.');
  }

  return {
    pageId: String(page.id),
    title: page.title || title,
    spaceId: cleanSpaceId,
    webui: page._links?.webui || ''
  };
}
