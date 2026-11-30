import { getSupabaseAdmin } from "./supabase";
import type { DocumentRecord } from "./types";

/**
 * Converts private Supabase Storage paths (`<case_id>/<filename>`) in `documents.image_url`
 * into short-lived signed URLs for server-rendered or API-fetched case views.
 */
export async function withSignedDocumentUrls(
  docs: DocumentRecord[]
): Promise<DocumentRecord[]> {
  if (docs.length === 0) return docs;

  const hasSecretKey = Boolean(
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  if (!hasSecretKey) return docs;

  const admin = getSupabaseAdmin();

  return Promise.all(
    docs.map(async (doc) => {
      if (!doc.image_url || doc.image_url.startsWith("http")) {
        return doc;
      }

      const { data, error } = await admin.storage
        .from("documents")
        .createSignedUrl(doc.image_url, 3600);

      if (error || !data?.signedUrl) {
        return doc;
      }

      return { ...doc, image_url: data.signedUrl };
    })
  );
}
