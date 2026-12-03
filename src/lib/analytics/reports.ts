import {
  ga4PropertyPath,
  getGa4Client,
  Ga4ConfigError,
} from "@/lib/analytics/ga4-client";
import { getCached, setCached } from "@/lib/analytics/cache";
import {
  percentChange,
  previousPeriod,
  resolveDateRange,
} from "@/lib/analytics/dates";
import type {
  AnalyticsDashboard,
  MetricCard,
  NamedMetricRow,
} from "@/lib/analytics/types";

export type {
  AnalyticsDashboard,
  MetricCard,
  NamedMetricRow,
  TimePoint,
} from "@/lib/analytics/types";

function num(value: string | null | undefined) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function metricMap(
  rows: Array<{ metricValues?: Array<{ value?: string | null }> | null }> | null | undefined,
  keys: string[],
) {
  const out: Record<string, number> = {};
  for (const key of keys) out[key] = 0;
  const row = rows?.[0];
  keys.forEach((key, index) => {
    out[key] = num(row?.metricValues?.[index]?.value);
  });
  return out;
}

async function runReport(input: {
  dateRanges: Array<{ startDate: string; endDate: string }>;
  dimensions?: Array<{ name: string }>;
  metrics: Array<{ name: string }>;
  dimensionFilter?: object;
  orderBys?: object[];
  limit?: number;
}) {
  const client = getGa4Client();
  const [response] = await client.runReport({
    property: ga4PropertyPath(),
    dateRanges: input.dateRanges,
    dimensions: input.dimensions,
    metrics: input.metrics,
    dimensionFilter: input.dimensionFilter,
    orderBys: input.orderBys,
    limit: input.limit,
  });
  return response;
}

function overviewCards(
  current: Record<string, number>,
  previous: Record<string, number>,
): MetricCard[] {
  const returningUsers = Math.max(0, current.totalUsers - current.newUsers);
  const prevReturning = Math.max(0, previous.totalUsers - previous.newUsers);
  const sessionsPerUser =
    current.totalUsers > 0 ? current.sessions / current.totalUsers : 0;
  const prevSessionsPerUser =
    previous.totalUsers > 0 ? previous.sessions / previous.totalUsers : 0;

  const defs: Array<Omit<MetricCard, "value" | "previous" | "changePct"> & { value: number; previous: number }> = [
    {
      key: "totalUsers",
      label: "Użytkownicy",
      value: current.totalUsers,
      previous: previous.totalUsers,
      format: "number",
      tooltip: "Unikalni użytkownicy w wybranym okresie.",
    },
    {
      key: "newUsers",
      label: "Nowi użytkownicy",
      value: current.newUsers,
      previous: previous.newUsers,
      format: "number",
      tooltip: "Pierwsza wizyta w GA4 w tym okresie.",
    },
    {
      key: "returningUsers",
      label: "Powracający",
      value: returningUsers,
      previous: prevReturning,
      format: "number",
      tooltip: "Użytkownicy − nowi użytkownicy (przybliżenie).",
    },
    {
      key: "sessions",
      label: "Sesje",
      value: current.sessions,
      previous: previous.sessions,
      format: "number",
      tooltip: "Liczba sesji na stronie.",
    },
    {
      key: "pageViews",
      label: "Wyświetlenia",
      value: current.screenPageViews,
      previous: previous.screenPageViews,
      format: "number",
      tooltip: "Wyświetlenia stron (screenPageViews).",
    },
    {
      key: "avgEngagement",
      label: "Śr. zaangażowanie",
      value: current.averageSessionDuration,
      previous: previous.averageSessionDuration,
      format: "seconds",
      tooltip: "Średni czas zaangażowania sesji.",
    },
    {
      key: "engagementRate",
      label: "Wskaźnik zaangażowania",
      value: current.engagementRate,
      previous: previous.engagementRate,
      format: "percent",
      tooltip: "Udział sesji zaangażowanych.",
    },
    {
      key: "sessionsPerUser",
      label: "Sesje / użytkownik",
      value: sessionsPerUser,
      previous: prevSessionsPerUser,
      format: "ratio",
      tooltip: "Sesje podzielone przez użytkowników.",
    },
  ];

  return defs.map((d) => ({
    ...d,
    changePct: percentChange(d.value, d.previous),
  }));
}

