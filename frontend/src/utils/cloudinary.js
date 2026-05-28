export const optimizeImage = (url, options = {}) => {
  if (!url || !url.includes('cloudinary')) return url;
  const { width, height, crop = 'fill', quality = 'auto', format = 'auto' } = options;
  const t = [
    'f_' + format, 'q_' + quality,
    width && 'w_' + width, height && 'h_' + height, (width || height) && 'c_' + crop,
  ].filter(Boolean).join(',');
  return url.replace('/upload/', '/upload/' + t + '/');
};
export const avatarUrl = (url) => optimizeImage(url, { width: 160, height: 160, crop: 'fill' });
export const coverUrl  = (url) => optimizeImage(url, { width: 1200, height: 400, crop: 'fill' });
export const postUrl   = (url) => optimizeImage(url, { width: 800, quality: 'auto:good' });
