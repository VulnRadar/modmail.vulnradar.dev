// Times are shown in UTC so the server and the browser render the same text.
const DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
})

const DATE_TIME = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
})

export function formatDate(value: Date | string): string {
  return DATE.format(new Date(value))
}

export function formatDateTime(value: Date | string): string {
  return `${DATE_TIME.format(new Date(value))} UTC`
}

export function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

export function formatDuration(minutes: number | null): string {
  if (minutes === null) return "No data"
  if (minutes < 60) return plural(Math.round(minutes), "minute")
  if (minutes < 60 * 24) return plural(Math.round(minutes / 60), "hour")
  return plural(Math.round(minutes / (60 * 24)), "day")
}
