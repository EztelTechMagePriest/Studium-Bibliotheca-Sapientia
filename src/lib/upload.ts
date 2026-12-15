import { api } from '@/lib/api';

// The same limits as the storage buckets (Phase 6 migration), checked before anything is sent.
export const fileKinds = {
  video: {
    maxBytes: 52_428_800,
    types: ['video/mp4', 'video/webm'],
    label: 'MP4 or WebM, up to 50 MB',
  },
  document: {
    maxBytes: 10_485_760,
    types: [
      'application/pdf',
      'image/png',
      'image/jpeg',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    label: 'PDF, PNG, JPG or DOCX, up to 10 MB',
  },
  cover: {
    maxBytes: 2_097_152,
    types: ['image/png', 'image/jpeg', 'image/webp'],
    label: 'PNG, JPG or WebP, up to 2 MB',
  },
};

export type FileKind = keyof typeof fileKinds;

/** A message for a file that will be refused, or null if it can be uploaded. */
export function checkFile(file: File, kind: FileKind): string | null {
  const rules = fileKinds[kind];
  if (!rules.types.includes(file.type))
    return `This file type is not accepted. Use ${rules.label}.`;
  if (file.size > rules.maxBytes) {
    return kind === 'video'
      ? 'This video is over 50 MB. Add it as a YouTube link instead.'
      : `This file is too large. Use ${rules.label}.`;
  }
  return null;
}

/**
 * Asks the API for a signed upload URL, then sends the file straight to Storage with a plain PUT
 * that reports progress (ADR-9). Returns the stored path to save on the item.
 */
export async function uploadFile(
  uploadUrlPath: string,
  file: File,
  onProgress: (fraction: number) => void,
): Promise<string> {
  const { signedUrl, path } = await api<{ signedUrl: string; path: string }>(uploadUrlPath, {
    method: 'POST',
    body: { fileName: file.name, contentType: file.type, size: file.size },
  });
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', signedUrl);
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error('The upload was refused. Check the file and try again.'));
    xhr.onerror = () =>
      reject(new Error('The upload stopped. Check your connection and try again.'));
    xhr.send(file);
  });
  onProgress(1);
  return path;
}
