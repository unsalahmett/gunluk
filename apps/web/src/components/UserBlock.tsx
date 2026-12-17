import { getPanelRole } from "@/lib/panel-role";
import SignOutButton from "./SignOutButton";
import styles from "./UserBlock.module.css";

const ROLE_LABEL = { program: "Program ekibi", director: "Direktörlük" } as const;

function initials(text: string): string {
  const parts = text.split(/[\s@.]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[1]?.[0] ?? "") : "")).toLocaleUpperCase("tr-TR");
}

export default async function UserBlock() {
  const { role, email, name } = await getPanelRole();
  if (!email) return null;
  const shown = name ?? email;
  return (
    <div className={styles.user}>
      <span className={styles.avatar} aria-hidden="true">
        {initials(shown)}
      </span>
      <span className={styles.who}>
        <span className={styles.name} title={email}>
          {shown}
        </span>
        {role && <small>{ROLE_LABEL[role]}</small>}
      </span>
      <SignOutButton />
    </div>
  );
}
