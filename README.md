# 🛡️ StockShield Team Intelligence

### AI-Powered Financial Research & Risk Intelligence Platform

StockShield Team Intelligence is an AI-powered financial research and risk intelligence platform built using **Atlassian Forge and Google Gemini**.

It helps teams analyze company financial information, identify potential financial risks, understand important financial metrics, and collaborate on risk investigations through Jira and Confluence.

---

## 🚀 Problem Statement

Financial analysis often involves reviewing large amounts of financial information, identifying potential risks, preparing research reports, and coordinating follow-up actions across teams.

These processes can be time-consuming and difficult to manage.

StockShield addresses this challenge by combining AI-powered financial analysis with Atlassian's collaboration ecosystem.

## 💡 Our Solution

StockShield uses Google Gemini to analyze user-provided financial information and generate structured research reports.

The platform identifies potential financial risks, assigns severity levels, explains financial metrics, and provides supporting evidence.

It also connects the analysis workflow with Jira for risk-review task management and Confluence for publishing financial research reports.

## ✨ Key Features

### 1. AI-Powered Financial Analysis
- Analyze company financial information using Google Gemini.
- Generate structured financial research reports.
- Identify potential financial risks.
- Provide explanations of important financial metrics.
- Generate an overall risk classification.

### 2. Financial Risk Identification
- Categorize risks into Low, Medium, and High severity.
- Explain the reasoning behind identified risks.
- Provide supporting financial evidence.
- Highlight missing information and research limitations.

### 3. Research History
- Save completed financial research reports.
- View previously analyzed companies.
- Retrieve saved reports for further review.

### 4. Jira Integration
- Create financial risk investigation tasks in Jira.
- Assign risk severity to review tasks.
- Include research details and supporting evidence.
- Track risk investigations through Jira.

### 5. Confluence Integration
- Retrieve available Confluence spaces.
- Publish financial research reports.
- Include executive summaries, financial metrics, identified risks, supporting evidence, and research limitations.
- Track previously published reports.

### 6. Dashboard
- View financial research information.
- Access saved analyses.
- Navigate between AI reports, Jira reviews, and Confluence reports.

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| Atlassian Forge | Application platform |
| Forge UI Kit | User interface |
| React | Component-based UI |
| JavaScript | Application logic |
| Node.js 26 | Runtime |
| Google Gemini API | AI financial analysis |
| Forge KVS | Persistent research storage |
| Jira REST API | Risk-review management |
| Confluence REST API | Research report publishing |

## 🏗️ System Architecture

```text
             User
               |
               v
     StockShield Dashboard
               |
               v
       Atlassian Forge
               |
       +-------+-------+
       |       |       |
       v       v       v
    Gemini   Forge    Jira
      AI     Storage   API
       |       |       |
       v       v       v
    Financial Research History Risk
     Analysis   Reports  Reviews
               |
               v
           Confluence
               |
               v
       Published Research
            Reports
```

## ⚙️ Getting Started

### Prerequisites

Before running the application, make sure you have:

- Node.js 26
- npm
- Atlassian account with Jira and Confluence access
- Atlassian Forge CLI
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
```

Navigate into the project:

```bash
cd stockshield-team-intelligence
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Install and Authenticate Forge CLI

```bash
npm install -g @forge/cli
```

```bash
forge login
```

### 4. Configure Gemini API Credentials

Set the Gemini API key as an encrypted Forge environment variable:

```bash
forge variables set --encrypt --environment development GEMINI_API_KEY
```

Set the Gemini model:

```bash
forge variables set --encrypt --environment development GEMINI_MODEL
```

Enter your configured model name when prompted.

**Security:** Never commit API keys or other credentials to GitHub.

### 5. Deploy to Development

```bash
forge deploy -e development --approve MAJOR_VERSION_RULE
```

### 6. Install the Application

Install the app in Jira:

```bash
forge install --upgrade -e development
```

Install the app in Confluence:

```bash
forge install -p Confluence -s YOUR_ATLASSIAN_SITE -e development
```

### 7. Start the Development Tunnel

```bash
forge tunnel -e development
```

---

## 📊 Example Use Case

**Company:** Example Technologies Ltd.

StockShield analyzes the company's financial information and identifies potential risks.

Example analysis includes:

| Financial Indicator | Example Value |
|---|---:|
| Revenue | ₹500 crore |
| Operating Margin | 6% |
| Debt | ₹300 crore |
| Cash Reserves | ₹40 crore |
| Operating Cash Flow | -₹25 crore |

**Identified risks:**

1. Severe Cash Burn and Negative Operating Cash Flow — High Risk.
2. High Leverage and Low Liquidity Buffer — High Risk.
3. Deteriorating Profitability and Contracting Top-Line — Medium Risk.

The generated research can then be saved, converted into Jira risk-review tasks, and published to Confluence.

*These figures are illustrative project demonstration data, not verified financial statements.*

---

## 🔐 Security and Data Handling

- Gemini API credentials are stored using encrypted Forge environment variables.
- AI analysis is performed through the backend.
- Raw financial input is not stored in the research history.
- Saved reports are maintained using Forge storage.
- Submitted financial information is sent to Google's Gemini API for analysis.
- Report content is escaped before being published as Confluence storage-format HTML.

Users should avoid submitting confidential financial information unless authorized to do so.

## ⚠️ Limitations

- Analysis depends on the accuracy and completeness of user-provided financial information.
- The platform does not independently verify submitted financial statements.
- AI-generated risk assessments may contain inaccuracies.
- Missing financial information can affect the quality of analysis.
- Reports should be reviewed by qualified professionals before business decisions are made.

**Disclaimer:** StockShield is a financial research assistance tool. It does not provide investment advice or guarantee financial outcomes.

---

## 🔮 Future Scope

Potential future improvements include:

- Integration with verified financial data providers.
- Historical financial trend analysis.
- Advanced financial risk visualization.
- Automated risk monitoring.
- Additional financial intelligence capabilities.

---

## 🎯 Project Objective

Our objective is to simplify financial research, improve risk visibility, and make collaboration between financial research and project management teams more efficient.

**StockShield Team Intelligence — Turning Financial Data into Actionable Risk Insights.**

---

## 👩‍💻 Developed With

Built as an AI-powered financial research and risk intelligence project using Atlassian Forge, Google Gemini, Jira, and Confluence.

