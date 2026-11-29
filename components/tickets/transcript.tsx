import { Badge } from "@/components/ui/badge"
import { Avatar, Panel } from "@/components/panel"
import { formatDateTime } from "@/lib/format"
import type { DbTicketMessage } from "@/lib/db-types"
import { cn } from "@/lib/utils"

const FIVE_MINUTES = 5 * 60 * 1000

export function Transcript({ messages }: { messages: DbTicketMessage[] }) {
  return (
    <Panel aria-label="Messages" className="p-3 sm:p-5">
      <ol className="space-y-1">
        {messages.map((message, index) => {
          const previous = messages[index - 1]
          // A name is repeated when the speaker changes or after a pause.
          const heading =
            !previous ||
            previous.author_id !== message.author_id ||
            message.created_at.getTime() - previous.created_at.getTime() > FIVE_MINUTES

          return (
            <li
              key={message.id}
              className={cn(
                "flex gap-3",
                message.is_staff && "flex-row-reverse",
                heading && index > 0 && "pt-3",
              )}
            >
              {heading ? (
                <Avatar name={message.author_name} className="mt-0.5 size-8" />
              ) : (
                <span className="w-8 shrink-0" />
              )}
              <div className={cn("flex min-w-0 max-w-[85%] flex-col sm:max-w-[75%]", message.is_staff && "items-end")}>
                {heading && (
                  <p className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="text-sm font-medium text-foreground">
                      {message.author_name}
                    </span>
                    {message.is_staff && <Badge>Staff</Badge>}
                    <time dateTime={message.created_at.toISOString()}>
                      {formatDateTime(message.created_at)}
                    </time>
                  </p>
                )}
                <p
                  title={formatDateTime(message.created_at)}
                  className={cn(
                    "whitespace-pre-wrap break-words rounded-lg border px-3 py-2 text-sm [overflow-wrap:anywhere]",
                    message.is_staff
                      ? "border-primary/30 bg-primary/10"
                      : "border-border bg-background/60",
                  )}
                >
                  {message.content}
                </p>
              </div>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}
