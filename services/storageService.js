import { Platform } from 'react-native';
import { auth } from '../config/firebase';

const CLOUDINARY_BACKEND_URL =
  process.env.EXPO_PUBLIC_CLOUDINARY_BACKEND_URL ||
  process.env.EXPO_PUBLIC_RENDER_BACKEND_URL ||
  '';

/**
 * Request a short-lived signed upload payload from the trusted backend
 * (never exposes Cloudinary API secret in frontend code) and upload as `authenticated`.
 */
export async function uploadVisitorImage(localUri, folderPath, onProgress) {
  if (!localUri || !folderPath) {
    return { success: false, error: 'Missing image URI or folder path' };
  }

  if (!CLOUDINARY_BACKEND_URL) {
    return {
      success: false,
      notConfigured: true,
      error:
        'Private Cloudinary upload backend (EXPO_PUBLIC_CLOUDINARY_BACKEND_URL) is not configured. Images are not uploaded publicly.',
    };
  }

  try {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      return { success: false, error: 'Authentication required to upload visitor media' };
    }

    const idToken = await currentUser.getIdToken();
    if (onProgress) onProgress(15);

    const signRes = await fetch(`${CLOUDINARY_BACKEND_URL.replace(/\/$/, '')}/signVisitorUpload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ folder: folderPath }),
    });

    if (!signRes.ok) {
      const errBody = await signRes.text();
      return { success: false, error: errBody || 'Failed to obtain Cloudinary upload signature' };
    }

    const { cloudName, apiKey, timestamp, signature, folder, type } = await signRes.json();
    if (onProgress) onProgress(45);

    const formData = new FormData();
    const fileName = `visitor_${Date.now()}.jpg`;

    if (Platform.OS === 'web') {
      const fileResponse = await fetch(localUri);
      const blob = await fileResponse.blob();
      formData.append('file', blob, fileName);
      formData.append('api_key', apiKey);
      formData.append('timestamp', String(timestamp));
      formData.append('signature', signature);
      formData.append('folder', folder);
      formData.append('type', type || 'authenticated');

      const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: 'POST',
        body: formData,
      });

      const uploadJson = await uploadRes.json();
      if (!uploadRes.ok || !uploadJson.public_id) {
        return {
          success: false,
          error: uploadJson?.error?.message || 'Cloudinary upload failed',
        };
      }

      if (onProgress) onProgress(100);

      return {
        success: true,
        storagePath: uploadJson.public_id,
        assetType: uploadJson.type || 'authenticated',
        version: uploadJson.version || null,
      };
    }

    // Native (Android/iOS): use XMLHttpRequest so React Native's native Networking handles { uri, type, name }
    // instead of Expo SDK 58's WinterCG fetch FormData converter (which rejects `{ uri }` parts).
    formData.append('file', {
      uri: localUri,
      type: 'image/jpeg',
      name: fileName,
    });
    formData.append('api_key', apiKey);
    formData.append('timestamp', String(timestamp));
    formData.append('signature', signature);
    formData.append('folder', folder);
    formData.append('type', type || 'authenticated');

    const uploadJson = await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`);

      if (xhr.upload && onProgress) {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && event.total > 0) {
            const pct = 45 + Math.round((event.loaded / event.total) * 55);
            onProgress(Math.min(100, pct));
          }
        };
      }

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300 && parsed.public_id) {
            resolve(parsed);
          } else {
            reject(new Error(parsed?.error?.message || `Cloudinary upload failed (${xhr.status})`));
          }
        } catch (_parseErr) {
          reject(new Error('Invalid response from Cloudinary'));
        }
      };

      xhr.onerror = () => reject(new Error('Network error during Cloudinary upload'));
      xhr.send(formData);
    });

    if (onProgress) onProgress(100);

    return {
      success: true,
      storagePath: uploadJson.public_id,
      assetType: uploadJson.type || 'authenticated',
      version: uploadJson.version || null,
    };
  } catch (error) {
    console.error('Error uploading image via Cloudinary backend:', error);
    return { success: false, error: error?.message || 'Image upload failed' };
  }
}

/**
 * Request a short-lived signed delivery URL from the trusted backend
 * for an authenticated Cloudinary asset. Never exposes permanent public URLs.
 */
export async function getAuthorizedImageUrl(publicId, visitorId = '') {
  if (!publicId || !CLOUDINARY_BACKEND_URL) return null;

  try {
    const currentUser = auth.currentUser;
    if (!currentUser) return null;

    const idToken = await currentUser.getIdToken();
    const res = await fetch(`${CLOUDINARY_BACKEND_URL.replace(/\/$/, '')}/getVisitorMediaUrl`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ publicId, visitorId }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    return data?.signedUrl || null;
  } catch (error) {
    console.error('Error fetching signed Cloudinary URL:', error);
    return null;
  }
}
