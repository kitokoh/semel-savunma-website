// Read only a service-account file. Never render or log the underlying JSON.
export async function readFirebaseCredential(file: Pick<File, "size" | "text">): Promise<string | null> {
  if (file.size < 1 || file.size > 8000) return null;
  try {
    const raw = (await file.text()).trim();
    const key = JSON.parse(raw);
    if (key?.type !== "service_account" || typeof key.project_id !== "string" ||
        !key.project_id.trim() || typeof key.client_email !== "string" ||
        !key.client_email.endsWith(".iam.gserviceaccount.com") ||
        typeof key.private_key !== "string" ||
        !/^-----BEGIN PRIVATE KEY-----\s+[A-Za-z0-9+/=\s]+-----END PRIVATE KEY-----\s*$/.test(key.private_key)) {
      return null;
    }
    return raw;
  } catch {
    return null;
  }
}
