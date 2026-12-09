import { useMutation } from '@tanstack/react-query';
import { uploadImage } from '../upload-image';

export function useUpload() {
  return useMutation({
    mutationFn: async (file: File) => ({ url: await uploadImage(file) }),
  });
}
