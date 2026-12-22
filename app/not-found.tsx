import Link from "next/link"
import { Brand } from "@/components/brand"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Page not found" }

export default function NotFound() {
  return (
    <main
      id="content"
      className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center"
    >
      <Brand />
      <h1 className="text-lg font-semibold text-foreground">This page does not exist</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        The address may be wrong, or the ticket was deleted or belongs to someone
        else.
      </p>
      <Button asChild>
        <Link href="/dashboard">Go to your tickets</Link>
      </Button>
    </main>
  )
}
