# Analytics Dashboard Module Developer Guide: Architecture & Where to Edit

**Last Updated:** 2026-11-30

This document serves as the guide for developers maintaining, modifying, or extending the Analytics Dashboard module in `app/dashboard/pages/analytics/`.

It details the module architecture, separation-of-concerns principles, authentication flow, and provides an exhaustive lookup table showing where to make edits for any visual, textual, layout, or logic changes.

---

## 1. Architectural Principles

The Analytics module adheres strictly to the repository separation-of-concerns rules:

1. **Presentation Components (`components/`):**
   - Pure UI rendering and structure.
   - Zero hardcoded text copy, titles, or messages.
   - Zero raw styling objects or hardcoded ad-hoc styles.
   - Consume text copy from dedicated [analyticsTexts.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/constants/analyticsTexts.ts).
   - Consume styling objects and tokens from [analytics.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/constants/analytics.ts).

2. **Text Dictionaries (`constants/analyticsTexts.ts`):**
   - Centralize all titles, subtitles, card headers, table headers, empty states, and explainer copy as typed constants.
   - Plain-text formatting without emojis.

3. **Style & Token Dictionaries (`constants/analytics.ts`):**
   - Centralize all layout style maps (`ANALYTICS_STYLES`), semantic level colors, chart color palettes (`STAGE_LINES`, `HOURLY_STAGE_COLORS`), polling intervals (`POLL_INTERVAL_MS`), and cache staleness windows (`CACHE_STALE_MS`).

4. **Interactive Hooks & Authenticated Data Fetching (`hooks/`):**
   - `useAnalyticsData.ts`: Manages `/api/dashboard-data` queries, polling intervals, cache staleness thresholds, and date range switches. Retrieves the active Supabase session access token via `supabase.auth.getSession()`, sends `Authorization: Bearer <access_token>` on requests, and surfaces HTTP `401`/`403` and server error responses to the UI state.
   - `useDailyDrilldown.ts`: Manages single-day `/api/daily-drilldown` queries, 10-second `AbortController` timeout handling, local caching, and date selection state. Validates that a Supabase session access token exists before dispatching `Authorization: Bearer <access_token>` and explicitly handles `401` (expired/missing session) and `403` (insufficient role permissions) responses with clear user-facing error states.

5. **Workbook Export & Dedicated Export Workstation:**
   - Primary workbook export operations (single day, calendar month, rolling range, and CSV/XLSX downloads) live in the dedicated workstation route [`/dashboard/pages/export`](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/export/README.md).
   - Legacy modal subcomponents ([ExportExcelButton.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/ExportExcelButton.tsx) and [ExportExcelModal.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/ExportExcelModal.tsx)) remain in `components/` for reference/compatibility, backed by `/api/export-excel` and `/api/available-export-dates` in `python_backend/main.py` and `python_backend/analytics/export.py`.

6. **Interactive Chart Orchestration & Drill-Down:**
   - [VolumeAndWaitCharts.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/VolumeAndWaitCharts.tsx) orchestrates three modular chart cards:
     - [DailyVolumeChartCard.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/DailyVolumeChartCard.tsx)
     - [HourlyPatternChartCard.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/HourlyPatternChartCard.tsx)
     - [StageWaitTrendsChartCard.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/StageWaitTrendsChartCard.tsx)
   - Clicking any date or bar triggers single-day inspection rendered by [DailyDrillDownDetail.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/DailyDrillDownDetail.tsx) via `/api/daily-drilldown` in `python_backend/main.py`.

---

## 2. "Where to Edit" Quick Reference Matrix

