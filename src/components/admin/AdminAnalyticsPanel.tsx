"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  Download,
  HelpCircle,
  Loader2,
  Printer,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/Button";
import type { AnalyticsPreset } from "@/lib/analytics/dates";
import type { AnalyticsDashboard, MetricCard } from "@/lib/analytics/types";
import { cn } from "@/lib/utils";

const PRESETS: Array<{ id: AnalyticsPreset; label: string }> = [
  { id: "today", label: "Dziś" },
  { id: "last7", label: "7 dni" },
  { id: "last30", label: "30 dni" },
  { id: "last90", label: "90 dni" },
  { id: "thisMonth", label: "Ten miesiąc" },
  { id: "lastMonth", label: "Poprzedni miesiąc" },
  { id: "custom", label: "Zakres" },
];

const CONTACT_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  phone: "Telefon",
  email: "E-mail",
};

const CHART_COLORS = ["#e3262a", "#d6b36a", "#ffffff", "#6b7280", "#f97316"];

function formatMetric(card: MetricCard) {
  if (card.format === "percent") return `${(card.value * 100).toFixed(1)}%`;
  if (card.format === "seconds") {
    const s = Math.round(card.value);
    if (s < 60) return `${s}s`;
    return `${Math.floor(s / 60)}m ${s % 60}s`;
  }
  if (card.format === "ratio") return card.value.toFixed(2);
  return Math.round(card.value).toLocaleString("pl-PL");
}

