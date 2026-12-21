import { eq } from "drizzle-orm";
import { issuedDocuments, type Design } from "../../drizzle/schema";
import { database } from "./store";
import { assertIssued, sha256 } from "./integrity";
import { privatePackStore } from "../pack-storage";

export async function archivedPack(row: Design) {
  assertIssued(row);
  const db = await database();
  const [doc] = await db
    .select()
    .from(issuedDocuments)
    .where(eq(issuedDocuments.designId, row.id));
  if (!doc || !Buffer.isBuffer(doc.bytes) || sha256(doc.bytes) !== doc.sha256) {
    throw new Error("Archive integrity check failed");
  }
  return doc;
}

// MySQL is the immutable source. When a bucket is configured, verify its
// write-once replica before delivery. A retry always uses the original bytes.
export async function packForDelivery(row: Design) {
  const pack = await archivedPack(row);
  if (process.env.S3_BUCKET) {
    const archive = privatePackStore();
    const key = "issued/" + row.certificateRef + "/" + pack.sha256 + ".pdf";
    try {
      await archive.putOnce(key, pack.bytes);
    } catch (error) {
      if (
        (error as { $metadata?: { httpStatusCode?: number } }).$metadata
          ?.httpStatusCode !== 412
      )
        throw error;
    }
    if (sha256(await archive.read(key)) !== pack.sha256)
      throw new Error("Archive replica mismatch");
  }
  return pack.bytes;
}
