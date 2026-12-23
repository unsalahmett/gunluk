// Menü ve arayüzde kullanılan çizgi simgeleri (24x24, currentColor).
const PATHS = {
  overview: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  records: "M7 3h10v18H7zM10 8h4M10 12h4M10 16h2",
  requests: "M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5",
  attendance: "M4 5h16v14H4zM4 10h16M10 10v9",
  compare: "M5 20V10M12 20V4M19 20v-7",
  settings: "M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M8 15v4",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4",
  logout: "M10 4H5v16h5M15 8l4 4-4 4M19 12H9",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  studio: "M4 9h16v11H4zM4 9l3-5h10l3 5M12 13v4M10 15h4",
  approval: "M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 20c0-4 3-6 7-6 1.5 0 2.8.3 3.9.8M15 18.5l2 2 4-4.5",
} as const;

export type IconName = keyof typeof PATHS;

export default function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
