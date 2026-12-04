/** Stored image bytes. Keys are relative paths such as "cards/small/89631139.jpg". */
export type StoredImage = { data: Uint8Array; contentType: string };

/**
 * Where mirrored images live. Local disk in development; a cloud bucket (Supabase Storage)
 * can implement the same contract later.
 */
export abstract class ImageStore {
  abstract get(key: string): Promise<StoredImage | null>;
  abstract put(key: string, image: StoredImage): Promise<void>;
}