function rowsFromReport(
  response: Awaited<ReturnType<typeof runReport>>,
  map: (dims: string[], metrics: number[]) => NamedMetricRow,
): NamedMetricRow[] {
  return (response.rows || []).map((row) => {
    const dims = (row.dimensionValues || []).map((d) => d.value || "(not set)");
    const metrics = (row.metricValues || []).map((m) => num(m.value));
    return map(dims, metrics);
  });
}

function contactMethodFromName(name: string): "whatsapp" | "phone" | "email" | null {
  const key = name.toLowerCase();
  if (key === "whatsapp") return "whatsapp";
  if (key === "phone") return "phone";
  if (key === "email") return "email";
  return null;
}

export async function fetchAnalyticsDashboard(input: {
  preset?: string | null;
  from?: string | null;
  to?: string | null;
}): Promise<AnalyticsDashboard> {
  const range = resolveDateRange(input);
  const prev = previousPeriod(range);
  const cacheKey = `ga4:${range.from}:${range.to}`;
  const cached = getCached<AnalyticsDashboard>(cacheKey);
  if (cached) return cached;

  const currentRange = { startDate: range.from, endDate: range.to };
  const previousRange = { startDate: prev.from, endDate: prev.to };

  const overviewMetrics = [
    { name: "totalUsers" },
    { name: "newUsers" },
    { name: "sessions" },
    { name: "screenPageViews" },
    { name: "averageSessionDuration" },
    { name: "engagementRate" },
  ] as const;

  const [
    overviewCurrent,
    overviewPrevious,
    usersSeries,
    sessionsSeries,
    sources,
    devices,
    countries,
    cities,
    pages,
    landingPages,
    contactMethods,
    contactSeries,
    contactDevices,
    contactPages,
    leadsTotal,
    leadsBySource,
    leadsByLanding,
  ] = await Promise.all([
    runReport({
      dateRanges: [currentRange],
      metrics: [...overviewMetrics],
    }),
    runReport({
      dateRanges: [previousRange],
      metrics: [...overviewMetrics],
    }),
    runReport({
      dateRanges: [currentRange],
      dimensions: [{ name: "date" }],
      metrics: [{ name: "totalUsers" }],
      orderBys: [{ dimension: { dimensionName: "date" } }],
    }),
    runReport({
      dateRanges: [currentRange],
      dimensions: [{ name: "date" }],
      metrics: [{ name: "sessions" }],
      orderBys: [{ dimension: { dimensionName: "date" } }],
    }),
    runReport({
      dateRanges: [currentRange],
      dimensions: [{ name: "sessionDefaultChannelGroup" }],
      metrics: [
        { name: "totalUsers" },
        { name: "sessions" },
        { name: "engagementRate" },
      ],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: 12,
    }),
    runReport({
      dateRanges: [currentRange],
      dimensions: [{ name: "deviceCategory" }],
      metrics: [{ name: "totalUsers" }, { name: "sessions" }],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
    }),
    runReport({
      dateRanges: [currentRange],
      dimensions: [{ name: "country" }],
      metrics: [{ name: "totalUsers" }, { name: "sessions" }],
      orderBys: [{ metric: { metricName: "totalUsers" }, desc: true }],
      limit: 10,
    }),
    runReport({
      dateRanges: [currentRange],
      dimensions: [{ name: "city" }],
      metrics: [{ name: "totalUsers" }, { name: "sessions" }],
      orderBys: [{ metric: { metricName: "totalUsers" }, desc: true }],
      limit: 10,
    }),
    runReport({
      dateRanges: [currentRange],
      dimensions: [{ name: "pagePath" }],
      metrics: [
        { name: "screenPageViews" },
        { name: "averageSessionDuration" },
        { name: "totalUsers" },
      ],
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit: 12,
    }),
    runReport({
      dateRanges: [currentRange],
      dimensions: [{ name: "landingPage" }],
      metrics: [
        { name: "sessions" },
        { name: "averageSessionDuration" },
        { name: "totalUsers" },
      ],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: 12,
    }),
    runReport({
      dateRanges: [currentRange],
      dimensions: [{ name: "customEvent:contact_method" }],
      metrics: [{ name: "eventCount" }],
      dimensionFilter: {
        filter: {
          fieldName: "eventName",
          stringFilter: { value: "contact_click", matchType: "EXACT" },
        },
      },
      orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
    }).catch(() =>
      // Fallback before custom dimension is registered: count by event only
      runReport({
        dateRanges: [currentRange],
        dimensions: [{ name: "eventName" }],
        metrics: [{ name: "eventCount" }],
        dimensionFilter: {
          filter: {
            fieldName: "eventName",
            stringFilter: { value: "contact_click", matchType: "EXACT" },
          },
        },
      }),
    ),
    runReport({
      dateRanges: [currentRange],
      dimensions: [{ name: "date" }],
      metrics: [{ name: "eventCount" }],
      dimensionFilter: {
        filter: {
          fieldName: "eventName",
          stringFilter: { value: "contact_click", matchType: "EXACT" },
        },
      },
      orderBys: [{ dimension: { dimensionName: "date" } }],
    }),
    runReport({
      dateRanges: [currentRange],
      dimensions: [{ name: "deviceCategory" }],
      metrics: [{ name: "eventCount" }],
      dimensionFilter: {
        filter: {
          fieldName: "eventName",
          stringFilter: { value: "contact_click", matchType: "EXACT" },
        },
      },
      orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
    }),
    runReport({
      dateRanges: [currentRange],
      dimensions: [{ name: "pagePath" }],
      metrics: [{ name: "eventCount" }],
      dimensionFilter: {
        filter: {
          fieldName: "eventName",
          stringFilter: { value: "contact_click", matchType: "EXACT" },
        },
      },
      orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
      limit: 12,
    }),
    runReport({
      dateRanges: [currentRange],
      metrics: [{ name: "eventCount" }],
      dimensionFilter: {
        filter: {
          fieldName: "eventName",
          stringFilter: { value: "generate_lead", matchType: "EXACT" },
        },
      },
    }),
    runReport({
      dateRanges: [currentRange],
      dimensions: [{ name: "sessionDefaultChannelGroup" }],
      metrics: [{ name: "eventCount" }],
      dimensionFilter: {
        filter: {
          fieldName: "eventName",
          stringFilter: { value: "generate_lead", matchType: "EXACT" },
        },
      },
      orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
      limit: 10,
    }),
    runReport({
      dateRanges: [currentRange],
      dimensions: [{ name: "landingPage" }],
      metrics: [{ name: "eventCount" }],
      dimensionFilter: {
        filter: {
          fieldName: "eventName",
          stringFilter: { value: "generate_lead", matchType: "EXACT" },
        },
      },
      orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
      limit: 10,
    }),
  ]);

  const currentOverview = metricMap(overviewCurrent.rows, [
    "totalUsers",
    "newUsers",
    "sessions",
    "screenPageViews",
    "averageSessionDuration",
    "engagementRate",
  ]);
  const previousOverview = metricMap(overviewPrevious.rows, [
    "totalUsers",
    "newUsers",
    "sessions",
    "screenPageViews",
    "averageSessionDuration",
    "engagementRate",
  ]);

  const contactByMethod = rowsFromReport(contactMethods, (dims, metrics) => ({
    name: dims[0] || "(not set)",
    eventCount: metrics[0] || 0,
  }));

  const interactions = { whatsapp: 0, phone: 0, email: 0, total: 0 };
  for (const row of contactByMethod) {
    const method = contactMethodFromName(row.name);
    const count = row.eventCount || 0;
    if (method) interactions[method] += count;
    interactions.total += count;
  }
  // If custom dim missing and only eventName row returned
  if (
    interactions.total === 0 &&
    contactByMethod.length === 1 &&
    contactByMethod[0]?.name === "contact_click"
  ) {
    interactions.total = contactByMethod[0].eventCount || 0;
  }

  const confirmedLeads = num(leadsTotal.rows?.[0]?.metricValues?.[0]?.value);
  const sessions = currentOverview.sessions || 0;

  let mostPopular: string | null = null;
  let mostPopularCount = -1;
  for (const key of ["whatsapp", "phone", "email"] as const) {
    if (interactions[key] > mostPopularCount) {
      mostPopularCount = interactions[key];
      mostPopular = key;
    }
  }
  if (mostPopularCount <= 0) mostPopular = null;

  const formatDateLabel = (raw: string) => {
    if (/^\d{8}$/.test(raw)) {
      return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
    }
    return raw;
  };

  const dashboard: AnalyticsDashboard = {
    range,
    previousRange: prev,
    overview: overviewCards(currentOverview, previousOverview),
    usersOverTime: rowsFromReport(usersSeries, (dims, metrics) => ({
      name: formatDateLabel(dims[0] || ""),
      users: metrics[0] || 0,
    })).map((r) => ({ date: r.name, value: r.users || 0 })),
    sessionsOverTime: rowsFromReport(sessionsSeries, (dims, metrics) => ({
      name: formatDateLabel(dims[0] || ""),
      sessions: metrics[0] || 0,
    })).map((r) => ({ date: r.name, value: r.sessions || 0 })),
    sources: rowsFromReport(sources, (dims, metrics) => ({
      name: dims[0] || "(not set)",
      users: metrics[0] || 0,
      sessions: metrics[1] || 0,
      engagementRate: metrics[2] || 0,
    })),
    devices: rowsFromReport(devices, (dims, metrics) => ({
      name: dims[0] || "(not set)",
      users: metrics[0] || 0,
      sessions: metrics[1] || 0,
    })),
    countries: rowsFromReport(countries, (dims, metrics) => ({
      name: dims[0] || "(not set)",
      users: metrics[0] || 0,
      sessions: metrics[1] || 0,
    })),
    cities: rowsFromReport(cities, (dims, metrics) => ({
      name: dims[0] || "(not set)",
      users: metrics[0] || 0,
      sessions: metrics[1] || 0,
    })),
    pages: rowsFromReport(pages, (dims, metrics) => ({
      name: dims[0] || "(not set)",
      pageViews: metrics[0] || 0,
      avgEngagementSeconds: metrics[1] || 0,
      users: metrics[2] || 0,
    })),
    landingPages: rowsFromReport(landingPages, (dims, metrics) => ({
      name: dims[0] || "(not set)",
      sessions: metrics[0] || 0,
      avgEngagementSeconds: metrics[1] || 0,
      users: metrics[2] || 0,
    })),
    contactByMethod,
    contactOverTime: rowsFromReport(contactSeries, (dims, metrics) => ({
      name: formatDateLabel(dims[0] || ""),
      eventCount: metrics[0] || 0,
    })).map((r) => ({ date: r.name, value: r.eventCount || 0 })),
    contactByDevice: rowsFromReport(contactDevices, (dims, metrics) => ({
      name: dims[0] || "(not set)",
      eventCount: metrics[0] || 0,
    })),
    contactByPage: rowsFromReport(contactPages, (dims, metrics) => ({
      name: dims[0] || "(not set)",
      eventCount: metrics[0] || 0,
    })),
    confirmedLeads,
    contactInteractions: interactions,
    conversionRate: sessions > 0 ? confirmedLeads / sessions : 0,
    leadsBySource: rowsFromReport(leadsBySource, (dims, metrics) => ({
      name: dims[0] || "(not set)",
      leads: metrics[0] || 0,
    })),
    leadsByLandingPage: rowsFromReport(leadsByLanding, (dims, metrics) => ({
      name: dims[0] || "(not set)",
      leads: metrics[0] || 0,
    })),
    mostPopularContactMethod: mostPopular,
  };

  setCached(cacheKey, dashboard);
  return dashboard;
}

export { Ga4ConfigError };
