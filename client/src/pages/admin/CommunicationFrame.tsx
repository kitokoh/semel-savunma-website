import type { ReactNode } from "react";
import { AdminShell } from "./AdminDashboard";
import { CommunicationWorkspaceNav, type WorkspaceTab } from "./CommunicationWorkspaceNav";

/** Les pages de la communication s'affichent seules ou dans l'onglet unique. */
export function CommunicationFrame({
  embedded,
  active,
  children,
}: {
  embedded?: boolean;
  active: WorkspaceTab;
  children: ReactNode;
}) {
  return embedded
    ? <>{children}</>
    : <AdminShell><CommunicationWorkspaceNav active={active} />{children}</AdminShell>;
}
