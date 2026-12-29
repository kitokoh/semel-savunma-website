import { Redirect, useLocation, useSearch } from "wouter";
import { adminLegacyRedirect } from "./AdminDashboard";

/**
 * Garde vivantes les anciennes adresses de l'administration (#179).
 * Une adresse retirée du menu mène à la page qui la remplace ; une adresse
 * inconnue n'est pas redirigée (évite toute boucle).
 */
export default function AdminLegacyRedirect() {
  const [location] = useLocation();
  const search = useSearch();
  const target = adminLegacyRedirect(location + "?" + search);
  if (!target) return null;
  return <Redirect to={target} replace />;
}
