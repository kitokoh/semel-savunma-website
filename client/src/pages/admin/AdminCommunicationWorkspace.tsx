import { useSearch } from "wouter";
import { AdminShell } from "./AdminDashboard";
import { CommunicationWorkspaceNav, WORKSPACE_TABS, type WorkspaceTab } from "./CommunicationWorkspaceNav";
import AdminMailbox from "./AdminMailbox";
import AdminEmails from "./AdminEmails";
import AdminCommunication from "./AdminCommunication";
import AdminMessages from "./AdminMessages";
import CommunicationSupports from "./CommunicationSupports";

/** Un seul menu « Communication », six onglets pilotés par `?tab=`. */
export function resolveWorkspaceTab(search: string): WorkspaceTab {
  const tab = new URLSearchParams(search).get("tab");
  return WORKSPACE_TABS.includes(tab as WorkspaceTab) ? (tab as WorkspaceTab) : "mailbox";
}

export default function AdminCommunicationWorkspace() {
  const tab = resolveWorkspaceTab(useSearch());
  return <AdminShell>
    <CommunicationWorkspaceNav active={tab} />
    {(tab === "mailbox" || tab === "contacts") && <AdminMailbox embedded />}
    {tab === "templates" && <AdminEmails embedded />}
    {tab === "workflow" && <AdminCommunication embedded />}
    {tab === "channels" && <AdminMessages embedded />}
    {tab === "supports" && <CommunicationSupports />}
  </AdminShell>;
}
