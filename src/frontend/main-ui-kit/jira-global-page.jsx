/**
 * StockShield Team Intelligence — Stage B Global Page App Shell (Atlassian UI Kit).
 *
 * Preserves all Stage 1 backend resolvers (`analyzeCompany`, `getResearchHistory`, `getResearchById`)
 * and builds a 7-section navigation shell using strictly verified @forge/react (v12.6.2) components.
 */

import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  DynamicTable,
  EmptyState,
  ErrorMessage,
  Form,
  FormFooter,
  FormHeader,
  FormSection,
  Heading,
  HelperMessage,
  Inline,
  Label,
  List,
  ListItem,
  LoadingButton,
  Lozenge,
  RequiredAsterisk,
  SectionMessage,
  Spinner,
  Stack,
  Strong,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  TextArea,
  Textfield,
  useForm,
  useTheme
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { AnalysisResultView } from './components/AnalysisResultView';
import { DashboardView } from './components/DashboardView';
import { JiraReviewsView } from './components/JiraReviewsView';
import { ConfluenceReportsView } from './components/ConfluenceReportsView';
import { cardStyle, formatTimestamp, getRiskAppearance } from './components/uiUtils';

const TAB_INDEX = {
  DASHBOARD: 0,
  NEW_ANALYSIS: 1,
  AI_REPORTS: 2,
  HISTORY: 3,
  JIRA_REVIEWS: 4,
  CONFLUENCE_REPORTS: 5,
  SETTINGS: 6
};

/**
 * Placeholder view for upcoming Jira & Confluence stages (Stages 2 & 3).
 */
const UpcomingStagePlaceholder = ({ title, stageLabel, description, plannedCapabilities }) => (
  <Box xcss={cardStyle}>
    <Stack space="space.200">
      <Inline spread="space-between" alignBlock="center" shouldWrap>
        <Heading size="medium">{title}</Heading>
        <Lozenge appearance="inprogress">{stageLabel}</Lozenge>
      </Inline>
      <SectionMessage appearance="information" title="Upcoming Integration">
        <Text>{description}</Text>
      </SectionMessage>
      <Stack space="space.075">
        <Heading size="small">Planned Capabilities</Heading>
        <List type="unordered">
          {plannedCapabilities.map((item, idx) => (
            <ListItem key={`cap-${idx}`}>{item}</ListItem>
          ))}
        </List>
      </Stack>
    </Stack>
  </Box>
);

