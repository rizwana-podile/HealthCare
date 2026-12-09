import crypto from 'crypto';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { env } from '../config/env.js';
import { BadRequestError } from '../utils/errors.js';

if (!fs.existsSync(env.uploadDir)) {
  fs.mkdirSync(env.uploadDir, { recursive: true });
}

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
]);

const MIME_EXTENSIONS: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'text/plain': '.txt',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, env.uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = MIME_EXTENSIONS[file.mimetype] || path.extname(file.originalname).toLowerCase() || '';
    const safeName = `${Date.now()}-${crypto.randomBytes(12).toString('hex')}${ext}`;
    cb(null, safeName);
  },
});

export const documentUpload = multer({
  storage,
  limits: {
    fileSize: env.maxFileSizeMb * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(
        new BadRequestError(
          'Unsupported file type. Allowed formats: PDF, PNG, JPG, WEBP, TXT.',
        ) as unknown as Error,
      );
    }
    cb(null, true);
  },
});

export function verifyUploadedFileSignature(filePath: string, mimeType: string): boolean {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buffer = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, buffer, 0, 16, 0);
    if (bytesRead === 0) return false;

    if (mimeType === 'application/pdf') {
      return buffer.subarray(0, 4).toString('ascii') === '%PDF';
    }
    if (mimeType === 'image/png') {
      return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    }
    if (mimeType === 'image/jpeg') {
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (mimeType === 'image/webp') {
      return (
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    if (mimeType === 'text/plain') {
      // Scan the entire file in chunks to reject NUL bytes or binary control characters beyond the first 16 bytes
      const chunk = Buffer.alloc(4096);
      let offset = 0;
      while (true) {
        const read = fs.readSync(fd, chunk, 0, chunk.length, offset);
        if (read === 0) break;
        for (let i = 0; i < read; i += 1) {
          const b = chunk[i];
          const isAllowedControl = b === 0x09 || b === 0x0a || b === 0x0d;
          if (b === 0x00 || (b < 0x20 && !isAllowedControl) || b === 0x7f) {
            return false;
          }
        }
        offset += read;
      }
      return offset > 0;
    }
    return false;
  } finally {
    fs.closeSync(fd);
  }
}
