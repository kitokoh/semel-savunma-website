import { Redirect, useLocation, useSearch } from "wouter";
import { legacyCommunicationHref } from "./CommunicationWorkspaceNav";

/** Garde vivantes les anciennes URL de la communication (favoris, liens entrants). */
export default function CommunicationLegacyRedirect() {
  const [location] = useLocation();
  const search = useSearch();
  return <Redirect to={legacyCommunicationHref(location, search)} replace />;
}
