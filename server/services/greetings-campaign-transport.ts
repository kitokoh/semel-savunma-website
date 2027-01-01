import { localReady, submitLocal } from "./vds-mail";
import { renderGreetingsMessage, type GreetingsLocale, type GreetingsMessage, type GreetingsSender } from "@shared/greetings-campaign";

/**
 * Transport des campagnes de vœux.
 *
 * Un seul chemin existe : la boîte de capture locale (SMTP loopback) déjà
 * utilisée par les tests de messagerie du dépôt. Aucun client HTTP, aucune
 * clé, aucun appel à un fournisseur externe : la fonction refuse de partir
 * si la capture locale n'est pas configurée, et le reste du code n'a pas
 * d'autre porte de sortie.
 *
 * Le transport local existant (`vds-mail`) signe ses messages avec l'identité
 * de service du dépôt ; l'expéditeur choisi dans la campagne est contrôlé
 * (domaine Semel) et n'ajoute jamais d'en-tête arbitraire.
 */

export type GreetingsTransportMessage = {
  sender: GreetingsSender;
  to: string;
  locale: GreetingsLocale;
  message: GreetingsMessage;
};

export type GreetingsTransportOutcome =
  | { sent: true; id: string }
  | { sent: false; reason: "not_configured" | "provider_error" };

export type GreetingsTransport = (message: GreetingsTransportMessage) => Promise<GreetingsTransportOutcome>;

/** Remise réelle, limitée à la capture locale. */
export const captureGreetingsTransport: GreetingsTransport = async (input) => {
  if (!localReady()) return { sent: false, reason: "not_configured" };
  const rendered = renderGreetingsMessage(input.locale, input.message);
  try {
    const id = await submitLocal({
      to: [input.to],
      subject: rendered.subject,
      html: rendered.html,
    });
    return { sent: true, id };
  } catch {
    return { sent: false, reason: "provider_error" };
  }
};
