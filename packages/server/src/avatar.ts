import type { IncomingMessage } from 'node:http';
import sharp from 'sharp';
import { isAvatarId } from '@starci-league/shared/src/online.ts';

// A preset or a small square crop. Never store source files, URLs or image metadata.
export async function readAvatar(request: IncomingMessage): Promise<string | null> {
  const ids = new URLSearchParams(request.url?.split('?')[1]).getAll('id');
  if (ids.length) return ids.length === 1 && isAvatarId(ids[0]) ? ids[0] : null;
  const limit = 128 * 1024;
  if (request.headers['content-type'] !== 'image/jpeg' || Number(request.headers['content-length']) > limit) return null;
  const parts: Buffer[] = [];
  let bytes = 0;
  try {
    for await (const part of request.iterator({ destroyOnReturn: false })) {
      bytes += part.length;
      if (bytes > limit) return null;
      parts.push(part);
    }
    const input = Buffer.concat(parts);
    if (input[0] !== 255 || input[1] !== 216 || input[2] !== 255) return null;
    const decoder = sharp(input, { limitInputPixels: 256 * 256, failOn: 'warning' });
    const meta = await decoder.metadata();
    if (meta.format !== 'jpeg' || meta.width !== 256 || meta.height !== 256) return null;
    const clean = await decoder.jpeg({ quality: 89 }).toBuffer();
    return 'data:image/jpeg;base64,' + clean.toString('base64');
  } catch {
    return null;
  }
}
