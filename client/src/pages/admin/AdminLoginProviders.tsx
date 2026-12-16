import { useEffect } from "react";
import { useLocation } from "wouter";

// Les modes de connexion (fournisseurs OAuth) sont désormais un onglet de la
// page Intégrations. Cette page ne garde que l'ancienne adresse
// /admin/connexions : elle redirige, sans dupliquer le formulaire.
export default function AdminLoginProviders() {
  const [, navigate] = useLocation();

  useEffect(() => {
    navigate("/admin/integrations", { replace: true });
  }, [navigate]);

  return null;
}
