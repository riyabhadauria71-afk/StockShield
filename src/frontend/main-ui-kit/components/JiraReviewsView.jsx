/**
 * Jira Reviews view for StockShield Team Intelligence (Stage 2).
 *
 * Allows users to select a saved Gemini research report and a Jira project,
 * inspect identified risks, and create duplicate-guarded Jira review tasks.
 * Uses strictly verified @forge/react (v12.6.2) components.
 */

import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  DynamicTable,
  EmptyState,
  Heading,
  Inline,
  Label,
  Link,
  LoadingButton,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Strong,
  Text
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { cardStyle, formatTimestamp, getRiskAppearance } from './uiUtils';

/**
 * Jira Reviews Tab View.
 *
 * @param {object} props
 * @param {Array<object>} props.historyItems
 * @param {object | null} props.activeRecord
 * @param {() => void} props.onStartNewAnalysis
 */
export const JiraReviewsView = ({
  historyItems,
  activeRecord,
  onStartNewAnalysis
}) => {
  const safeHistory = Array.isArray(historyItems) ? historyItems : [];

  const [selectedReportId, setSelectedReportId] = useState(
    activeRecord?.id || safeHistory[0]?.id || ''
  );
  const [projects, setProjects] = useState([]);
  const [selectedProjectKey, setSelectedProjectKey] = useState('');
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [projectsError, setProjectsError] = useState(null);

  const [linksByIndex, setLinksByIndex] = useState({});
  const [isLoadingLinks, setIsLoadingLinks] = useState(false);
  const [linksError, setLinksError] = useState(null);

  const [creatingRiskIndex, setCreatingRiskIndex] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [lastCreatedIssue, setLastCreatedIssue] = useState(null);

  const historyIdsKey = safeHistory.map((item) => item.id).join('|');

  // Keep selectedReportId synchronized when activeRecord or historyItems change,
  // without overriding manual report selections in the dropdown.
  useEffect(() => {
    if (safeHistory.length === 0) {
      setSelectedReportId((prev) => (prev === '' ? prev : ''));
      return;
    }

    if (activeRecord?.id && safeHistory.some((item) => item.id === activeRecord.id)) {
      setSelectedReportId((prev) => (prev === activeRecord.id ? prev : activeRecord.id));
      return;
    }

    setSelectedReportId((prev) => {
      const stillExists = safeHistory.some((item) => item.id === prev);
      return stillExists ? prev : safeHistory[0].id;
    });
  }, [activeRecord?.id, historyIdsKey]);

  const loadProjects = async () => {
    setIsLoadingProjects(true);
    setProjectsError(null);
    try {
      const response = await invoke('getJiraProjects');
      if (response?.ok) {
        const list = Array.isArray(response.projects) ? response.projects : [];
        setProjects(list);
        if (list.length > 0 && !selectedProjectKey) {
          setSelectedProjectKey(list[0].key);
        }
      } else {
        setProjectsError(response?.error || 'Unable to load Jira projects.');
      }
    } catch (err) {
      setProjectsError(err?.message || 'Unable to load Jira projects.');
    } finally {
      setIsLoadingProjects(false);
    }
  };

  const loadLinksForReport = async (reportId) => {
    if (!reportId) {
      setLinksByIndex({});
      return;
    }

    setIsLoadingLinks(true);
    setLinksError(null);
    try {
      const response = await invoke('getJiraReviewsForRecord', { reportId });
      if (response?.ok) {
        setLinksByIndex(response.linksByIndex || {});
      } else {
        setLinksError(response?.error || 'Unable to load existing Jira review links.');
      }
    } catch (err) {
      setLinksError(err?.message || 'Unable to load existing Jira review links.');
    } finally {
      setIsLoadingLinks(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    setActionError(null);
    setLastCreatedIssue(null);
    loadLinksForReport(selectedReportId);
  }, [selectedReportId]);

  const handleCreateTask = async (riskIndex) => {
    if (creatingRiskIndex !== null || !selectedReportId || !selectedProjectKey) {
      return;
    }

    setCreatingRiskIndex(riskIndex);
    setActionError(null);
    setLastCreatedIssue(null);

    try {
      const response = await invoke('createRiskReviewTask', {
        reportId: selectedReportId,
        riskIndex,
        projectKey: selectedProjectKey
      });

      if (response?.ok && response.review) {
        setLinksByIndex((prev) => ({
          ...prev,
          [String(riskIndex)]: response.review
        }));
        setLastCreatedIssue({
          issueKey: response.issueKey,
          issueUrl: response.issueUrl
        });
      } else {
        if (response?.duplicate && response.existingReview) {
          setLinksByIndex((prev) => ({
            ...prev,
            [String(riskIndex)]: response.existingReview
          }));
        }
        setActionError(response?.error || 'Failed to create Jira risk-review task.');
      }
    } catch (err) {
      setActionError(err?.message || 'Unexpected error creating Jira task.');
    } finally {
      setCreatingRiskIndex(null);
    }
  };

  if (safeHistory.length === 0) {
    return (
      <Box xcss={cardStyle}>
        <EmptyState
          header="No research reports available"
          description="Run a Gemini financial risk analysis first so you can create Jira investigation tasks from identified risks."
          primaryAction={
            <Button appearance="primary" onClick={onStartNewAnalysis}>
              Start New Analysis
            </Button>
          }
        />
      </Box>
    );
  }

  const selectedReport =
    safeHistory.find((item) => item.id === selectedReportId) || safeHistory[0];
  const risks = Array.isArray(selectedReport?.analysis?.risks)
    ? selectedReport.analysis.risks
    : [];

  const reportOptions = safeHistory.map((item) => ({
    label: `${item.companyName} (${item.overallRiskLevel} Risk — ${formatTimestamp(item.createdAt)})`,
    value: item.id
  }));
  const selectedReportOption =
    reportOptions.find((opt) => opt.value === selectedReport?.id) || null;

  const projectOptions = projects.map((proj) => ({
    label: `${proj.name} (${proj.key})`,
    value: proj.key
  }));
  const selectedProjectOption =
    projectOptions.find((opt) => opt.value === selectedProjectKey) || null;

  const riskHead = {
    cells: [
      { key: 'title', content: 'Identified Risk' },
      { key: 'severity', content: 'Severity' },
      { key: 'details', content: 'Reasoning & Evidence' },
      { key: 'jira', content: 'Jira Review Task' }
    ]
  };

  const riskRows = risks.map((risk, index) => {
    const existingLink = linksByIndex[String(index)];
    const isCreatingThis = creatingRiskIndex === index;

    return {
      key: `jira-risk-${selectedReport.id}-${index}`,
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
          key: `details-${index}`,
          content: (
            <Stack space="space.050">
              <Text>{risk.reasoning}</Text>
              <Text>
                <Strong>Evidence:</Strong> {risk.evidence}
              </Text>
            </Stack>
          )
        },
        {
          key: `jira-${index}`,
          content: existingLink ? (
            <Stack space="space.050">
              <Lozenge appearance="success">Created</Lozenge>
              <Text>
                <Link href={existingLink.issueUrl} openNewTab>
                  {existingLink.issueKey}
                </Link>
              </Text>
            </Stack>
          ) : (
            <LoadingButton
              appearance="primary"
              isLoading={isCreatingThis}
              isDisabled={creatingRiskIndex !== null || !selectedProjectKey}
              onClick={() => handleCreateTask(index)}
            >
              Create Jira Task
            </LoadingButton>
          )
        }
      ]
    };
  });

  return (
    <Stack space="space.300">
      <SectionMessage appearance="warning" title="Jira Data Disclosure">
        <Text>
          Creating a Jira review task will copy the selected risk&apos;s title, severity,
          reasoning, supporting evidence, company name, and research report ID into the
          chosen Jira project.
        </Text>
      </SectionMessage>

      <Box xcss={cardStyle}>
        <Stack space="space.200">
          <Inline spread="space-between" alignBlock="center" shouldWrap>
            <Heading size="medium">Create Jira Risk-Review Tasks</Heading>
            <Button
              appearance="subtle"
              onClick={() => {
                loadProjects();
                loadLinksForReport(selectedReport?.id);
              }}
              isDisabled={isLoadingProjects || isLoadingLinks}
            >
              Refresh Projects & Links
            </Button>
          </Inline>

          <Stack space="space.150">
            <Box>
              <Label labelFor="jira-review-report-select">Saved Research Report</Label>
              <Select
                inputId="jira-review-report-select"
                options={reportOptions}
                value={selectedReportOption}
                onChange={(opt) => setSelectedReportId(opt?.value || '')}
                isDisabled={creatingRiskIndex !== null}
              />
            </Box>

            <Box>
              <Label labelFor="jira-review-project-select">Target Jira Project</Label>
              <Select
                inputId="jira-review-project-select"
                options={projectOptions}
                value={selectedProjectOption}
                placeholder={isLoadingProjects ? 'Loading Jira projects...' : 'Select a Jira project'}
                isLoading={isLoadingProjects}
                isDisabled={isLoadingProjects || creatingRiskIndex !== null || projectOptions.length === 0}
                onChange={(opt) => setSelectedProjectKey(opt?.value || '')}
              />
            </Box>
          </Stack>

          {projectsError && (
            <SectionMessage appearance="error" title="Could Not Load Jira Projects">
              <Text>{projectsError}</Text>
            </SectionMessage>
          )}

          {linksError && (
            <SectionMessage appearance="error" title="Could Not Load Existing Links">
              <Text>{linksError}</Text>
            </SectionMessage>
          )}

          {actionError && (
            <SectionMessage appearance="error" title="Jira Task Creation Failed">
              <Text>{actionError}</Text>
            </SectionMessage>
          )}

          {lastCreatedIssue && (
            <SectionMessage appearance="success" title="Jira Review Task Created">
              <Text>
                Created issue{' '}
                <Link href={lastCreatedIssue.issueUrl} openNewTab>
                  {lastCreatedIssue.issueKey}
                </Link>
                .
              </Text>
            </SectionMessage>
          )}
        </Stack>
      </Box>

      <Box xcss={cardStyle}>
        <Stack space="space.150">
          <Inline spread="space-between" alignBlock="center" shouldWrap>
            <Heading size="small">
              Risks for {selectedReport?.companyName} ({risks.length})
            </Heading>
            {isLoadingLinks && (
              <Inline alignBlock="center" space="space.100">
                <Spinner size="small" />
                <Text>Checking existing Jira tasks...</Text>
              </Inline>
            )}
          </Inline>

          {risks.length === 0 ? (
            <EmptyState
              header="No risks in this report"
              description="This research report did not identify any financial risks requiring Jira follow-up."
            />
          ) : (
            <DynamicTable head={riskHead} rows={riskRows} isFixedSize />
          )}
        </Stack>
      </Box>
    </Stack>
  );
};
