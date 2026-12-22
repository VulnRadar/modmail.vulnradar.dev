import type { ComponentProps, ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

// A section of a page, as on vulnradar.dev.
export function Panel({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn("rounded-xl border border-border bg-card", className)}
      {...props}
    />
  )
}

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string
  description?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-balance break-words text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}

// One bar of figures, not a row of identical cards.
export function StatStrip({
  stats,
}: {
  stats: { label: string; value: ReactNode; hint?: string }[]
}) {
  return (
    <Panel aria-label="Summary">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border sm:grid-flow-col sm:grid-cols-none sm:auto-cols-fr">
        {stats.map((stat) => (
          // An odd last figure fills its row on a phone.
          <div
            key={stat.label}
            className="flex flex-col bg-card p-4 max-sm:last:odd:col-span-2 sm:p-5"
          >
            <dt className="text-xs text-muted-foreground">{stat.label}</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">
              {stat.value}
            </dd>
            {stat.hint && (
              <dd className="mt-0.5 text-xs text-muted-foreground">{stat.hint}</dd>
            )}
          </div>
        ))}
      </dl>
    </Panel>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-border px-4 py-12 text-center">
      <Icon aria-hidden="true" className="mb-3 size-8 text-muted-foreground" />
      <p className="font-medium">{title}</p>
      {children && (
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">{children}</p>
      )}
    </div>
  )
}

const TONES = {
  info: "border-primary/30 bg-primary/10",
  success: "border-success/40 bg-success/10",
  warning: "border-warning/40 bg-warning/10",
  error: "border-destructive/40 bg-destructive/10",
}

export function InlineAlert({
  tone = "info",
  children,
  className,
}: {
  tone?: keyof typeof TONES
  children: ReactNode
  className?: string
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("rounded-lg border px-4 py-3 text-sm", TONES[tone], className)}
    >
      {children}
    </div>
  )
}

export function Avatar({
  name,
  src,
  className,
}: {
  name: string
  src?: string | null
  className?: string
}) {
  const shape = cn("size-9 shrink-0 rounded-full", className)
  // The name is always written beside it, so the picture is decoration.
  return src ? (
    <img src={src} alt="" className={shape} />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        shape,
        "flex items-center justify-center bg-secondary text-sm font-semibold text-secondary-foreground",
      )}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  )
}
