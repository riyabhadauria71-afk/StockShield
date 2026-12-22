/**
 * Shared UI utilities, design-token styles, and dashboard metric helpers
 * for StockShield Team Intelligence (Atlassian Forge Native UI Kit).
 *
 * Uses strictly Atlassian Design System tokens via `xcss` so surfaces
 * automatically adapt to Jira Light and Dark modes.
 */

import { xcss } from '@forge/react';

export const cardStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  padding: 'space.250',
  borderRadius: 'border.radius.200',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderColor: 'color.border'
});

export const sunkenCardStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  padding: 'space.200',
  borderRadius: 'border.radius.200',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderColor: 'color.border'
});

export const kpiCardStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  padding: 'space.200',
  borderRadius: 'border.radius.200',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderColor: 'color.border',
  minWidth: '180px'
});

/**
 * Maps Low / Medium / High risk levels to Atlassian Lozenge appearances.
 *
 * @param {'Low' | 'Medium' | 'High'} level
 * @returns {'success' | 'moved' | 'removed' | 'default'}
 */
export function getRiskAppearance(level) {
  if (level === 'Low') return 'success';
  if (level === 'Medium') return 'moved';
  if (level === 'High') return 'removed';
  return 'default';
}

/**
 * Formats an ISO timestamp for readable table and card display.
 *
 * @param {string} isoString
 * @returns {string}
 */
export function formatTimestamp(isoString) {
  if (!isoString) return 'Unknown';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString();
}

/**
 * Computes real dashboard KPIs and chart series from Forge KVS research records.
 * Never invents or simulates numbers.
 *
 * @param {Array<object>} items
 * @returns {{
 *   totalCompanies: number,
 *   highRiskCount: number,
 *   mediumRiskCount: number,
 *   lowRiskCount: number,
 *   totalRisksIdentified: number,
 *   distributionData: Array<{ riskLevel: string, count: number, label: string }>,
 *   recentRecords: Array<object>
 * }}
 */
export function computeDashboardMetrics(items) {
  const safeItems = Array.isArray(items) ? items : [];

  let highRiskCount = 0;
  let mediumRiskCount = 0;
  let lowRiskCount = 0;
  let totalRisksIdentified = 0;

  for (const item of safeItems) {
    if (item?.overallRiskLevel === 'High') {
      highRiskCount += 1;
    } else if (item?.overallRiskLevel === 'Medium') {
      mediumRiskCount += 1;
    } else if (item?.overallRiskLevel === 'Low') {
      lowRiskCount += 1;
    }

    const risks = Array.isArray(item?.analysis?.risks) ? item.analysis.risks : [];
    totalRisksIdentified += risks.length;
  }

  const distributionData = [
    { riskLevel: 'Low', count: lowRiskCount, label: `Low (${lowRiskCount})` },
    { riskLevel: 'Medium', count: mediumRiskCount, label: `Medium (${mediumRiskCount})` },
    { riskLevel: 'High', count: highRiskCount, label: `High (${highRiskCount})` }
  ].filter((entry) => entry.count > 0);

  return {
    totalCompanies: safeItems.length,
    highRiskCount,
    mediumRiskCount,
    lowRiskCount,
    totalRisksIdentified,
    distributionData,
    recentRecords: safeItems.slice(0, 5)
  };
}
