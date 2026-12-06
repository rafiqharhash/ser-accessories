import { GetObjectCommand, HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  isValidS3KeyForPurpose,
  MIME_TO_EXT,
  UPLOAD_RULES,
  type UploadPurpose,
} from "@/lib/schemas/upload";

const globalForS3 = globalThis as typeof globalThis & {
  _s3Client?: S3Client;
};

function getS3Config(): { region: string; bucket: string } {
  const region = process.env.AWS_REGION?.trim();
  const bucket = process.env.S3_BUCKET?.trim();

  if (!region || !bucket) {
    throw new Error("AWS_REGION and S3_BUCKET must be configured.");
  }

  return { region, bucket };
}

function getS3Client(): S3Client {
  if (globalForS3._s3Client) return globalForS3._s3Client;

  const { region } = getS3Config();
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY?.trim();

  // Only pass explicit credentials in local dev when both keys are provided;
  // in production omit `credentials` so the SDK uses the IAM role / default chain.
  const client = new S3Client({
    region,
    ...(accessKeyId && secretAccessKey
      ? { credentials: { accessKeyId, secretAccessKey } }
      : {}),
  });

  globalForS3._s3Client = client;
  return client;
}

function generateS3Key(purpose: UploadPurpose, contentType: string): string {
  const rule = UPLOAD_RULES[purpose];
  const ext = MIME_TO_EXT[contentType];
  if (!ext) {
    throw new Error(`Unsupported content type: ${contentType}`);
  }

  const now = new Date();
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${rule.prefix}/${yyyy}/${mm}/${crypto.randomUUID()}.${ext}`;
}

export async function createUploadPresignedPost(params: {
  purpose: UploadPurpose;
  contentType: string;
}): Promise<{
  url: string;
  fields: Record<string, string>;
  key: string;
  expiresIn: number;
}> {
  const { bucket } = getS3Config();
  const client = getS3Client();
  const rule = UPLOAD_RULES[params.purpose];
  const key = generateS3Key(params.purpose, params.contentType);
  const expiresIn = 300;

  const { url, fields } = await createPresignedPost(client, {
    Bucket: bucket,
    Key: key,
    Expires: expiresIn,
    Fields: {
      "Content-Type": params.contentType,
    },
    Conditions: [
      ["content-length-range", 1, rule.maxSize],
      ["eq", "$Content-Type", params.contentType],
      ["eq", "$key", key],
    ],
  });

  return { url, fields, key, expiresIn };
}

export async function verifyS3Object(
  key: string,
  purpose: UploadPurpose,
): Promise<
  { ok: true } | { ok: false; reason: "INVALID_KEY" | "MISSING" | "INVALID_META" }
> {
  if (!isValidS3KeyForPurpose(key, purpose)) {
    return { ok: false, reason: "INVALID_KEY" };
  }

  const { bucket } = getS3Config();
  const client = getS3Client();
  const rule = UPLOAD_RULES[purpose];

  try {
    const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    const size = head.ContentLength ?? 0;
    const rawType = head.ContentType?.split(";")[0]?.trim().toLowerCase() ?? "";

    if (
      size <= 0 ||
      size > rule.maxSize ||
      !(rule.allowedTypes as readonly string[]).includes(rawType)
    ) {
      return { ok: false, reason: "INVALID_META" };
    }

    return { ok: true };
  } catch {
    return { ok: false, reason: "MISSING" };
  }
}

/**
 * Generates a short-lived presigned GET URL for private objects
 * (used by the admin dashboard in Phase 5).
 */
export async function getPresignedDownloadUrl(
  key: string,
  expiresInSeconds = 300,
  options?: { downloadFilename?: string },
): Promise<string> {
  const { bucket } = getS3Config();
  const client = getS3Client();

  const safeName = options?.downloadFilename
    ?.replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);

  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ...(safeName
        ? { ResponseContentDisposition: `attachment; filename="${safeName}"` }
        : {}),
    }),
    {
      expiresIn: expiresInSeconds,
    },
  );
}
