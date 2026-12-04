import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { ImageStore, type StoredImage } from './image-store.js';

const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** Stores images as files under one directory. Writes are atomic (temp file, then rename). */
export class LocalDiskImageStore extends ImageStore {
  private readonly root: string;

  constructor(dir: string) {
    super();
    this.root = resolve(dir);
  }

  async get(key: string): Promise<StoredImage | null> {
    try {
      const data = await readFile(this.pathOf(key));
      return { data, contentType: TYPES[key.split('.').pop() ?? ''] ?? 'application/octet-stream' };
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw err;
    }
  }

  async put(key: string, image: StoredImage): Promise<void> {
    const path = this.pathOf(key);
    await mkdir(dirname(path), { recursive: true });
    const tmp = `${path}.${randomUUID()}.tmp`;
    await writeFile(tmp, image.data);
    await rename(tmp, path);
  }

  /** Keys come from validated routes, but never let one escape the root. */
  private pathOf(key: string): string {
    const path = resolve(this.root, key);
    if (!path.startsWith(this.root + sep)) throw new Error(`Invalid image key: ${key}`);
    return path;
  }
}
