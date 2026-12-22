import type { Metadata } from "next"
import { PageHeader, Panel } from "@/components/panel"
import { MAIN_SITE } from "@/lib/site"

export const metadata: Metadata = { title: "Help" }

// Every answer describes what the code does today.
const SECTIONS = [
  {
    title: "Tickets",
    questions: [
      ["How do I open a ticket?", "Send the ModMail bot a direct message on Discord and pick what it is about. Staff answer in the same conversation."],
      ["Why is my open ticket not here?", "A ticket appears once staff close it. Until then it lives in your direct messages."],
      ["Can I reopen a closed ticket?", "No. Message the bot again to open a new one."],
    ],
  },
  {
    title: "This site",
    questions: [
      ["What can I search?", "The ticket name, the person who closed it, and your username and Discord ID. Message text is not searched."],
      ["How do I get a copy?", "Export on the Tickets page downloads your tickets with their messages as a JSON file. If you have searched, it holds only the matching tickets."],
      ["Who can read my tickets?", "You and the admins of this site. An admin opening your ticket is written to an activity log."],
    ],
  },
  {
    title: "Your data",
    questions: [
      ["How long are my tickets kept?", "Until you ask for them to be deleted and an admin approves the request. Tickets are never removed automatically."],
      ["How do I delete it?", "Send a request on the Your data page. An admin reviews it. When it is approved, your tickets, messages and account are deleted from this site's database."],
      ["What is kept afterwards?", "The record of your request and the admin activity log, which include your Discord ID and username. Messages that are still on Discord are not touched."],
      ["Can I cancel a request?", "Not from this site. Ask staff through the bot before it is reviewed."],
    ],
  },
] as const

export default function HelpPage() {
  return (
    <>
      <PageHeader
        title="Help"
        description={
          <>
            Still stuck? Message the bot, or use the{" "}
            <a className="rounded-sm text-primary underline underline-offset-4" href={`${MAIN_SITE}/contact`}>
              contact page
            </a>
            .
          </>
        }
      />
      <div className="space-y-4">
        {SECTIONS.map((section) => (
          <Panel key={section.title} className="p-4 sm:p-6">
            <h2 className="text-base font-semibold tracking-tight text-foreground">{section.title}</h2>
            <dl className="mt-2 divide-y divide-border/50">
              {section.questions.map(([question, answer]) => (
                <div key={question} className="grid gap-1 py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6">
                  <dt className="text-sm font-medium">{question}</dt>
                  <dd className="text-sm text-muted-foreground">{answer}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        ))}
      </div>
    </>
  )
}
