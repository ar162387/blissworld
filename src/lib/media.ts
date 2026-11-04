import { api } from "./remote";
// Local demo adapter is retained for offline previews; connected owners use signed Cloudinary uploads.
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("blissworld.media", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("images");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new Error("Image storage could not be opened."));
  });
}
export async function putMedia(
  blob: Blob,
  id = `media:${crypto.randomUUID()}`,
): Promise<string> {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("images", "readwrite");
      tx.objectStore("images").put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(
          new Error(
            "Image could not be saved. Check available browser storage.",
          ),
        );
      tx.onabort = () => reject(new Error("Image storage was interrupted."));
    });
    return id;
  } finally {
    db.close();
  }
}
export async function allMedia(): Promise<Record<string, Blob>> {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("images");
      const result: Record<string, Blob> = {};
      const req = tx.objectStore("images").openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          result[String(cursor.key)] = cursor.value;
          cursor.continue();
        } else resolve(result);
      };
      req.onerror = () =>
        reject(new Error("Saved images could not be loaded."));
    });
  } finally {
    db.close();
  }
}
export async function uploadPhoto(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Choose JPG, PNG, or WebP images.");
  if (file.size > 15 * 1024 * 1024)
    throw new Error("Choose images smaller than 15 MB.");
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
  canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) =>
        b ? resolve(b) : reject(new Error("Image could not be resized.")),
      "image/webp",
      0.85,
    ),
  );
  const { useCommerce } = await import("./demo-store");
  if (useCommerce.getState().connected) {
    const signed = await api("/api/media/sign", { method: "POST" });
    const form = new FormData();
    form.set("file", blob, "image.webp");
    for (const [key, value] of Object.entries(signed.params))
      form.set(key, String(value));
    form.set("api_key", signed.apiKey);
    form.set("signature", signed.signature);
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${signed.cloud}/image/upload`,
      { method: "POST", body: form },
    );
    if (!response.ok) throw new Error("Image upload failed. Try again.");
    const asset = await response.json();
    return api("/api/media/complete", {
      method: "POST",
      body: JSON.stringify({ publicId: asset.public_id }),
    });
  }
  return { id: await putMedia(blob), url: URL.createObjectURL(blob) };
}
export function blobData(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Image could not be exported."));
    r.readAsDataURL(blob);
  });
}
