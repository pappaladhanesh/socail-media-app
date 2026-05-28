import { cn } from '../../utils/cn';
export function Skeleton({ className }) {
  return <div className={cn('animate-pulse rounded-lg bg-gray-200 dark:bg-gray-700', className)} />;
}
export function PostCardSkeleton() {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-2xl p-5 space-y-4 border border-gray-100 dark:border-gray-800">
      <div className="flex items-center gap-3">
        <Skeleton className="w-11 h-11 rounded-full flex-shrink-0" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <div className="flex gap-4 pt-2">
        <Skeleton className="h-8 w-16 rounded-full" />
        <Skeleton className="h-8 w-16 rounded-full" />
      </div>
    </div>
  );
}
export function ProfileSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-40 w-full rounded-2xl" />
      <div className="px-4 space-y-3"><Skeleton className="w-20 h-20 rounded-full -mt-10" /><Skeleton className="h-6 w-40" /><Skeleton className="h-4 w-64" /></div>
    </div>
  );
}
