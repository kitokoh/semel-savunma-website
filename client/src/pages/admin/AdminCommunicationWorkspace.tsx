import { useSearch } from "wouter";
import { AdminShell } from "./AdminDashboard";
import { CommunicationWorkspaceNav, resolveWorkspaceTab } from "./CommunicationWorkspaceNav";
import AdminMailbox from "./AdminMailbox";
import AdminEmails from "./AdminEmails";
import AdminCommunication from "./AdminCommunication";
import AdminMessages from "./AdminMessages";
import CommunicationSupports from "./CommunicationSupports";

/** Un seul menu « Communication », six onglets pilotés par `?tab=`. */
export default function AdminCommunicationWorkspace() {
  const search = useSearch();
  const tab = resolveWorkspaceTab(search);
  return <AdminShell>
    <CommunicationWorkspaceNav active={tab} />
    {(tab === "mailbox" || tab === "contacts") && <AdminMailbox embedded />}
    {tab === "templates" && <AdminEmails embedded />}
    {tab === "workflow" && <AdminCommunication key={search} embedded />}
    {tab === "channels" && <AdminMessages key={search} embedded />}
    {tab === "supports" && <CommunicationSupports />}
  </AdminShell>;
}