| Goal / Intended Change | Where to Edit |
| :--- | :--- |
| **Change page titles, table headers, card subtitles, or empty messages** | [analyticsTexts.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/constants/analyticsTexts.ts) |
| **Change daily drill-down labels, badge texts, reset buttons, or KPI titles** | [analyticsTexts.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/constants/analyticsTexts.ts) |
| **Change visual styling, card layouts, table classes, or badge tokens** | [analytics.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/constants/analytics.ts) |
| **Change daily drill-down card styles, KPI cards, hint banners, or active bar colors** | [analytics.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/constants/analytics.ts) |
| **Change date range preset durations, polling intervals, or cache timeouts** | [analytics.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/constants/analytics.ts) |
| **Change date range filter pills, dynamic historical years rendering, or year fetch** | [DateRangeSelector.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/DateRangeSelector.tsx) |
| **Change contextual chart/metric plain-language explainer boxes** | [AnalyticsExplainer.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/AnalyticsExplainer.tsx) |
| **Change header banner layout, title presentation, or action alignment** | [AnalyticsHeader.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/AnalyticsHeader.tsx) |
| **Change analytics data fetching, Bearer JWT auth, polling, or range state management** | [useAnalyticsData.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/hooks/useAnalyticsData.ts) |
| **Change daily drill-down state, Bearer JWT auth (`401`/`403`), caching, or timeout** | [useDailyDrilldown.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/hooks/useDailyDrilldown.ts) |
| **Change bottleneck stage analysis table presentation or severity mapping** | [BottleneckStageTable.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/BottleneckStageTable.tsx) |
| **Change chart orchestration, state wiring, or drill-down trigger coordination** | [VolumeAndWaitCharts.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/VolumeAndWaitCharts.tsx) |
| **Change daily volume bar chart and 7-day moving average card** | [DailyVolumeChartCard.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/DailyVolumeChartCard.tsx) |
| **Change hourly arrival & multi-stage pattern chart card** | [HourlyPatternChartCard.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/HourlyPatternChartCard.tsx) |
| **Change stage-by-stage wait time trends line chart card** | [StageWaitTrendsChartCard.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/StageWaitTrendsChartCard.tsx) |
| **Change hourly stage view mode labels (volume, wait times, intake) or stage names** | [analyticsTexts.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/constants/analyticsTexts.ts) |
| **Change hourly stage line colors (`HOURLY_STAGE_COLORS`) or timeline lines (`STAGE_LINES`)** | [analytics.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/constants/analytics.ts) |
| **Change daily drill-down detail panel layout, KPI cards, or single-day stage table** | [DailyDrillDownDetail.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/DailyDrillDownDetail.tsx) |
| **Change PHC compliance summary cards or threshold breakdown** | [PHCComplianceSummary.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/PHCComplianceSummary.tsx) |
| **Change linear regression (LR), algorithm evaluation comparison table, or ARIMA forecasts** | [LRForecast.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/LRForecast.tsx) / [AlgorithmComparisonTable.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/AlgorithmComparisonTable.tsx) / [ArimaForecast.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/ArimaForecast.tsx) |
| **Change primary Excel/CSV export workstation UI** | [app/dashboard/pages/export/README.md](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/export/README.md) |
| **Change legacy export modal button or dialog** | [ExportExcelButton.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/ExportExcelButton.tsx) / [ExportExcelModal.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/ExportExcelModal.tsx) |
| **Change Python backend single-day drill-down calculation or caching** | `python_backend/main.py` (`/api/daily-drilldown`) |
| **Change Python backend hourly pattern stage aggregation or kiosk isolation** | `python_backend/analytics/descriptive.py` / `python_backend/analytics/preprocessing.py` |
| **Change Python backend export filtering, date bounds, or sheets structure** | `python_backend/main.py` / `python_backend/analytics/export.py` |
| **Change available export dates caching or discovery query** | `python_backend/main.py` (`/api/available-export-dates`) |

---

## 3. Component Breakdown

### Header Banner & Date Range Controls
- **Components:** [AnalyticsHeader.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/AnalyticsHeader.tsx), [DateRangeSelector.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/DateRangeSelector.tsx)
- **Role:** `AnalyticsHeader` displays the page title, subtitle, live refreshing indicator, and mounts `DateRangeSelector` for switching between rolling windows (`90d`, `180d`, `365d`, `all`) and dynamically discovered historical calendar years. (Dedicated export and import operations reside in `/dashboard/pages/export` and `/dashboard/pages/import`).

