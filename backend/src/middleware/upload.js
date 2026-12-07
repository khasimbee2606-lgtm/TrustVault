import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';

fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });

export const EXTENSION_MIME_MAP = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.csv': 'text/csv',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.json': 'application/json',
};

const ALLOWED_MIME_TYPES = new Set([
  ...Object.values(EXTENSION_MIME_MAP),
  'text/plain',
  'text/markdown',
  'application/json',
]);

export function resolveNormalizedMimeType(originalname, reportedMime) {
  const ext = path.extname(originalname || '').toLowerCase();
  if (ext && EXTENSION_MIME_MAP[ext]) {
    if (!reportedMime || reportedMime === 'application/octet-stream') {
      return EXTENSION_MIME_MAP[ext];
    }
    return reportedMime;
  }
  return reportedMime || 'application/octet-stream';
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });
    cb(null, env.UPLOAD_DIR);
  },
  filename: (_req, _file, cb) => {
    // Store with an opaque UUID key and no original file extension on disk
    cb(null, crypto.randomUUID());
  },
});

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: env.MAX_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();

    if (ALLOWED_MIME_TYPES.has(mime) || Boolean(EXTENSION_MIME_MAP[ext])) {
      return cb(null, true);
    }

    const err = new Error(
      'Unsupported file format. Supported: PDF, Word, Excel, PowerPoint, JPG, PNG, GIF, WEBP, MP4, WEBM, MOV, and text files.'
    );
    err.status = 400;
    return cb(err);
  },
});
