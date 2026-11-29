"use client"

import { useState } from "react"
import { ConfirmButton } from "@/components/confirm-button"
import { InlineAlert } from "@/components/panel"
import { Textarea } from "@/components/ui/textarea"
import { useSend } from "@/components/use-send"

export function DeletionReview({
  requestId,
  username,
}: {
  requestId: number
  username: string
}) {
  const [reason, setReason] = useState("")
  const { send, busy, error } = useSend()
  const review = (action: "approve" | "deny") =>
    send("/api/admin/deletion-requests", "PATCH", {
      requestId,
      action,
      adminReason: action === "deny" ? reason : undefined,
    })

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <ConfirmButton
          danger
          disabled={busy}
          label="Approve and delete"
          title={`Delete ${username}'s data?`}
          description="Their tickets, messages, sessions and account are deleted now. This cannot be undone."
          confirmLabel="Delete data"
          onConfirm={() => review("approve")}
        />
        <ConfirmButton
          disabled={busy}
          label="Refuse"
          title={`Refuse ${username}'s request?`}
          description="Nothing is deleted. The reason you give is shown to them."
          confirmLabel="Refuse request"
          confirmDisabled={!reason.trim()}
          onConfirm={() => review("deny")}
        >
          <label className="block text-sm font-medium" htmlFor={`reason-${requestId}`}>
            Reason
          </label>
          <Textarea
            id={`reason-${requestId}`}
            value={reason}
            maxLength={1000}
            onChange={(event) => setReason(event.target.value)}
          />
        </ConfirmButton>
      </div>
      {error && <InlineAlert tone="error">{error}</InlineAlert>}
    </div>
  )
}
