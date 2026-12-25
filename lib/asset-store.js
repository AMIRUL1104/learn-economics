import { col } from "./db";
import { esc } from "./util";
import { deleteImage } from "./cloudinary";
import { cleanupAsset } from "./asset-cleanup.mjs";

export const removeUnusedAsset = (url) => cleanupAsset(url, {
  cloudName: process.env.CLOUDINARY_CLOUD_NAME,
  destroy: deleteImage,
  async isReferenced(publicId) {
    const pattern = new RegExp(`/${esc(publicId)}(\\.[a-z0-9]+)?$`, "i");
    for (const [name, field] of [["subjects", "imageUrl"], ["teachers", "photoUrl"], ["classes", "infographicUrls"]]) {
      if (await (await col(name)).findOne({ [field]: pattern })) return true;
    }
    return false;
  },
});
