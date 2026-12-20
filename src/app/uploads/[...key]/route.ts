import { onLiveData } from "@/server/db";
import { getSettings } from "@/server/site";
import { contentType, readUpload } from "@/server/storage";
import { baseUrl } from "@/server/util";

// Serves files uploaded in the admin media library (Netlify Blobs in production, .data/uploads locally).
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: RouteContext<"/uploads/[...key]">) {
  const key = (await params).key.join("/");
  if (key.includes("..")) return new Response("Not found", { status: 404 });
  const data = await readUpload(key);
  if (!data) {
    // local development on the live database: the file itself is on the live site
    const live = onLiveData() ? baseUrl((await getSettings()).siteUrl) : "";
    if (live.startsWith("https://")) return Response.redirect(`${live}/uploads/${key}`, 307);
    return new Response("Not found", { status: 404 });
  }
  return new Response(data, {
    headers: {
      "content-type": contentType(key),
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      // uploaded SVGs must not run scripts on this site
      "content-security-policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
