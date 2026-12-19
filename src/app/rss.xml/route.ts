import { rss } from "@/server/feeds";

export const dynamic = "force-dynamic";
export const GET = (req: Request) => rss(req);
