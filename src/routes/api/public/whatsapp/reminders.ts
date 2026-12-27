import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/whatsapp/reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { runReminderQueue } = await import("@/lib/reminders.server");
        return runReminderQueue(request);
      },
    },
  },
});
