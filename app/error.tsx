"use client"

import { Brand } from "@/components/brand"
import { Button } from "@/components/ui/button"

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main
      id="content"
      className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center"
    >
      <Brand />
      <h1 className="text-lg font-semibold text-foreground">This page failed to load</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        Nothing was changed. Try again, and if it keeps failing tell staff
        through the bot.
      </p>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  )
}