### Metric Cards Grid & Inline Explainers
- **Components:** [AnalyticsMetricCards.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/AnalyticsMetricCards.tsx), [AnalyticsExplainer.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/AnalyticsExplainer.tsx)
- **Role:** `AnalyticsMetricCards` displays system bottleneck status, average patient journey time, next-day volume predictions, and target clinical staffing. `AnalyticsExplainer` provides reusable plain-language explanatory callouts across analytical cards and forecast panels so non-technical supervisors can interpret statistical indicators.

### Bottleneck Analysis Table
- **Component:** [BottleneckStageTable.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/BottleneckStageTable.tsx)
- **Role:** Tabulates average elapsed times, total patient volume, bottleneck severity rating, and system recommendations per operational queue step across the selected range.

### Volume and Wait Time Charts with Interactive Drill-Down
- **Orchestrator:** [VolumeAndWaitCharts.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/VolumeAndWaitCharts.tsx)
- **Chart Cards:** [DailyVolumeChartCard.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/DailyVolumeChartCard.tsx), [HourlyPatternChartCard.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/HourlyPatternChartCard.tsx), [StageWaitTrendsChartCard.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/StageWaitTrendsChartCard.tsx)
- **Drill-Down Component:** [DailyDrillDownDetail.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/DailyDrillDownDetail.tsx)
- **Hook:** [useDailyDrilldown.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/hooks/useDailyDrilldown.ts)
- **Role:**
  - `VolumeAndWaitCharts.tsx` normalizes daily/hourly datasets, manages single-day selection state, and orchestrates the three dedicated chart cards:
    - `DailyVolumeChartCard.tsx`: Daily volume bars with 7-day trailing moving average and clickable date bars.
    - `HourlyPatternChartCard.tsx`: Hourly process progression curves supporting three view modes (Patients by Stage volume, Wait Times by Stage, and Overall Intake) and gracefully accommodating historical datasets without physical kiosks.
    - `StageWaitTrendsChartCard.tsx`: Stage-by-stage wait time trend lines with clickable timeline drill-down.
  - Clicking any date in `DailyVolumeChartCard` or `StageWaitTrendsChartCard` queries `/api/daily-drilldown` (authenticated with Supabase Bearer JWT) and renders `DailyDrillDownDetail` with total patients, average journey time, peak arrival hour, primary bottleneck step, the 5-stage severity table, and a single-click "Reset to Overall Range" control.

### PHC Compliance Summary
- **Component:** [PHCComplianceSummary.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/PHCComplianceSummary.tsx)
- **Role:** Evaluates institutional compliance against Philippine Heart Center outpatient time-and-motion targets (overall waiting time `<= 2.5 hrs`, triage evaluation `<= 30 mins`, consultation `<= 1.45 hrs`, carryout `<= 15 mins`) with pass/exceed breakdowns.

### Linear Regression & Algorithm Comparison
- **Components:** [LRForecast.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/LRForecast.tsx), [AlgorithmComparisonTable.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/AlgorithmComparisonTable.tsx)
- **Role:** `LRForecast` plots historical patient volume against the fitted linear regression trend line, next-day point forecast, slope, and R-squared explanation (via `AnalyticsExplainer`), and embeds `AlgorithmComparisonTable` to compare forecasting model evaluation metrics (MAE, RMSE, MAPE) and highlight the top-performing algorithm.

### ARIMA Predictive Forecast
- **Component:** [ArimaForecast.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/analytics/components/ArimaForecast.tsx)
- **Role:** Visualizes multi-day ARIMA time-series volume predictions, confidence bounds, and model diagnostics alongside plain-language guidance via `AnalyticsExplainer`.