const App = () => {
  const { handleSubmit, register, getFieldId, formState } = useForm();
  const theme = useTheme();

  const [selectedTab, setSelectedTab] = useState(TAB_INDEX.DASHBOARD);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState(null);
  const [activeRecord, setActiveRecord] = useState(null);

  const [historyItems, setHistoryItems] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState(null);

  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [reportError, setReportError] = useState(null);

  const loadHistory = async () => {
    setIsLoadingHistory(true);
    setHistoryError(null);
    try {
      const response = await invoke('getResearchHistory', { limit: 100 });
      if (response?.ok) {
        setHistoryItems(Array.isArray(response.items) ? response.items : []);
      } else {
        setHistoryError(response?.error || 'Failed to load research history.');
      }
    } catch (err) {
      setHistoryError(err?.message || 'Failed to load research history.');
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const onAnalyzeSubmit = async (formData) => {
    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const response = await invoke('analyzeCompany', {
        companyName: formData.companyName,
        financialInfo: formData.financialInfo
      });

      if (response?.ok && response.record) {
        setActiveRecord(response.record);
        await loadHistory();
      } else {
        setAnalysisError(response?.error || 'Analysis failed.');
      }
    } catch (err) {
      setAnalysisError(err?.message || 'Unexpected error during analysis.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSelectRecord = async (record) => {
    if (isLoadingReport || !record?.id) {
      return;
    }

    setIsLoadingReport(true);
    setReportError(null);

    try {
      const response = await invoke('getResearchById', { id: record.id });
      if (response?.ok && response.record) {
        setActiveRecord(response.record);
        setSelectedTab(TAB_INDEX.AI_REPORTS);
      } else {
        setReportError(response?.error || 'Unable to load the selected research report.');
      }
    } catch (err) {
      setReportError(err?.message || 'Unable to load the selected research report.');
    } finally {
      setIsLoadingReport(false);
    }
  };

  const historyHead = {
    cells: [
      { key: 'company', content: 'Company', isSortable: true },
      { key: 'risk', content: 'Overall Risk', isSortable: true },
      { key: 'count', content: 'Risks Identified', isSortable: true },
      { key: 'date', content: 'Analyzed At', isSortable: true },
      { key: 'action', content: 'Action' }
    ]
  };

  const historyRows = historyItems.map((item) => ({
    key: item.id,
    cells: [
      { key: `company-${item.id}`, content: <Strong>{item.companyName}</Strong> },
      {
        key: `risk-${item.id}`,
        content: (
          <Lozenge appearance={getRiskAppearance(item.overallRiskLevel)}>
            {item.overallRiskLevel}
          </Lozenge>
        )
      },
      {
        key: `count-${item.id}`,
        content: String(Array.isArray(item.analysis?.risks) ? item.analysis.risks.length : 0)
      },
      { key: `date-${item.id}`, content: formatTimestamp(item.createdAt) },
      {
        key: `action-${item.id}`,
        content: (
          <Button
            appearance="subtle"
            onClick={() => handleSelectRecord(item)}
            isDisabled={isLoadingReport}
          >
            View Report
          </Button>
        )
      }
    ]
  }));

  const activeThemeMode = theme?.colorMode === 'dark' ? 'Dark' : 'Light';

  return (
    <Box padding="space.300">
      <Stack space="space.300">
        <Inline spread="space-between" alignBlock="center" shouldWrap>
          <Stack space="space.050">
            <Heading size="large">StockShield Team Intelligence</Heading>
            <Text>
              AI-powered financial research and risk intelligence platform.
            </Text>
          </Stack>
          <Inline space="space.100" alignBlock="center">
            <Lozenge appearance="default">Theme: {activeThemeMode}</Lozenge>
            <Lozenge appearance="inprogress">Analyzed: {historyItems.length}</Lozenge>
          </Inline>
        </Inline>

        {isLoadingReport && (
          <Inline alignBlock="center" space="space.100">
            <Spinner size="small" />
            <Text>Loading research report...</Text>
          </Inline>
        )}

        {reportError && (
          <SectionMessage appearance="error" title="Could Not Open Report">
            <Text>{reportError}</Text>
          </SectionMessage>
        )}

        <Tabs id="stockshield-tabs" selected={selectedTab} onChange={setSelectedTab}>
          <TabList>
            <Tab>Dashboard</Tab>
            <Tab>New Analysis</Tab>
            <Tab>AI Risk Reports</Tab>
            <Tab>Research History ({historyItems.length})</Tab>
            <Tab>Jira Reviews</Tab>
            <Tab>Confluence Reports</Tab>
            <Tab>Settings</Tab>
          </TabList>

          {/* 1. Dashboard */}
          <TabPanel>
            <Box paddingBlockStart="space.250">
              <DashboardView
                historyItems={historyItems}
                isLoading={isLoadingHistory}
                error={historyError}
                onRefresh={loadHistory}
                onStartNewAnalysis={() => setSelectedTab(TAB_INDEX.NEW_ANALYSIS)}
                onSelectRecord={handleSelectRecord}
              />
            </Box>
          </TabPanel>

          {/* 2. New Analysis */}
          <TabPanel>
            <Box paddingBlockStart="space.250">
              <Stack space="space.300">
                <SectionMessage appearance="information" title="Data Handling Notice">
                  <Text>
                    Submitted financial information is sent securely via the Forge backend to
                    Google&apos;s Gemini API for analysis. To protect sensitive inputs, raw
                    financial text is not persisted in Forge storage—only the structured AI
                    analysis, risk levels, company name, and timestamp are saved.
                  </Text>
                </SectionMessage>

                <Box xcss={cardStyle}>
                  <Form onSubmit={handleSubmit(onAnalyzeSubmit)}>
                    <FormHeader title="Analyze Company Financials">
                      <Text>
                        Required fields are marked with an asterisk <RequiredAsterisk />
                      </Text>
                    </FormHeader>

                    <FormSection>
                      <Stack space="space.200">
                        <Box>
                          <Label labelFor={getFieldId('companyName')}>
                            Company Name <RequiredAsterisk />
                          </Label>
                          <Textfield
                            {...register('companyName', {
                              required: 'Company name is required.'
                            })}
                            placeholder="e.g., Acme Corp"
                          />
                          {formState.errors?.companyName && (
                            <ErrorMessage>{formState.errors.companyName.message}</ErrorMessage>
                          )}
                        </Box>

                        <Box>
                          <Label labelFor={getFieldId('financialInfo')}>
                            Financial Information <RequiredAsterisk />
                          </Label>
                          <TextArea
                            {...register('financialInfo', {
                              required: 'Financial information is required.',
                              minLength: {
                                value: 10,
                                message: 'Please enter at least 10 characters.'
                              }
                            })}
                            placeholder="Paste revenue, EBITDA, debt/cash figures, cash flow notes, or filing excerpts..."
                            minimumRows={5}
                          />
                          <HelperMessage>
                            Include key metrics, balance sheet highlights, or risk notes for evidence-based analysis.
                          </HelperMessage>
                          {formState.errors?.financialInfo && (
                            <ErrorMessage>{formState.errors.financialInfo.message}</ErrorMessage>
                          )}
                        </Box>
                      </Stack>
                    </FormSection>

                    <FormFooter>
                      <LoadingButton
                        appearance="primary"
                        type="submit"
                        isLoading={isAnalyzing}
                      >
                        Run Gemini Risk Analysis
                      </LoadingButton>
                    </FormFooter>
                  </Form>
                </Box>

                {analysisError && (
                  <SectionMessage appearance="error" title="Analysis Failed">
                    <Text>{analysisError}</Text>
                  </SectionMessage>
                )}

                {activeRecord && <AnalysisResultView record={activeRecord} />}
              </Stack>
            </Box>
          </TabPanel>

          {/* 3. AI Risk Reports */}
          <TabPanel>
            <Box paddingBlockStart="space.250">
              {activeRecord ? (
                <Stack space="space.200">
                  <Inline spread="space-between" alignBlock="center">
                    <Heading size="medium">Selected AI Risk Report</Heading>
                    <Button
                      appearance="subtle"
                      onClick={() => setSelectedTab(TAB_INDEX.HISTORY)}
                    >
                      Browse All Reports
                    </Button>
                  </Inline>
                  <AnalysisResultView record={activeRecord} />
                </Stack>
              ) : (
                <Box xcss={cardStyle}>
                  <EmptyState
                    header="No report selected"
                    description="Select a saved analysis from Research History or run a new financial analysis to inspect the full AI Risk Report."
                    primaryAction={
                      <Button
                        appearance="primary"
                        onClick={() => setSelectedTab(TAB_INDEX.NEW_ANALYSIS)}
                      >
                        Run New Analysis
                      </Button>
                    }
                    secondaryAction={
                      <Button
                        appearance="subtle"
                        onClick={() => setSelectedTab(TAB_INDEX.HISTORY)}
                      >
                        Open Research History
                      </Button>
                    }
                  />
                </Box>
              )}
            </Box>
          </TabPanel>

          {/* 4. Research History */}
          <TabPanel>
            <Box paddingBlockStart="space.250">
              <Box xcss={cardStyle}>
                <Stack space="space.200">
                  <Inline spread="space-between" alignBlock="center">
                    <Heading size="medium">Saved Research History</Heading>
                    <Button appearance="subtle" onClick={loadHistory} isDisabled={isLoadingHistory}>
                      Refresh
                    </Button>
                  </Inline>

                  {historyError && (
                    <SectionMessage appearance="error" title="Could Not Load History">
                      <Text>{historyError}</Text>
                    </SectionMessage>
                  )}

                  {isLoadingHistory ? (
                    <Inline alignBlock="center" space="space.100">
                      <Spinner size="medium" />
                      <Text>Loading research history...</Text>
                    </Inline>
                  ) : historyItems.length === 0 ? (
                    <EmptyState
                      header="No research analyses yet"
                      description="Run a financial analysis in New Analysis to save structured risk intelligence here."
                      primaryAction={
                        <Button
                          appearance="primary"
                          onClick={() => setSelectedTab(TAB_INDEX.NEW_ANALYSIS)}
                        >
                          Start New Analysis
                        </Button>
                      }
                    />
                  ) : (
                    <DynamicTable
                      head={historyHead}
                      rows={historyRows}
                      rowsPerPage={10}
                      isFixedSize
                    />
                  )}
                </Stack>
              </Box>
            </Box>
          </TabPanel>

          {/* 5. Jira Reviews (Stage 2) */}
          <TabPanel>
            <Box paddingBlockStart="space.250">
              <JiraReviewsView
                historyItems={historyItems}
                activeRecord={activeRecord}
                onStartNewAnalysis={() => setSelectedTab(TAB_INDEX.NEW_ANALYSIS)}
              />
            </Box>
          </TabPanel>

{/* 6. Confluence Reports (Stage 3) */}
<TabPanel>
  <Box paddingBlockStart="space.250">
    <ConfluenceReportsView
      historyItems={historyItems}
      activeRecord={activeRecord}
    />
  </Box>
</TabPanel>

          {/* 7. Settings */}
          <TabPanel>
            <Box paddingBlockStart="space.250">
              <Box xcss={cardStyle}>
                <Stack space="space.200">
                  <Heading size="medium">Platform Configuration & Privacy</Heading>
                  <SectionMessage appearance="information" title="Server-Side AI Configuration">
                    <Text>
                      For security, GEMINI_API_KEY (encrypted) and GEMINI_MODEL are managed
                      exclusively via Forge environment variables on the server and are never
                      exposed to the frontend.
                    </Text>
                  </SectionMessage>
                  <List type="unordered">
                    <ListItem>
                      <Strong>Active Jira Theme Mode:</Strong> {activeThemeMode} (automatically
                      synced with your Atlassian display preference)
                    </ListItem>
                    <ListItem>
                      <Strong>Storage Policy:</Strong> Forge KVS stores only company name,
                      structured AI analysis, risk levels, model ID, and timestamp—never raw
                      user-submitted financial text.
                    </ListItem>
                    <ListItem>
                      <Strong>UI Architecture:</Strong> Atlassian Forge Native UI Kit
                      (@forge/react)
                    </ListItem>
                  </List>
                </Stack>
              </Box>
            </Box>
          </TabPanel>
        </Tabs>
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
