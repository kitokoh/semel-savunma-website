import type { ReactNode } from "react";
import { AdminShell } from "./AdminDashboard";
import { CommunicationWorkspaceNav, type WorkspaceTab } from "./CommunicationWorkspaceNav";

/**
 * Les pages de la communication s'affichent seules ou dans l'onglet unique.
 *
 * `headerNav` (fourni par le bandeau DK) reçoit la barre d'onglets dans le
 * bandeau ; le contenu n'a alors plus de doublon. Sans emplacement de bandeau
 * (DK pas encore intégré), la barre d'onglets reste dans le contenu : c'est le
 * repli, jamais deux navigations à la fois.
 */
export function CommunicationFrame({
  embedded,
  active,
  headerNav,
  children,
}: {
  embedded?: boolean;
  active: WorkspaceTab;
  /** Le bandeau DK fournit un emplacement pour la navigation. */
  headerNav?: boolean;
  children: ReactNode;
}) {
  if (embedded) return <>{children}</>;
  return (
    <AdminShell headerNav={headerNav ? <CommunicationWorkspaceNav active={active} variant="header" /> : undefined}>
      {!headerNav && <CommunicationWorkspaceNav active={active} />}
      {children}
    </AdminShell>
  );
}
