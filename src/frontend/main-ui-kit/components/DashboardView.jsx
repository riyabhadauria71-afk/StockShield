/**
 * Dashboard view for StockShield Team Intelligence.
 *
 * Computes all KPIs, Risk Distribution chart data, and Recent Research activity
 * strictly from real `getResearchHistory` records.
 */

import React from 'react';
import {
  Box,
  Button,
  DonutChart,
  DynamicTable,
  EmptyState,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Strong,
  Text
} from '@forge/react';
import {
  cardStyle,
  computeDashboardMetrics,
  formatTimestamp,
  getRiskAppearance,
  kpiCardStyle
} from './uiUtils';

/**
 * Renders a single KPI metric card using Atlassian Design System tokens.
 */
const KpiCard = ({ label, value, badgeText, badgeAppearance }) => (
  <Box xcss={kpiCardStyle}>
    <Stack space="space.100">
      <Text>{label}</Text>
      <Inline spread="space-between" alignBlock="center" space="space.100">
        <Heading size="xlarge">{String(value)}</Heading>
        {badgeText && (
          <Lozenge appearance={badgeAppearance || 'default'}>{badgeText}</Lozenge>
        )}
      </Inline>
    </Stack>
  </Box>
);

/**
 * Main Dashboard View.
 *
 * @param {object} props
 * @param {Array<object>} props.historyItems
 * @param {boolean} props.isLoading
 * @param {string | null} props.error
 * @param {() => void} props.onRefresh
 * @param {() => void} props.onStartNewAnalysis
 * @param {(record: object) => void} props.onSelectRecord
 */
export const DashboardView = ({
  historyItems,
  isLoading,
  error,
  onRefresh,
  onStartNewAnalysis,
  onSelectRecord
}) => {
  const metrics = computeDashboardMetrics(historyItems);

  const recentHead = {
    cells: [
      { key: 'company', content: 'Company' },
      { key: 'risk', content: 'Overall Risk' },
      { key: 'count', content: 'Risks Found' },
      { key: 'date', content: 'Analyzed At' },
      { key: 'action', content: 'Report' }
    ]
  };

  const recentRows = metrics.recentRecords.map((item) => ({
    key: `recent-${item.id}`,
    cells: [
      { key: `recent-company-${item.id}`, content: <Strong>{item.companyName}</Strong> },
      {
        key: `recent-risk-${item.id}`,
        content: (
          <Lozenge appearance={getRiskAppearance(item.overallRiskLevel)}>
            {item.overallRiskLevel}
          </Lozenge>
        )
      },
      {
        key: `recent-count-${item.id}`,
        content: String(Array.isArray(item.analysis?.risks) ? item.analysis.risks.length : 0)
      },
      { key: `recent-date-${item.id}`, content: formatTimestamp(item.createdAt) },
      {
        key: `recent-action-${item.id}`,
        content: (
          <Button appearance="subtle" onClick={() => onSelectRecord(item)}>
            View Report
          </Button>
        )
      }
    ]
  }));

  return (
    <Stack space="space.300">
      <Inline spread="space-between" alignBlock="center" shouldWrap>
        <Stack space="space.050">
          <Heading size="medium">Risk Intelligence Overview</Heading>
          <Text>
            Portfolio-level summary of AI-analyzed companies and identified financial risks.
          </Text>
        </Stack>
        <Inline space="space.100">
          <Button appearance="subtle" onClick={onRefresh} isDisabled={isLoading}>
            Refresh
          </Button>
          <Button appearance="primary" onClick={onStartNewAnalysis}>
            New Analysis
          </Button>
        </Inline>
      </Inline>

      {error && (
        <SectionMessage appearance="error" title="Could Not Load Dashboard Data">
          <Text>{error}</Text>
        </SectionMessage>
      )}

      {isLoading ? (
        <Box xcss={cardStyle}>
          <Inline alignBlock="center" space="space.100">
            <Spinner size="medium" />
            <Text>Loading research intelligence...</Text>
          </Inline>
        </Box>
      ) : metrics.totalCompanies === 0 ? (
        <Box xcss={cardStyle}>
          <EmptyState
            header="No financial research analyses yet"
            description="Run your first AI-powered company financial analysis to populate risk KPIs, distribution charts, and recent activity."
            primaryAction={
              <Button appearance="primary" onClick={onStartNewAnalysis}>
                Start New Analysis
              </Button>
            }
          />
        </Box>
      ) : (
        <Stack space="space.300">
          <Inline space="space.200" shouldWrap>
            <KpiCard
              label="Companies Analyzed"
              value={metrics.totalCompanies}
              badgeText="Total"
              badgeAppearance="inprogress"
            />
            <KpiCard
              label="High-Risk Companies"
              value={metrics.highRiskCount}
              badgeText="High"
              badgeAppearance="removed"
            />
            <KpiCard
              label="Medium-Risk Companies"
              value={metrics.mediumRiskCount}
              badgeText="Medium"
              badgeAppearance="moved"
            />
            <KpiCard
              label="Total Risks Identified"
              value={metrics.totalRisksIdentified}
              badgeText="Findings"
              badgeAppearance="default"
            />
          </Inline>

          <Box xcss={cardStyle}>
            <Stack space="space.200">
              <Inline spread="space-between" alignBlock="center" shouldWrap>
                <Stack space="space.050">
                  <Heading size="small">Risk Distribution</Heading>
                  <Text>Breakdown of analyzed companies by overall risk rating.</Text>
                </Stack>
                <Inline space="space.100" shouldWrap>
                  <Lozenge appearance="success">Low: {metrics.lowRiskCount}</Lozenge>
                  <Lozenge appearance="moved">Medium: {metrics.mediumRiskCount}</Lozenge>
                  <Lozenge appearance="removed">High: {metrics.highRiskCount}</Lozenge>
                </Inline>
              </Inline>

              {metrics.distributionData.length > 0 && (
                <DonutChart
                  data={metrics.distributionData}
                  colorAccessor="riskLevel"
                  valueAccessor="count"
                  labelAccessor="label"
                  height={260}
                  showMarkLabels
                  showBorder={false}
                />
              )}
            </Stack>
          </Box>

          <Box xcss={cardStyle}>
            <Stack space="space.150">
              <Inline spread="space-between" alignBlock="center">
                <Heading size="small">Recent Research Activity</Heading>
                <Text>Showing latest {metrics.recentRecords.length} of {metrics.totalCompanies}</Text>
              </Inline>
              <DynamicTable head={recentHead} rows={recentRows} isFixedSize />
            </Stack>
          </Box>
        </Stack>
      )}
    </Stack>
  );
};
