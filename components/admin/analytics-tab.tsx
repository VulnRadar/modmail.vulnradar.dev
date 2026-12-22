import { headers } from "next/headers"
import { Download } from "lucide-react"
import { Panel, StatStrip } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { logAdminAction } from "@/lib/activity-log"
import type { AuthSession } from "@/lib/auth"
import { getAnalytics, type Count } from "@/lib/db-queries"
import { formatDate, formatDuration, plural } from "@/lib/format"

// Bars are drawn as plain boxes; every value is also written out as text.
function Bars({ title, rows }: { title: string; rows: Count[] }) {
  const most = Math.max(1, ...rows.map((row) => row.count))
  return (
    <Panel className="p-4 sm:p-5">
      <h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No tickets yet.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {rows.map((row) => (
            <li key={row.label} className="grid grid-cols-[minmax(0,7rem)_1fr_3ch] items-center gap-3 text-sm">
              <span className="truncate text-muted-foreground">{row.label}</span>
              <svg aria-hidden="true" className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <rect height="100%" width={`${(row.count / most) * 100}%`} className="fill-[hsl(var(--primary-text))]" />
              </svg>
              <span className="text-right tabular-nums">{row.count}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function Daily({ days }: { days: Count[] }) {
  const most = Math.max(1, ...days.map((day) => day.count))
  const total = days.reduce((sum, day) => sum + day.count, 0)
  return (
    <Panel className="p-4 sm:p-5">
      <h2 className="text-base font-semibold tracking-tight text-foreground">Closed each day, last 30 days</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {plural(total, "ticket")} in total. Most in one day: {total === 0 ? 0 : most}.
      </p>
      <div className="mt-4 flex h-40 items-end gap-px sm:gap-1" aria-hidden="true">
        {days.map((day) => (
          <svg key={day.label} className="h-full min-w-0 flex-1">
            <title>{`${formatDate(day.label)}: ${plural(day.count, "ticket")}`}</title>
            <rect
              width="100%"
              y={`${100 - Math.max(day.count / most, 0.01) * 100}%`}
              height={`${Math.max(day.count / most, 0.01) * 100}%`}
              rx="2"
              className={day.count ? "fill-[hsl(var(--primary-text))]" : "fill-muted"}
            />
          </svg>
        ))}
      </div>
      {days.length > 0 && (
        <p className="mt-2 flex justify-between text-xs text-muted-foreground">
          <span>{formatDate(days[0].label)}</span>
          <span>{formatDate(days[days.length - 1].label)}</span>
        </p>
      )}
      {/* The same figures for anyone who cannot see the bars. */}
      <table className="sr-only">
        <caption>Tickets closed per day</caption>
        <tbody>
          {days.map((day) => (
            <tr key={day.label}>
              <th scope="row">{formatDate(day.label)}</th>
              <td>{day.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  )
}

export async function AnalyticsTab({ session }: { session: AuthSession }) {
  const analytics = await getAnalytics()
  const { stats, busiestDay, busiestHour } = analytics
  await logAdminAction(session.user, await headers(), {
    actionType: "analytics_viewed",
    actionDetails: { ticketCount: stats.totalTickets },
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">All tickets. Days and hours are in UTC.</p>
        <Button asChild variant="outline" size="sm">
          <a href="/api/export?scope=analytics" download>
            <Download aria-hidden="true" />
            Export figures
          </a>
        </Button>
      </div>
      <StatStrip
        stats={[
          { label: "Average time to close", value: <span className="text-base">{formatDuration(stats.averageMinutes)}</span> },
          { label: "Fastest close", value: <span className="text-base">{formatDuration(stats.fastestMinutes)}</span> },
          {
            label: "Busiest weekday",
            value: <span className="text-base">{busiestDay?.label ?? "No data"}</span>,
            hint: busiestDay ? plural(busiestDay.count, "ticket") : undefined,
          },
          {
            label: "Busiest hour",
            value: <span className="text-base">{busiestHour?.label ?? "No data"}</span>,
            hint: busiestHour ? plural(busiestHour.count, "ticket") : undefined,
          },
        ]}
      />
      <Daily days={analytics.perDay} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Bars title="Who closed the most" rows={analytics.closers} />
        <Bars title="Tickets by message count" rows={analytics.lengths} />
      </div>
    </div>
  )
}
