import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

/** Private, conditional writes. Never hand out an unverified object URL. */
export interface PackStore {
  putOnce(key: string, pdf: Buffer): Promise<void>;
  read(key: string): Promise<Buffer>;
}

export function privatePackStore(): PackStore {
  const Bucket = process.env.S3_BUCKET;
  const region = process.env.S3_REGION;
  const endpoint = process.env.S3_ENDPOINT || undefined;
  if (!Bucket || !region) throw new Error("Private archive unavailable");
  if (endpoint && new URL(endpoint).protocol !== "https:")
    throw new Error("Use HTTPS for the archive");
  const s3 = new S3Client({
    region,
    endpoint,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "1",
  });
  return {
    async putOnce(Key, Body) {
      await s3.send(
        new PutObjectCommand({
          Bucket,
          Key,
          Body,
          IfNoneMatch: "*",
          ContentType: "application/pdf",
          ChecksumAlgorithm: "SHA256",
          CacheControl: "private, no-store",
        })
      );
    },
    async read(Key) {
      const { Body } = await s3.send(new GetObjectCommand({ Bucket, Key }));
      if (!Body) throw new Error("Missing archived document");
      return Buffer.from(await Body.transformToByteArray());
    },
  };
}
