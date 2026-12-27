import { useMemo, useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  className?: string;
}

export function DataTable<T extends Record<string, unknown>>({
  data,
  columns,
  searchableKeys = [],
  emptyMessage = "Nenhum registro encontrado.",
  pageSize = 10,
  rowKey = "id",
  toolbar,
}: {
  data: T[];
  columns: DataTableColumn<T>[];
  searchableKeys?: string[];
  emptyMessage?: string;
  pageSize?: number;
  rowKey?: string;
  toolbar?: ReactNode;
}) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    if (!q.trim()) return data;
    const lower = q.toLowerCase();
    return data.filter((row) =>
      searchableKeys.some((k) =>
        String(row[k] ?? "")
          .toLowerCase()
          .includes(lower),
      ),
    );
  }, [data, q, searchableKeys]);

  const total = filtered.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {searchableKeys.length > 0 && (
          <Input
            placeholder="Buscar..."
            aria-label="Buscar registros"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            className="max-w-xs"
          />
        )}
        <div className="ml-auto flex items-center gap-2">{toolbar}</div>
      </div>
      <div className="hidden sm:block rounded-xl border bg-card overflow-x-auto shadow-sm ring-1 ring-black/[0.02]">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((c) => (
                <TableHead key={c.key} className={c.className}>
                  {c.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="text-center text-sm text-muted-foreground py-10"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
            {paged.map((row) => (
              <TableRow key={String(row[rowKey])}>
                {columns.map((c) => (
                  <TableCell key={c.key} className={c.className}>
                    {c.render ? c.render(row) : String(row[c.key] ?? "")}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="sm:hidden space-y-2">
        {paged.length === 0 && (
          <div className="rounded-xl border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
            {emptyMessage}
          </div>
        )}
        {paged.map((row) => (
          <div
            key={String(row[rowKey])}
            className="rounded-2xl border bg-card p-4 shadow-sm ring-1 ring-black/[0.02] space-y-2.5"
          >
            {columns.map((column) => {
              const value = column.render ? column.render(row) : String(row[column.key] ?? "");
              if (!column.header) {
                return (
                  <div key={column.key} className="pt-2 border-t flex justify-end">
                    {value}
                  </div>
                );
              }
              return (
                <div key={column.key} className="flex items-start justify-between gap-4 text-sm">
                  <span className="text-xs text-muted-foreground shrink-0">{column.header}</span>
                  <div className="text-right min-w-0 break-words">{value}</div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {total} registro{total !== 1 ? "s" : ""}
          </span>
          <div className="flex gap-1">
            <button
              className="px-2 py-1 rounded border disabled:opacity-50"
              disabled={page === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Anterior
            </button>
            <span className="px-2 py-1">
              {page} / {pages}
            </span>
            <button
              className="px-2 py-1 rounded border disabled:opacity-50"
              disabled={page === pages}
              onClick={() => setPage((p) => Math.min(pages, p + 1))}
            >
              Próximo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
