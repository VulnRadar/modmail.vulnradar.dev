import { Inbox } from "lucide-react"
import { DeletionReview } from "@/components/admin/deletion-review"
import { EmptyState, Panel } from "@/components/panel"
import { Badge } from "@/components/ui/badge"
import { getDeletionRequests } from "@/lib/db-queries"
import { formatDateTime } from "@/lib/format"

export async function RequestsTab() {
  const requests = await getDeletionRequests()
  const pending = requests.filter((request) => request.status === "pending")
  const reviewed = requests.filter((request) => request.status !== "pending").slice(0, 20)

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold tracking-tight text-foreground">Waiting for review</h2>
      {pending.length === 0 ? (
        <EmptyState icon={Inbox} title="Nothing is waiting" />
      ) : (
        <ul className="space-y-3">
          {pending.map((request) => (
            <li key={request.id}>
              <Panel className="space-y-3 p-4 sm:p-5">
                <div>
                  <h3 className="break-words text-base font-semibold tracking-tight">{request.username}</h3>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-mono">{request.user_id}</span>, asked{" "}
                    {formatDateTime(request.requested_at)}
                  </p>
                </div>
                <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                  {request.reason ?? "No reason given."}
                </p>
                <DeletionReview requestId={request.id} username={request.username} />
              </Panel>
            </li>
          ))}
        </ul>
      )}

      {reviewed.length > 0 && (
        <>
          <h2 className="pt-2 text-lg font-semibold tracking-tight text-foreground">Recent decisions</h2>
          <Panel aria-label="Recent decisions">
            <ul className="divide-y divide-border/50">
              {reviewed.map((request) => (
                <li key={request.id} className="flex flex-wrap items-start justify-between gap-2 p-4">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium">{request.username}</p>
                    <p className="text-xs text-muted-foreground">
                      By {request.reviewed_by ?? "unknown"}
                      {request.reviewed_at && `, ${formatDateTime(request.reviewed_at)}`}
                    </p>
                    {request.admin_reason && (
                      <p className="mt-1 break-words text-sm text-muted-foreground">{request.admin_reason}</p>
                    )}
                  </div>
                  <Badge variant={request.status === "approved" ? "destructive" : "secondary"}>
                    {request.status === "approved" ? "Deleted" : "Refused"}
                  </Badge>
                </li>
              ))}
            </ul>
          </Panel>
        </>
      )}
    </div>
  )
}
