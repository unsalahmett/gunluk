import { getPanelRole } from "@/lib/panel-role";
import styles from "./PanelBrandLabel.module.css";

export default async function PanelBrandLabel() {
  const { role } = await getPanelRole();
  if (!role) return null;
  return <span className={styles.label}>{role === "director" ? "Direktörlük paneli" : "Program paneli"}</span>;
}
