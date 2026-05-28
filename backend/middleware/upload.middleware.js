import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const ALLOWED = [
    'image/jpeg','image/png','image/webp','image/gif',
    'video/mp4','video/webm','video/quicktime',
  ];
  if (ALLOWED.includes(file.mimetype)) cb(null, true);
  else cb(new ApiError(415, 'Unsupported file type'), false);
};

export const upload = multer({ storage, fileFilter,
  limits: { fileSize: 50 * 1024 * 1024, files: 10 } });

export const uploadAvatar    = upload.single('avatar');
export const uploadPostMedia = upload.array('media', 10);
