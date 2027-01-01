import { useSearch } from "wouter";
import { AdminShell } from "./AdminDashboard";
import { CommunicationWorkspaceNav, resolveWorkspaceTab } from "./CommunicationWorkspaceNav";
import AdminMailbox from "./AdminMailbox";
import AdminEmails from "./AdminEmails";
import AdminCommunication from "./AdminCommunication";
import AdminMessages from "./AdminMessages";
import CommunicationSupports from "./CommunicationSupports";

/**
 * Un seul menu « Communication », six onglets pilotés par `?tab=`.
 *
 * La barre d'onglets est placée dans le bandeau DK (`headerNav`) dès que ce
 * bandeau est intégré ; sinon elle reste dans le contenu (repli), sans doublon.
 * Chaque onglet garde son contexte de boîte : la boîte Info/Contact et les
 * brouillons sont conservés par `AdminMailbox`, qui n'est monté que pour
 * `mailbox` et `contacts`.
 */
export default function AdminCommunicationWorkspace() {
  const search = useSearch();
  const tab = resolveWorkspaceTab(search);
  const headerNav = true;
  return <AdminShell headerNav={headerNav ? <CommunicationWorkspaceNav active={tab} variant="header" /> : undefined}>
    {!headerNav && <CommunicationWorkspaceNav active={tab} />}
    {(tab === "mailbox" || tab === "contacts") && <AdminMailbox embedded />}
    {tab === "templates" && <AdminEmails embedded />}
    {tab === "workflow" && <AdminCommunication key={search} embedded />}
    {tab === "channels" && <AdminMessages key={search} embedded />}
    {tab === "supports" && <CommunicationSupports />}
  </AdminShell>;
}
