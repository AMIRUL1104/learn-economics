import { v2 as cloudinary } from "cloudinary";

function client() {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    throw new Error("Cloudinary credentials are missing.");
  }
  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });
  return cloudinary;
}

export function sign(folder) {
  const timestamp = Math.floor(Date.now() / 1000);
  const cld = client();
  const signature = cld.utils.api_sign_request({ folder, timestamp }, process.env.CLOUDINARY_API_SECRET);
  return {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    timestamp,
    signature,
    folder,
  };
}

export function uploadAuthenticatedPdf(buffer, publicId) {
  return new Promise((resolve, reject) => {
    const stream = client().uploader.upload_stream({
      resource_type: "image",
      type: "authenticated",
      folder: "learn/pending-notes",
      public_id: publicId,
      overwrite: false,
    }, (error, result) => {
      if (error) reject(error);
      else resolve(result);
    });
    stream.end(buffer);
  });
}

export function authenticatedPdfUrl({ publicId, version, format = "pdf" }) {
  return client().url(publicId, {
    resource_type: "image",
    type: "authenticated",
    sign_url: true,
    secure: true,
    version,
    format,
  });
}

export function deleteAuthenticatedPdf(publicId) {
  return client().uploader.destroy(publicId, {
    resource_type: "image",
    type: "authenticated",
    invalidate: true,
  });
}

export const isCloudUrl = (value) => {
  if (typeof value !== "string" || !process.env.CLOUDINARY_CLOUD_NAME) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:"
      && url.hostname === "res.cloudinary.com"
      && url.pathname.startsWith(`/${process.env.CLOUDINARY_CLOUD_NAME}/`);
  } catch {
    return false;
  }
};

export function deleteImage(publicId) {
  return client().uploader.destroy(publicId, { resource_type: "image", invalidate: true });
}
