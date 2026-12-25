// Decides whether a stored image can be deleted. `isReferenced` and `destroy` are injected.
export function publicIdFromUrl(url, cloudName) {
  try {
    const { hostname, pathname } = new URL(url);
    const [, cloud, type, delivery, ...rest] = pathname.split("/");
    if (hostname !== "res.cloudinary.com" || !cloudName || cloud !== cloudName || type !== "image" || delivery !== "upload") return "";
    const version = rest.findIndex((part) => /^v\d+$/.test(part));
    return decodeURIComponent(rest.slice(version + 1).join("/").replace(/\.[a-z0-9]+$/i, ""));
  } catch {
    return "";
  }
}

// Returns a warning for the admin, or "" when there is nothing to report.
export async function cleanupAsset(url, { cloudName, isReferenced, destroy }) {
  const publicId = publicIdFromUrl(url, cloudName);
  if (!publicId) return "";
  try {
    if (await isReferenced(publicId)) return "";
    const { result } = await destroy(publicId);
    // "not found" means it is already gone.
    if (result === "ok" || result === "not found") return "";
    throw new Error(result);
  } catch (error) {
    return `Saved, but the old image could not be deleted from storage (${publicId}): ${error.message}`;
  }
}
