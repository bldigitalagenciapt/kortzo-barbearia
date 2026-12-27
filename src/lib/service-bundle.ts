export type BookingService = {
  id: string;
  name: string;
  price: number;
  duration_minutes: number | null;
};
export function combineServices<T extends BookingService>(catalog: T[], ids: string[]) {
  const unique = [...new Set(ids)];
  if (!unique.length || unique.length > 6) return undefined;
  const selected = unique.map((id) => catalog.find((s) => s.id === id));
  if (selected.some((s) => !s)) return undefined;
  const rows = selected as T[];
  return {
    ...rows[0],
    service_ids: unique,
    name: rows.map((s) => s.name).join(" + "),
    price: rows.reduce((n, s) => n + Number(s.price), 0),
    duration_minutes: rows.reduce((n, s) => n + (s.duration_minutes ?? 30), 0),
  };
}
export function professionalSupportsServices(
  proId: string,
  ids: string[],
  links: { professional_id: string; service_id: string }[],
) {
  return ids.every((id) => {
    const assigned = links.filter((l) => l.service_id === id);
    return !assigned.length || assigned.some((l) => l.professional_id === proId);
  });
}
