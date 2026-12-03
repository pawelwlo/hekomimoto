import type { AnalyticsPreset, DateRange } from "@/lib/analytics/dates";

export type MetricCard = {
  key: string;
  label: string;
  value: number;
  previous: number;
  changePct: number;
  format: "number" | "percent" | "seconds" | "ratio";
  tooltip: string;
};

export type TimePoint = { date: string; value: number };

export type NamedMetricRow = {
  name: string;
  users?: number;
  sessions?: number;
  pageViews?: number;
  engagementRate?: number;
  avgEngagementSeconds?: number;
  eventCount?: number;
  leads?: number;
};

export type AnalyticsDashboard = {
  range: DateRange;
  previousRange: { from: string; to: string };
  overview: MetricCard[];
  usersOverTime: TimePoint[];
  sessionsOverTime: TimePoint[];
  sources: NamedMetricRow[];
  devices: NamedMetricRow[];
  countries: NamedMetricRow[];
  cities: NamedMetricRow[];
  pages: NamedMetricRow[];
  landingPages: NamedMetricRow[];
  contactByMethod: NamedMetricRow[];
  contactOverTime: TimePoint[];
  contactByDevice: NamedMetricRow[];
  contactByPage: NamedMetricRow[];
  confirmedLeads: number;
  contactInteractions: {
    whatsapp: number;
    phone: number;
    email: number;
    total: number;
  };
  conversionRate: number;
  leadsBySource: NamedMetricRow[];
  leadsByLandingPage: NamedMetricRow[];
  mostPopularContactMethod: string | null;
};

export type { AnalyticsPreset, DateRange };
