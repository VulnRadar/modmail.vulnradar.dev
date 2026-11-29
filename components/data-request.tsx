"use client"

import { useState } from "react"
import { ConfirmButton } from "@/components/confirm-button"
import { InlineAlert } from "@/components/panel"
import { Textarea } from "@/components/ui/textarea"
import { useSend } from "@/components/use-send"

export function DataRequestForm() {
  const [reason, setReason] = useState("")
  const { send, busy, error } = useSend()

  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium" htmlFor="reason">
        Reason <span className="font-normal text-muted-foreground">(optional)</span>
      </label>
      <Textarea
        id="reason"
        value={reason}
        maxLength={1000}
        onChange={(event) => setReason(event.target.value)}
      />
      {error && <InlineAlert tone="error">{error}</InlineAlert>}
      <ConfirmButton
        danger
        disabled={busy}
        label="Ask to delete my data"
        title="Ask to delete your data?"
        description="An admin reviews the request. Once approved, your tickets, messages and account are deleted from this site. That cannot be undone, and you cannot cancel the request here."
        confirmLabel="Send request"
        onConfirm={() => send("/api/deletion-requests", "POST", { reason })}
      />
    </div>
  )
}
