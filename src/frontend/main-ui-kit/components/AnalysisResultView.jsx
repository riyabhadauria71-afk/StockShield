/**
 * Structured AI Risk Intelligence Report view for StockShield Team Intelligence.
 * Uses strictly verified @forge/react UI Kit components.
 */

import React from 'react';
import {
  Box,
  DynamicTable,
  Heading,
  Inline,
  List,
  ListItem,
  Lozenge,
  SectionMessage,
  Stack,
  Strong,
  Text
} from '@forge/react';
import { cardStyle, formatTimestamp, getRiskAppearance } from './uiUtils';

/**
 * Renders a complete structured financial risk analysis record.
 *
 * @param {object} props
 * @param {object | null} props.record
 */
export const AnalysisResultView = ({ record }) => {
  if (!record || !record.analysis) {
    return null;
  }

  const { companyName, overallRiskLevel, modelUsed, createdAt, analysis } = record;
  const metrics = Array.isArray(analysis.metricsExplained) ? analysis.metricsExplained : [];
  const risks = Array.isArray(analysis.risks) ? analysis.risks : [];
  const limitations = Array.isArray(analysis.limitations) ? analysis.limitations : [];

  const riskHead = {
    cells: [
      { key: 'title', content: 'Identified Risk', isSortable: true },
      { key: 'severity', content: 'Severity', isSortable: true },
      { key: 'reasoning', content: 'Evidence & Reasoning' }
    ]
  };

  const riskRows = risks.map((risk, index) => ({
    key: `risk-${index}`,
    cells: [
      { key: `title-${index}`, content: <Strong>{risk.title}</Strong> },
      {
        key: `severity-${index}`,
        content: (
          <Lozenge appearance={getRiskAppearance(risk.severity)}>
            {risk.severity}
          </Lozenge>
        )
      },
      {
        key: `reasoning-${index}`,
        content: (
          <Stack space="space.050">
            <Text>{risk.reasoning}</Text>
            <Text>
              <Strong>Evidence:</Strong> {risk.evidence}
            </Text>
          </Stack>
        )
      }
    ]
  }));

  return (
    <Box xcss={cardStyle}>
      <Stack space="space.250">
        <Inline spread="space-between" alignBlock="center" shouldWrap>
          <Stack space="space.050">
            <Heading size="medium">{companyName} — Risk Intelligence Report</Heading>
            <Text>
              Analyzed: {formatTimestamp(createdAt)} | Model: {modelUsed}
            </Text>
          </Stack>
          <Lozenge appearance={getRiskAppearance(overallRiskLevel)} isBold>
            Overall Risk: {overallRiskLevel}
          </Lozenge>
        </Inline>

        <Stack space="space.075">
          <Heading size="small">Executive Summary</Heading>
          <Text>{analysis.summary}</Text>
        </Stack>

        <Stack space="space.075">
          <Heading size="small">Financial Metrics Explained</Heading>
          {metrics.length > 0 ? (
            <List type="unordered">
              {metrics.map((item, idx) => (
                <ListItem key={`metric-${idx}`}>
                  <Strong>{item.metric}</Strong> ({item.valueOrContext}): {item.explanation}
                </ListItem>
              ))}
            </List>
          ) : (
            <Text>No specific numeric metrics were extracted from the submitted text.</Text>
          )}
        </Stack>

        <Stack space="space.075">
          <Heading size="small">Identified Financial Risks ({risks.length})</Heading>
          {risks.length > 0 ? (
            <DynamicTable head={riskHead} rows={riskRows} isFixedSize />
          ) : (
            <Text>No material financial risks were identified in the submitted data.</Text>
          )}
        </Stack>

        <SectionMessage appearance="warning" title="Analytical Limitations & Data Scope">
          <List type="unordered">
            {limitations.map((limitation, idx) => (
              <ListItem key={`lim-${idx}`}>{limitation}</ListItem>
            ))}
          </List>
        </SectionMessage>
      </Stack>
    </Box>
  );
};
