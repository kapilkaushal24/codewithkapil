import { handle } from "@/server/router";

// The whole Node.js API (public data, forms, sign-in and the admin panel) behind /api/*.
export const dynamic = "force-dynamic";

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;
