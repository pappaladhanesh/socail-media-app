import { formatDistanceToNow, format, isToday, isYesterday } from 'date-fns';
export const formatRelative = (date) => {
  const d = new Date(date); const diff = Date.now() - d.getTime();
  if (diff < 60000) return 'just now';
  if (diff < 86400000) return formatDistanceToNow(d, { addSuffix: true });
  if (isToday(d)) return 'Today at ' + format(d, 'h:mm a');
  if (isYesterday(d)) return 'Yesterday at ' + format(d, 'h:mm a');
  return format(d, 'MMM d, yyyy');
};
export const formatCount = (n) => n>=1e6 ? (n/1e6).toFixed(1)+'M' : n>=1000 ? (n/1000).toFixed(1)+'K' : String(n);
