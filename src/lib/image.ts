"use client";

import type { VerificationStatus } from "./types";
import { ApiError } from "./api/errors";
import { uploadFile } from "./api/client";

// Photos are shrunk in the browser before upload: phone cameras produce
// 4-12MB files, the API takes up to 5MB, and buyers on mobile data don't
// need more than ~1080px. Redrawing through a canvas also drops the photo's
// metadata, including the GPS position phones embed.

const PHOTO_EDGE = 1080;
const DOCUMENT_EDGE = 2000; // ID documents need their small print legible
const QUALITY = 0.82;

async function downscale(file: File, maxEdge: number): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't read that image");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
  if (!blob) throw new Error("Couldn't read that image");
  return blob;
}

/** Shrinks and uploads a listing or product photo; returns the path to store in `images`. */
export async function uploadPhoto(file: File): Promise<string> {
  const { path } = await uploadFile(await downscale(file, PHOTO_EDGE), "photo.jpg");
  return path;
}

/**
 * Sends an ID document (photo or PDF) or a selfie straight to private storage.
 * There's no public copy and no URL: only moderators can open it, through the API.
 */
export async function uploadVerificationFile(kind: "id-document" | "selfie", file: File): Promise<VerificationStatus> {
  const body = file.type === "application/pdf" ? file : await downscale(file, DOCUMENT_EDGE);
  const form = new FormData();
  form.append("file", body, file.type === "application/pdf" ? "document.pdf" : "document.jpg");
  const res = await fetch(`/api/me/verification/${kind}`, { method: "POST", body: form });
  if (!res.ok) throw await ApiError.from(res);
  return (await res.json()) as VerificationStatus;
}
