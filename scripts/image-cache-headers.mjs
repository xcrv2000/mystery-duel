import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

export const IMAGE_EXTENSIONS = new Set(['.png', '.svg', '.jpg', '.jpeg', '.webp']);

// Hash only when the file changes. Identical art keeps its validator after a
// server restart or deployment, even if checkout changed the file timestamps.
export function createImageValidators() {
  const tags = new Map();
  return (req, file, stat) => {
    let record = tags.get(file);
    if (!record || record.size !== stat.size || record.mtime !== stat.mtimeMs || record.ctime !== stat.ctimeMs) {
      record = {
        size: stat.size, mtime: stat.mtimeMs, ctime: stat.ctimeMs,
        etag: '"' + createHash('sha256').update(readFileSync(file)).digest('hex') + '"',
      };
      tags.set(file, record);
    }
    const headers = {
      'Cache-Control': 'public, max-age=86400',
      ETag: record.etag,
      'Last-Modified': stat.mtime.toUTCString(),
    };
    const match = req.headers['if-none-match'];
    const since = Date.parse(req.headers['if-modified-since'] || '');
    const notModified = match !== undefined
      ? match.split(',').some(value => value.trim() === '*' || value.trim().replace(/^W\//, '') === record.etag)
      : Number.isFinite(since) && Math.floor(stat.mtimeMs / 1000) * 1000 <= since;
    return {headers, notModified};
  };
}
