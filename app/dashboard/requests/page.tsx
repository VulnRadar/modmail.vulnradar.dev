import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { DataRequestForm } from "@/components/data-request"
import { InlineAlert, PageHeader, Panel } from "@/components/panel"
import { getAuthSession } from "@/lib/auth"
import { getCurrentDeletionRequest } from "@/lib/db-queries"
import { formatDateTime } from "@/lib/format"

export const metadata: Metadata = { title: "Your data" }

export default async function RequestsPage() {
  const session = await getAuthSession()
  if (!session) redirect("/login")

  const request = await getCurrentDeletionRequest(session.user.id)

  return (
    <>
      <PageHeader
        title="Your data"
        description="Your tickets are kept until you ask for them to be deleted and an admin approves. They are never removed automatically."
      />
      <Panel className="space-y-4 p-4 sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-foreground">What gets deleted</h2>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Your closed tickets and their messages, your account on this site and
          your sign-ins. The record of the request and the admin activity log are
          kept, and include your Discord ID and username. Messages still on
          Discord are not touched.
        </p>

        {request?.status === "pending" ? (
          <InlineAlert tone="warning">
            Your request from {formatDateTime(request.requested_at)} is waiting
            for an admin.
          </InlineAlert>
        ) : (
          <>
            {request?.status === "denied" && (
              <InlineAlert tone="info">
                Your last request was refused
                {request.reviewed_at && ` on ${formatDateTime(request.reviewed_at)}`}
                {request.admin_reason ? `: ${request.admin_reason}` : "."} You
                can send a new one.
              </InlineAlert>
            )}
            <DataRequestForm />
          </>
        )}
      </Panel>
    </>
  )
}
