"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon, { type IconName } from "./Icon";
import styles from "./PanelNav.module.css";

export type NavItem = { href: string; label: string; icon: IconName; badge?: number };
export type NavSection = { label: string; items: NavItem[] };

// Menüyü rol belirler (PanelMenu); burası yalnız gezinmeyi ve aktif sayfayı çizer.
export default function PanelNav({ sections }: { sections: NavSection[] }) {
  const pathname = usePathname();
  return (
    <nav className={styles.nav} aria-label="Panel menüsü">
      {sections.map((section) => (
        <div key={section.label} className={styles.section}>
          <span className={styles.label}>{section.label}</span>
          {section.items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
                <Icon name={item.icon} />
                <span className={styles.text}>{item.label}</span>
                {item.badge ? (
                  <span className={styles.badge} aria-label={`${item.badge} bekleyen`}>
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
