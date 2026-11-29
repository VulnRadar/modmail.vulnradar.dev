import Link from "next/link"
import { Activity } from "lucide-react"
import { MarkActivitySeen } from "@/components/admin/mark-seen"
import { Avatar, EmptyState, Panel } from "@/components/panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getActiveAdmins, getActivityLogs, getActivityStats } from "@/lib/activity-log"
import { formatDateTime } from "@/lib/format"

const LABELS: Record<string, string> = {
  deletion_approved: "Approved a deletion",
  deletion_denied: "Refused a deletion",
  ticket_viewed: "Viewed a ticket",
  tickets_exported: "Exported tickets",
  analytics_viewed: "Viewed analytics",
  user_data_accessed: "Opened a person's data",
}
const label = (type: string) => LABELS[type] ?? type

export async function ActivityTab({ action }: { action?: string }) {
  const [logs, stats, active] = await Promise.all([
    getActivityLogs({ limit: 100, actionType: action }),
    getActivityStats(),
    getActiveAdmins(),
  ])
  const online = active.filter((admin) => admin.is_active)
  const filters = [
    { type: undefined, text: `All (${stats.totalActions})` },
    ...Object.entries(stats.actionsByType).map(([type, count]) => ({
      type,
      text: `${label(type)} (${count})`,
    })),
  ]

  return (
    <div className="space-y-4">
      <MarkActivitySeen />
      <p className="text-sm text-muted-foreground">
        {online.length
          ? `Active in the last few minutes: ${online.map((admin) => admin.admin_username).join(", ")}.`
          : "No admin has been active in the last few minutes."}
      </p>

      <nav aria-label="Filter by action">
        <ul className="flex flex-wrap gap-2">
          {filters.map((filter) => {
            const current = filter.type === action
            return (
              <li key={filter.text}>
                <Button asChild size="sm" variant={current ? "secondary" : "outline"}>
                  <Link
                    href={`/dashboard/admin?${new URLSearchParams({ tab: "activity", ...(filter.type && { action: filter.type }) })}`}
                    aria-current={current ? "true" : undefined}
                  >
                    {filter.text}
                  </Link>
                </Button>
              </li>
            )
          })}
        </ul>
      </nav>

      {logs.length === 0 ? (
        <EmptyState icon={Activity} title="No activity recorded" />
      ) : (
        <Panel aria-label="Activity log">
          <ul className="divide-y divide-border/50">
            {logs.map((log) => (
              <li key={log.id} className="flex gap-3 p-4">
                <Avatar name={log.admin_username} src={log.admin_avatar} className="size-8" />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium">{log.admin_username}</span>
                    <Badge variant="secondary">{label(log.action_type)}</Badge>
                  </p>
                  <p className="mt-1 break-words text-xs text-muted-foreground">
                    <time dateTime={new Date(log.created_at).toISOString()}>
                      {formatDateTime(log.created_at)}
                    </time>
                    {log.target_username && `, about ${log.target_username}`}
                    {log.ip_address && `, from ${log.ip_address}`}
                  </p>
                  {log.action_details && (
                    <details className="mt-1">
                      <summary className="cursor-pointer rounded-sm py-1 text-xs text-primary">Details</summary>
                      <pre className="mt-1 whitespace-pre-wrap break-words rounded-md border border-border/50 bg-background/60 p-2 font-mono text-xs">
                        {log.action_details}
                      </pre>
                    </details>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}
