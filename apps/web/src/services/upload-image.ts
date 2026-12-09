import api from './api';

type UploadResponse = {
  data?: { url?: string };
  url?: string;
};

export async function uploadImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await api.post<UploadResponse>('/uploads', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  const imagePath = response.data.data?.url ?? response.data.url;
  const apiBaseUrl = api.defaults.baseURL;

  if (!imagePath) {
    throw new Error('The upload API did not return an image URL.');
  }
  if (!apiBaseUrl) {
    throw new Error('The API base URL is not configured.');
  }

  return new URL(imagePath, apiBaseUrl).toString();
}
