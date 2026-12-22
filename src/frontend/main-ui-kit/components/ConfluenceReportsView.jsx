
import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  EmptyState,
  Heading,
  Inline,
  Label,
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
import { cardStyle, formatTimestamp } from './uiUtils';

export const ConfluenceReportsView = ({ historyItems, activeRecord }) => {
  const safeHistory = Array.isArray(historyItems) ? historyItems : [];

  const [selectedReportId, setSelectedReportId] = useState(
    activeRecord?.id || safeHistory[0]?.id || ''
  );

  const [spaces, setSpaces] = useState([]);
  const [selectedSpaceId, setSelectedSpaceId] = useState('');
  const [isLoadingSpaces, setIsLoadingSpaces] = useState(false);
  const [spacesError, setSpacesError] = useState(null);

  const [publication, setPublication] = useState(null);
  const [isLoadingPublication, setIsLoadingPublication] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [actionError, setActionError] = useState(null);

  const historyIdsKey = safeHistory.map((item) => item.id).join('|');

  useEffect(() => {
    if (safeHistory.length === 0) {
      setSelectedReportId('');
      return;
    }

    if (
      activeRecord?.id &&
      safeHistory.some((item) => item.id === activeRecord.id)
    ) {
      setSelectedReportId(activeRecord.id);
      return;
    }

    setSelectedReportId((previous) =>
      safeHistory.some((item) => item.id === previous)
        ? previous
        : safeHistory[0].id
    );
  }, [activeRecord?.id, historyIdsKey]);

  const loadSpaces = async () => {
    setIsLoadingSpaces(true);
    setSpacesError(null);

    try {
      const response = await invoke('getConfluenceSpaces');

      if (response?.ok) {
        const list = Array.isArray(response.spaces)
          ? response.spaces
          : [];

        setSpaces(list);

        setSelectedSpaceId((previous) =>
          list.some((space) => space.id === previous)
            ? previous
            : list[0]?.id || ''
        );
      } else {
        setSpacesError(
          response?.error || 'Unable to load Confluence spaces.'
        );
      }
    } catch (error) {
      setSpacesError(
        error?.message || 'Unable to load Confluence spaces.'
      );
    } finally {
      setIsLoadingSpaces(false);
    }
  };

  const loadPublication = async (reportId) => {
    if (!reportId) {
      setPublication(null);
      return;
    }

    setIsLoadingPublication(true);
    setActionError(null);

    try {
      const response = await invoke('getConfluencePublication', {
        reportId
      });

      if (response?.ok) {
        setPublication(response.publication || null);
      } else {
        setPublication(null);
        setActionError(
          response?.error || 'Unable to check publication status.'
        );
      }
    } catch (error) {
      setPublication(null);
      setActionError(
        error?.message || 'Unable to check publication status.'
      );
    } finally {
      setIsLoadingPublication(false);
    }
  };

  useEffect(() => {
    loadSpaces();
  }, []);

  useEffect(() => {
    setPublication(null);
    setActionError(null);
    loadPublication(selectedReportId);
  }, [selectedReportId]);

  const handlePublish = async () => {
    if (
      !selectedReportId ||
      !selectedSpaceId ||
      isPublishing ||
      publication
    ) {
      return;
    }

    setIsPublishing(true);
    setActionError(null);

    try {
      const response = await invoke('publishConfluenceReport', {
        reportId: selectedReportId,
        spaceId: selectedSpaceId
      });

      if (response?.ok && response.publication) {
        setPublication(response.publication);
      } else {
        if (response?.duplicate && response.publication) {
          setPublication(response.publication);
        }

        setActionError(
          response?.error || 'Unable to publish the research report.'
        );
      }
    } catch (error) {
      setActionError(
        error?.message || 'Unexpected error publishing the report.'
      );
    } finally {
      setIsPublishing(false);
    }
  };

  if (safeHistory.length === 0) {
    return (
      <Box xcss={cardStyle}>
        <EmptyState
          header="No research reports available"
          description="Run a Gemini financial risk analysis first. You can then publish the saved report to Confluence."
        />
      </Box>
    );
  }

  const selectedReport =
    safeHistory.find((item) => item.id === selectedReportId) ||
    safeHistory[0];

  const reportOptions = safeHistory.map((item) => ({
    label: `${item.companyName} (${item.overallRiskLevel} Risk - ${formatTimestamp(item.createdAt)})`,
    value: item.id
  }));

  const selectedReportOption =
    reportOptions.find((option) => option.value === selectedReportId) ||
    null;

  const spaceOptions = spaces.map((space) => ({
    label: `${space.name} (${space.key})`,
    value: space.id
  }));

  const selectedSpaceOption =
    spaceOptions.find((option) => option.value === selectedSpaceId) ||
    null;

  return (
    <Stack space="space.300">
      <SectionMessage appearance="info" title="Confluence Publishing">
        <Text>
          Publish a structured financial research report containing the
          executive summary, explained financial metrics, identified risks,
          supporting evidence, and research limitations.
        </Text>
      </SectionMessage>

      <Box xcss={cardStyle}>
        <Stack space="space.200">
          <Inline spread="space-between" alignBlock="center" shouldWrap>
            <Heading size="medium">
              Publish Financial Research Report
            </Heading>

            <Button
              appearance="subtle"
              onClick={() => {
                loadSpaces();
                loadPublication(selectedReportId);
              }}
              isDisabled={isLoadingSpaces || isLoadingPublication || isPublishing}
            >
              Refresh
            </Button>
          </Inline>

          <Box>
            <Label labelFor="confluence-report-select">
              Saved Research Report
            </Label>
            <Select
              inputId="confluence-report-select"
              options={reportOptions}
              value={selectedReportOption}
              onChange={(option) => {
                setSelectedReportId(option?.value || '');
              }}
              isDisabled={isPublishing}
            />
          </Box>

          <Box>
            <Label labelFor="confluence-space-select">
              Target Confluence Space
            </Label>
            <Select
              inputId="confluence-space-select"
              options={spaceOptions}
              value={selectedSpaceOption}
              placeholder={
                isLoadingSpaces
                  ? 'Loading Confluence spaces...'
                  : 'Select a Confluence space'
              }
              isLoading={isLoadingSpaces}
              isDisabled={
                isLoadingSpaces ||
                isPublishing ||
                spaceOptions.length === 0
              }
              onChange={(option) => {
                setSelectedSpaceId(option?.value || '');
              }}
            />
          </Box>

          {spacesError && (
            <SectionMessage
              appearance="error"
              title="Could Not Load Confluence Spaces"
            >
              <Text>{spacesError}</Text>
            </SectionMessage>
          )}

          {actionError && (
            <SectionMessage
              appearance="error"
              title="Confluence Publishing Error"
            >
              <Text>{actionError}</Text>
            </SectionMessage>
          )}

          {isLoadingPublication && (
            <Inline alignBlock="center" space="space.100">
              <Spinner size="small" />
              <Text>Checking publication status...</Text>
            </Inline>
          )}

          {publication && (
            <SectionMessage
              appearance="success"
              title="Report Already Published"
            >
              <Stack space="space.100">
                <Lozenge appearance="success">Published</Lozenge>
                <Text>
                  <Strong>{publication.title}</Strong>
                </Text>
                <Text>Confluence Page ID: {publication.pageId}</Text>
                <Text>Space ID: {publication.spaceId}</Text>
                <Text>
                  Published: {formatTimestamp(publication.publishedAt)}
                </Text>
                <Text>
                  Open Confluence and search for the report title to view
                  the published page.
                </Text>
              </Stack>
            </SectionMessage>
          )}

          <LoadingButton
            appearance="primary"
            isLoading={isPublishing}
            isDisabled={
              !selectedReportId ||
              !selectedSpaceId ||
              isLoadingSpaces ||
              isLoadingPublication ||
              !!publication
            }
            onClick={handlePublish}
          >
            Publish to Confluence
          </LoadingButton>
        </Stack>
      </Box>

      <Box xcss={cardStyle}>
        <Stack space="space.100">
          <Heading size="small">Selected Research Report</Heading>
          <Text>
            <Strong>Company:</Strong> {selectedReport?.companyName}
          </Text>
          <Text>
            <Strong>Overall Risk:</Strong>{' '}
            {selectedReport?.overallRiskLevel}
          </Text>
          <Text>
            <Strong>Report ID:</Strong> {selectedReport?.id}
          </Text>
          <Text>
            <Strong>Analysis Date:</Strong>{' '}
            {formatTimestamp(selectedReport?.createdAt)}
          </Text>
        </Stack>
      </Box>
    </Stack>
  );
};
