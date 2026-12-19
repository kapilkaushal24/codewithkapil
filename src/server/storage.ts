import "server-only";
import { randomBytes } from "node:crypto";
import { slugify } from "./util";

/**
 * Uploaded files. On Netlify they go to Netlify Blobs (a free key-value file store that comes with every site);
 * locally they are saved in .data/uploads. Files are served at /uploads/<key>.
 */

const IMAGE = ["png", "jpg", "jpeg", "gif", "webp", "svg", "avif"];
export const UPLOAD_EXTENSIONS = [...IMAGE, "pdf", "zip", "mp4", "webm"];
/** Netlify Functions accept request bodies up to about 6 MB. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const TYPES: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml", avif: "image/avif",
  pdf: "application/pdf", zip: "application/zip", mp4: "video/mp4", webm: "video/webm",
};

export const isImage = (name: string) => IMAGE.includes(ext(name));
const ext = (name: string) => (name.split(".").pop() ?? "").toLowerCase();

interface Store {
  set(key: string, data: ArrayBuffer): Promise<void>;
  get(key: string): Promise<ArrayBuffer | null>;
  delete(key: string): Promise<void>;
}

let store: Promise<Store> | undefined;

async function blobs(): Promise<Store | null> {
  if (!process.env.NETLIFY && !process.env.NETLIFY_BLOBS_CONTEXT && !process.env.AWS_LAMBDA_FUNCTION_NAME) return null;
  const { getStore } = await import("@netlify/blobs");
  const s = getStore({ name: "uploads", consistency: "strong" });
  return {
    set: async (key, data) => { await s.set(key, data); },
    get: async (key) => (await s.get(key, { type: "arrayBuffer" })) ?? null,
    delete: async (key) => { await s.delete(key); },
  };
}

async function disk(): Promise<Store> {
  const fs = await import("node:fs/promises");
  const path = await import("node:path");
  const root = path.resolve(".data/uploads");
  const file = (key: string) => {
    const full = path.resolve(root, key);
    if (!full.startsWith(root + path.sep)) throw new Error("Bad key");
    return full;
  };
  return {
    set: async (key, data) => { await fs.mkdir(path.dirname(file(key)), { recursive: true }); await fs.writeFile(file(key), Buffer.from(data)); },
    get: async (key) => { try { const b = await fs.readFile(file(key)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; } catch { return null; } },
    delete: async (key) => { await fs.rm(file(key), { force: true }); },
  };
}

const getStoreImpl = () => (store ??= blobs().then((b) => b ?? disk()));

export function contentType(key: string) {
  return TYPES[ext(key)] ?? "application/octet-stream";
}

/** Saves a file and returns its key, e.g. 2026-12/my-diagram-3fa2c1.png */
export async function saveUpload(file: File) {
  const e = ext(file.name);
  if (!UPLOAD_EXTENSIONS.includes(e)) throw new Error("File type not allowed.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("File is larger than 4 MB.");
  const month = new Date().toISOString().slice(0, 7);
  const base = slugify(file.name.replace(/\.[^.]+$/, "")) || "file";
  const key = `${month}/${base}-${randomBytes(3).toString("hex")}.${e}`;
  await (await getStoreImpl()).set(key, await file.arrayBuffer());
  return key;
}

export const readUpload = async (key: string) => (await getStoreImpl()).get(key);
export const deleteUpload = async (key: string) => (await getStoreImpl()).delete(key);
