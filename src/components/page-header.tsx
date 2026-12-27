import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
      <div className="min-w-0">
        <div className="mb-2 h-1 w-9 rounded-full bg-[var(--brand)]" />
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground text-balance">
          {title}
        </h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="shrink-0 flex flex-wrap gap-2 [&>*]:max-sm:flex-1">{action}</div>}
    </div>
  );
}
