import { Redirect } from "wouter";

/**
 * Legacy template route. The app's authenticated home is the client portal
 * (`/hesabim`), so this path simply forwards there.
 */
export default function Dashboard() {
  return <Redirect to="/hesabim" />;
}
