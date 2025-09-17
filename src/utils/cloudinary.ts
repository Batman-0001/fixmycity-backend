import { v2 as cloudinary } from 'cloudinary';

// CLOUDINARY_URL format: cloudinary://<api_key>:<api_secret>@<cloud_name>
// Ensure this is set in your .env. We only configure if present so code can fall back gracefully.
if (process.env.CLOUDINARY_URL) {
  cloudinary.config({ secure: true });
} else {
  console.error('CLOUDINARY_URL not set. Image upload routes will return 500.');
}

export function isCloudinaryEnabled() {
  return !!process.env.CLOUDINARY_URL;
}

export async function uploadToCloudinary(filePath: string) {
  if (!process.env.CLOUDINARY_URL) throw new Error('Cloudinary not configured');
  return cloudinary.uploader.upload(filePath, { folder: 'issues', resource_type: 'auto' });
}

export async function deleteFromCloudinary(publicId: string) {
  if (!process.env.CLOUDINARY_URL) return;
  try {
    return await cloudinary.uploader.destroy(publicId, { invalidate: true });
  } catch (e) {
    console.error('Failed to delete Cloudinary asset', publicId, e);
  }
}