function formatPct(value: number) {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

function csvEscape(value: string | number | undefined | null) {
  const raw = String(value ?? "");
  if (/[",\n]/.test(raw)) return `"${raw.replace(/"/g, '""')}"`;
  return raw;
}

function downloadCsv(filename: string, rows: string[][]) {
  const body = rows.map((row) => row.map(csvEscape).join(",")).join("\n");
  const blob = new Blob([body], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function StatCard({ card }: { card: MetricCard }) {
  const up = card.changePct >= 0;
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs uppercase tracking-wide text-muted">{card.label}</p>
        <span title={card.tooltip} className="text-muted">
          <HelpCircle className="h-3.5 w-3.5" aria-hidden />
          <span className="sr-only">{card.tooltip}</span>
        </span>
      </div>
      <p className="mt-2 font-display text-2xl font-semibold text-white">
        {formatMetric(card)}
      </p>
      <p
        className={cn(
          "mt-1 inline-flex items-center gap-1 text-xs font-medium",
          up ? "text-emerald-400" : "text-red-400",
        )}
        title="Zmiana względem poprzedniego równoważnego okresu"
      >
        {up ? (
          <TrendingUp className="h-3.5 w-3.5" aria-hidden />
        ) : (
          <TrendingDown className="h-3.5 w-3.5" aria-hidden />
        )}
        {formatPct(card.changePct)}
      </p>
    </div>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 md:p-6">
      <div className="mb-4">
        <h3 className="font-display text-lg font-semibold text-white">{title}</h3>
        {hint ? <p className="mt-1 text-sm text-muted">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

function SimpleTable({
  headers,
  rows,
  empty,
}: {
  headers: string[];
  rows: Array<Array<string | number>>;
  empty: string;
}) {
  if (!rows.length) {
    return <p className="text-sm text-muted">{empty}</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-left text-sm">
        <thead>
          <tr className="border-b border-white/10 text-muted">
            {headers.map((h) => (
              <th key={h} className="px-2 py-2 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-white/5 text-white">
              {row.map((cell, j) => (
                <td key={j} className="px-2 py-2">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminAnalyticsPanel() {
  const [preset, setPreset] = useState<AnalyticsPreset>("last30");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [dashboard, setDashboard] = useState<AnalyticsDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [configHint, setConfigHint] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setConfigHint(false);
    try {
      const params = new URLSearchParams({ preset });
      if (preset === "custom") {
        params.set("from", customFrom);
        params.set("to", customTo);
      }
      const res = await fetch(`/api/admin/analytics?${params.toString()}`);
      const data = (await res.json()) as {
        dashboard?: AnalyticsDashboard;
        error?: string;
        code?: string;
      };
      if (!res.ok) {
        if (data.code === "ga4_config") setConfigHint(true);
        setDashboard(null);
        setError(data.error || "Nie udało się wczytać analityki.");
        return;
      }
      setDashboard(data.dashboard ?? null);
    } catch {
      setDashboard(null);
      setError("Błąd sieci podczas pobierania analityki.");
    } finally {
      setLoading(false);
    }
  }, [preset, customFrom, customTo]);

  useEffect(() => {
    if (preset === "custom" && (!customFrom || !customTo)) return;
    void load();
  }, [load, preset, customFrom, customTo]);

  const contactPie = useMemo(() => {
    if (!dashboard) return [];
    return (
      [
        {
          name: "WhatsApp",
          value: dashboard.contactInteractions.whatsapp,
        },
        { name: "Telefon", value: dashboard.contactInteractions.phone },
        { name: "E-mail", value: dashboard.contactInteractions.email },
      ] as const
    ).filter((d) => d.value > 0);
  }, [dashboard]);

  function exportCsv() {
    if (!dashboard) return;
    const rows: string[][] = [
      ["Sekcja", "Nazwa", "Wartość"],
      ...dashboard.overview.map((c) => [
        "Przegląd",
        c.label,
        String(c.value),
      ]),
      ...dashboard.sources.map((s) => [
        "Źródło",
        s.name,
        String(s.sessions ?? 0),
      ]),
      ...dashboard.pages.map((p) => [
        "Strona",
        p.name,
        String(p.pageViews ?? 0),
      ]),
      [
        "Kontakt",
        "WhatsApp (kliknięcia)",
        String(dashboard.contactInteractions.whatsapp),
      ],
      [
        "Kontakt",
        "Telefon (kliknięcia)",
        String(dashboard.contactInteractions.phone),
      ],
      [
        "Kontakt",
        "E-mail (kliknięcia)",
        String(dashboard.contactInteractions.email),
      ],
      [
        "Lead",
        "Potwierdzone formularze",
        String(dashboard.confirmedLeads),
      ],
    ];
    downloadCsv(
      `hekomimoto-analytics-${dashboard.range.from}_${dashboard.range.to}.csv`,
      rows,
    );
  }

  return (
    <div className="analytics-print space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">
            Analytics
          </h2>
          <p className="mt-1 text-sm text-muted">
            Ruch, źródła i metody kontaktu z Google Analytics 4.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={!dashboard || loading}
            onClick={exportCsv}
          >
            <Download className="h-4 w-4" />
            CSV
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!dashboard || loading}
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" />
            Drukuj
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
              preset === item.id
                ? "bg-accent text-white"
                : "border border-white/10 text-muted hover:bg-white/5 hover:text-white",
            )}
            onClick={() => setPreset(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {preset === "custom" ? (
        <div className="flex flex-wrap gap-3">
          <label className="text-sm text-muted">
            Od
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="ml-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white outline-none focus:border-accent"
            />
          </label>
          <label className="text-sm text-muted">
            Do
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="ml-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white outline-none focus:border-accent"
            />
          </label>
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 text-muted">
          <Loader2 className="h-4 w-4 animate-spin" /> Ładowanie danych GA4…
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
          <p>{error}</p>
          {configHint ? (
            <p className="mt-2 text-red-100/80">
              Ustaw <code className="text-white">GA4_PROPERTY_ID</code> oraz{" "}
              <code className="text-white">GA4_SERVICE_ACCOUNT_JSON</code> (lub
              nadaj uprawnienia Viewer istniejącego konta Firebase) i włącz Google
              Analytics Data API.
            </p>
          ) : null}
        </div>
      ) : null}

      {!loading && !error && dashboard ? (
        <>
          <p className="text-xs text-muted">
            Okres: {dashboard.range.from} → {dashboard.range.to} · porównanie:{" "}
            {dashboard.previousRange.from} → {dashboard.previousRange.to}
          </p>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {dashboard.overview.map((card) => (
              <StatCard key={card.key} card={card} />
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Section title="Użytkownicy w czasie">
              {dashboard.usersOverTime.length ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={dashboard.usersOverTime}>
                      <CartesianGrid stroke="rgba(255,255,255,0.08)" />
                      <XAxis dataKey="date" tick={{ fill: "#9ca3af", fontSize: 11 }} />
                      <YAxis tick={{ fill: "#9ca3af", fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          background: "#111",
                          border: "1px solid rgba(255,255,255,0.1)",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="value"
                        stroke="#e3262a"
                        fill="rgba(227,38,42,0.25)"
                        name="Użytkownicy"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-muted">Brak danych w tym okresie.</p>
              )}
            </Section>

            <Section title="Sesje w czasie">
              {dashboard.sessionsOverTime.length ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={dashboard.sessionsOverTime}>
                      <CartesianGrid stroke="rgba(255,255,255,0.08)" />
                      <XAxis dataKey="date" tick={{ fill: "#9ca3af", fontSize: 11 }} />
                      <YAxis tick={{ fill: "#9ca3af", fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          background: "#111",
                          border: "1px solid rgba(255,255,255,0.1)",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="value"
                        stroke="#d6b36a"
                        fill="rgba(214,179,106,0.25)"
                        name="Sesje"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-muted">Brak danych w tym okresie.</p>
              )}
            </Section>
          </div>

          <Section
            title="Źródła ruchu"
            hint="Skąd przychodzą odwiedzający (kanały GA4)."
          >
            <SimpleTable
              headers={["Źródło", "Użytkownicy", "Sesje", "Zaangażowanie"]}
              rows={dashboard.sources.map((s) => [
                s.name,
                Math.round(s.users || 0),
                Math.round(s.sessions || 0),
                `${(((s.engagementRate || 0) * 100)).toFixed(1)}%`,
              ])}
              empty="Brak danych o źródłach."
            />
          </Section>

          <div className="grid gap-6 lg:grid-cols-3">
            <Section title="Urządzenia">
              <SimpleTable
                headers={["Urządzenie", "Użytkownicy", "Sesje"]}
                rows={dashboard.devices.map((d) => [
                  d.name,
                  Math.round(d.users || 0),
                  Math.round(d.sessions || 0),
                ])}
                empty="Brak danych o urządzeniach."
              />
            </Section>
            <Section title="Kraje">
              <SimpleTable
                headers={["Kraj", "Użytkownicy"]}
                rows={dashboard.countries.map((c) => [
                  c.name,
                  Math.round(c.users || 0),
                ])}
                empty="Brak danych geograficznych."
              />
            </Section>
            <Section title="Miasta">
              <SimpleTable
                headers={["Miasto", "Użytkownicy"]}
                rows={dashboard.cities.map((c) => [
                  c.name,
                  Math.round(c.users || 0),
                ])}
                empty="Brak danych o miastach."
              />
            </Section>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Section title="Popularne strony">
              <SimpleTable
                headers={["Ścieżka", "Wyświetlenia", "Śr. czas"]}
                rows={dashboard.pages.map((p) => [
                  p.name,
                  Math.round(p.pageViews || 0),
                  `${Math.round(p.avgEngagementSeconds || 0)}s`,
                ])}
                empty="Brak danych o stronach."
              />
            </Section>
            <Section title="Strony wejścia">
              <SimpleTable
                headers={["Landing", "Sesje", "Śr. czas"]}
                rows={dashboard.landingPages.map((p) => [
                  p.name,
                  Math.round(p.sessions || 0),
                  `${Math.round(p.avgEngagementSeconds || 0)}s`,
                ])}
                empty="Brak danych o landing pages."
              />
            </Section>
          </div>

          <Section
            title="Metody kontaktu (interakcje)"
            hint="Kliknięcia w WhatsApp, telefon i e-mail to interakcje — nie potwierdzają wysłania wiadomości. Potwierdzone leady to tylko udane wysłanie formularza."
          >
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(
                  [
                    ["whatsapp", dashboard.contactInteractions.whatsapp],
                    ["phone", dashboard.contactInteractions.phone],
                    ["email", dashboard.contactInteractions.email],
                    ["total", dashboard.contactInteractions.total],
                  ] as const
                ).map(([key, value]) => (
                  <div
                    key={key}
                    className="rounded-xl border border-white/10 bg-black/20 p-3"
                  >
                    <p className="text-xs text-muted">
                      {key === "total"
                        ? "Razem kliknięcia"
                        : CONTACT_LABELS[key]}
                    </p>
                    <p className="mt-1 text-xl font-semibold text-white">
                      {value}
                    </p>
                    {key !== "total" && dashboard.contactInteractions.total > 0 ? (
                      <p className="text-xs text-muted">
                        {(
                          (value / dashboard.contactInteractions.total) *
                          100
                        ).toFixed(0)}
                        %
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
              <div className="h-56">
                {contactPie.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={contactPie}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={45}
                        outerRadius={80}
                        paddingAngle={2}
                      >
                        {contactPie.map((_, index) => (
                          <Cell
                            key={index}
                            fill={CHART_COLORS[index % CHART_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          background: "#111",
                          border: "1px solid rgba(255,255,255,0.1)",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted">
                    Brak kliknięć kontaktowych w tym okresie.
                  </p>
                )}
              </div>
            </div>

            <p className="mt-4 text-sm text-muted">
              Najpopularniejsza metoda:{" "}
              <span className="text-white">
                {dashboard.mostPopularContactMethod
                  ? CONTACT_LABELS[dashboard.mostPopularContactMethod]
                  : "brak danych"}
              </span>
            </p>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <div>
                <h4 className="mb-2 text-sm font-semibold text-white">
                  Interakcje w czasie
                </h4>
                {dashboard.contactOverTime.length ? (
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dashboard.contactOverTime}>
                        <CartesianGrid stroke="rgba(255,255,255,0.08)" />
                        <XAxis
                          dataKey="date"
                          tick={{ fill: "#9ca3af", fontSize: 10 }}
                        />
                        <YAxis tick={{ fill: "#9ca3af", fontSize: 10 }} />
                        <Tooltip
                          contentStyle={{
                            background: "#111",
                            border: "1px solid rgba(255,255,255,0.1)",
                          }}
                        />
                        <Bar dataKey="value" fill="#e3262a" name="Kliknięcia" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-sm text-muted">Brak szeregu czasowego.</p>
                )}
              </div>
              <div className="space-y-4">
                <div>
                  <h4 className="mb-2 text-sm font-semibold text-white">
                    Kontakt wg urządzenia
                  </h4>
                  <SimpleTable
                    headers={["Urządzenie", "Kliknięcia"]}
                    rows={dashboard.contactByDevice.map((r) => [
                      r.name,
                      Math.round(r.eventCount || 0),
                    ])}
                    empty="Brak danych."
                  />
                </div>
                <div>
                  <h4 className="mb-2 text-sm font-semibold text-white">
                    Kontakt wg strony
                  </h4>
                  <SimpleTable
                    headers={["Strona", "Kliknięcia"]}
                    rows={dashboard.contactByPage.map((r) => [
                      r.name,
                      Math.round(r.eventCount || 0),
                    ])}
                    empty="Brak danych."
                  />
                </div>
              </div>
            </div>
          </Section>

          <Section
            title="Leady i konwersje"
            hint="Potwierdzone leady = udane wysłanie formularza (generate_lead). Kliknięcia kontaktowe są liczone osobno."
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <p className="text-xs text-muted">Potwierdzone formularze</p>
                <p className="mt-1 text-2xl font-semibold text-white">
                  {dashboard.confirmedLeads}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <p className="text-xs text-muted">Kliknięcia WhatsApp</p>
                <p className="mt-1 text-2xl font-semibold text-white">
                  {dashboard.contactInteractions.whatsapp}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <p className="text-xs text-muted">Kliknięcia telefon</p>
                <p className="mt-1 text-2xl font-semibold text-white">
                  {dashboard.contactInteractions.phone}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <p className="text-xs text-muted">Konwersja (form / sesje)</p>
                <p className="mt-1 text-2xl font-semibold text-white">
                  {(dashboard.conversionRate * 100).toFixed(2)}%
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <div>
                <h4 className="mb-2 text-sm font-semibold text-white">
                  Leady wg źródła ruchu
                </h4>
                <SimpleTable
                  headers={["Źródło", "Leady"]}
                  rows={dashboard.leadsBySource.map((r) => [
                    r.name,
                    Math.round(r.leads || 0),
                  ])}
                  empty="Brak potwierdzonych leadów z atrybucją źródła."
                />
              </div>
              <div>
                <h4 className="mb-2 text-sm font-semibold text-white">
                  Leady wg strony wejścia
                </h4>
                <SimpleTable
                  headers={["Landing", "Leady"]}
                  rows={dashboard.leadsByLandingPage.map((r) => [
                    r.name,
                    Math.round(r.leads || 0),
                  ])}
                  empty="Brak leadów z landing pages."
                />
              </div>
            </div>
          </Section>
        </>
      ) : null}

      <style
        dangerouslySetInnerHTML={{
          __html: `
@media print {
  body * { visibility: hidden !important; }
  .analytics-print, .analytics-print * { visibility: visible !important; }
  .analytics-print {
    position: absolute; left: 0; top: 0; width: 100%;
    background: #0a0a0a; color: #fff; padding: 16px;
  }
}`,
        }}
      />
    </div>
  );
}
