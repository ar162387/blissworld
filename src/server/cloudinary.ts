import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { supabase } from "./supabase";
const cloud = "bvtfk8xc";
export function signature(params: Record<string, string | number>) {
  return createHash("sha1")
    .update(
      Object.entries(params)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k}=${v}`)
        .join("&") + process.env.CLOUDINARY_API_SECRET,
    )
    .digest("hex");
}
export function uploadSignature() {
  const params = {
    timestamp: Math.floor(Date.now() / 1000),
    public_id: `marvdeluxe/uploads/${randomUUID()}`,
    format: "webp",
    transformation: "c_limit,h_1600,w_1600,q_auto:good",
    overwrite: "false",
    allowed_formats: "jpg,png,webp",
  };
  return {
    cloud,
    apiKey: process.env.CLOUDINARY_API_KEY,
    params,
    signature: signature(params),
  };
}
export async function cloudRequest(path: string) {
  const r = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/${path}`, {
    headers: {
      Authorization: `Basic ${Buffer.from(`${process.env.CLOUDINARY_API_KEY}:${process.env.CLOUDINARY_API_SECRET}`).toString("base64")}`,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw new Error("Cloudinary image verification failed.");
  return r.json();
}
export async function registerImage(publicId: string) {
  if (!/^marvdeluxe\/uploads\/[a-f0-9-]+$/.test(publicId))
    throw new Error("Invalid image identifier.");
  const asset = await cloudRequest(
    `resources/image/upload/${encodeURIComponent(publicId)}`,
  );
  if (
    !["webp", "jpg", "png"].includes(asset.format) ||
    asset.resource_type !== "image"
  )
    throw new Error("Invalid image format.");
  const url = `https://res.cloudinary.com/${cloud}/image/upload/f_auto,q_auto,c_limit,w_1600/v${asset.version}/${publicId}.${asset.format}`;
  await supabase("/rest/v1/md_media?on_conflict=public_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ id: asset.asset_id, public_id: publicId, url }),
  });
  return { id: url, url };
}
export async function cleanupPending() {
  const jobs = await supabase(
    "/rest/v1/md_outbox?kind=eq.media.delete&processed_at=is.null&select=id,payload,attempts&order=created_at.asc&limit=5",
  );
  if (!jobs.length) return;
  const snapshot = await supabase("/rest/v1/rpc/md_snapshot", {
    method: "POST",
    body: JSON.stringify({ include_private: true }),
  });
  const current = JSON.stringify(snapshot.data.catalogue);
  for (const job of jobs) {
    try {
      if (!current.includes(job.payload.url)) {
        const params = {
          public_id: job.payload.public_id,
          timestamp: Math.floor(Date.now() / 1000),
          invalidate: "true",
        };
        const form = new URLSearchParams({
          ...params,
          timestamp: String(params.timestamp),
          signature: signature(params),
          api_key: process.env.CLOUDINARY_API_KEY!,
        });
        const r = await fetch(
          `https://api.cloudinary.com/v1_1/${cloud}/image/destroy`,
          { method: "POST", body: form, signal: AbortSignal.timeout(20000) },
        );
        if (!r.ok) throw new Error("Cloudinary removal failed.");
        await supabase(
          `/rest/v1/md_media?id=eq.${encodeURIComponent(job.payload.id)}`,
          { method: "DELETE" },
        );
      }
      await supabase(`/rest/v1/md_outbox?id=eq.${job.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          processed_at: new Date().toISOString(),
          attempts: job.attempts + 1,
          last_error: null,
        }),
      });
    } catch {
      await supabase(`/rest/v1/md_outbox?id=eq.${job.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          attempts: job.attempts + 1,
          last_error: "Cloudinary removal will be retried.",
        }),
      });
    }
  }
}
