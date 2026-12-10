import { ImageProcessingError, prepareUploadFile } from "@/lib/image";
import { UPLOAD_RULES, type UploadPurpose } from "@/lib/schemas/upload";

export type UploadClientErrorCode =
  "INVALID_TYPE" | "TOO_LARGE" | "UNSUPPORTED_HEIC" | "RATE_LIMITED" | "UPLOAD_FAILED";

export class ClientUploadError extends Error {
  constructor(public readonly code: UploadClientErrorCode) {
    super(code);
  }
}

interface PresignPayload {
  url: string;
  fields: Record<string, string>;
  key: string;
  expiresIn: number;
}

function postFormWithProgress(
  url: string,
  formData: FormData,
  onProgress?: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);

    xhr.upload.onprogress = (event) => {
      if (!onProgress) return;
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new ClientUploadError("UPLOAD_FAILED"));
      }
    };

    xhr.onerror = () => reject(new ClientUploadError("UPLOAD_FAILED"));
    xhr.onabort = () => reject(new ClientUploadError("UPLOAD_FAILED"));
    xhr.send(formData);
  });
}

function mapImageError(error: ImageProcessingError): ClientUploadError {
  switch (error.code) {
    case "invalidFile":
      return new ClientUploadError("INVALID_TYPE");
    case "tooLarge":
      return new ClientUploadError("TOO_LARGE");
    case "unsupportedHeic":
      return new ClientUploadError("UNSUPPORTED_HEIC");
    default:
      return new ClientUploadError("UPLOAD_FAILED");
  }
}

export async function uploadFileToS3(params: {
  file: File;
  purpose: UploadPurpose;
  onProgress?: (percent: number) => void;
  maxRetries?: number;
}): Promise<string> {
  const { file, purpose, onProgress, maxRetries = 2 } = params;
  const rule = UPLOAD_RULES[purpose];

  let preparedFile: File;
  try {
    preparedFile = await prepareUploadFile(file, purpose);
  } catch (error) {
    if (error instanceof ImageProcessingError) {
      throw mapImageError(error);
    }
    throw new ClientUploadError("UPLOAD_FAILED");
  }

  if (!(rule.allowedTypes as readonly string[]).includes(preparedFile.type)) {
    throw new ClientUploadError("INVALID_TYPE");
  }
  if (preparedFile.size <= 0 || preparedFile.size > rule.maxSize) {
    throw new ClientUploadError("TOO_LARGE");
  }

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      onProgress?.(0);
      const presignRes = await fetch("/api/uploads/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purpose,
          contentType: preparedFile.type,
          size: preparedFile.size,
        }),
      });

      if (presignRes.status === 429) {
        throw new ClientUploadError("RATE_LIMITED");
      }
      if (!presignRes.ok) {
        throw new ClientUploadError("UPLOAD_FAILED");
      }

      const json = (await presignRes.json()) as { data?: PresignPayload };
      const presign = json.data;
      if (!presign?.url || !presign.fields || !presign.key) {
        throw new ClientUploadError("UPLOAD_FAILED");
      }

      const formData = new FormData();
      Object.entries(presign.fields).forEach(([fieldKey, fieldValue]) => {
        formData.append(fieldKey, fieldValue);
      });
      // S3 requires the file field to be the last entry in the multipart form.
      formData.append("file", preparedFile);

      await postFormWithProgress(presign.url, formData, onProgress);
      return presign.key;
    } catch (error) {
      lastError = error;
      if (
        error instanceof ClientUploadError &&
        (error.code === "INVALID_TYPE" ||
          error.code === "TOO_LARGE" ||
          error.code === "UNSUPPORTED_HEIC" ||
          error.code === "RATE_LIMITED")
      ) {
        throw error;
      }
      if (attempt === maxRetries) break;
    }
  }

  if (lastError instanceof ClientUploadError) throw lastError;
  throw new ClientUploadError("UPLOAD_FAILED");
}
