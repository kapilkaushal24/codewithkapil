import { robots } from "@/server/feeds";

export const dynamic = "force-dynamic";
export const GET = (req: Request) => robots(req);
