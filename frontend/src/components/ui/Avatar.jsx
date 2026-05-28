import { cn } from '../../utils/cn';
const sizes = { xs:'w-7 h-7 text-xs', sm:'w-9 h-9 text-sm', md:'w-11 h-11 text-base', lg:'w-16 h-16 text-xl', xl:'w-24 h-24 text-3xl' };
export default function Avatar({ src, alt, size='md', online, className }) {
  const initials = alt?.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();
  return (
    <div className={cn('relative flex-shrink-0', className)}>
      <div className={cn('rounded-full overflow-hidden bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-white font-medium select-none', sizes[size])}>
        {src ? <img src={src} alt={alt} className="w-full h-full object-cover" loading="lazy" /> : <span>{initials}</span>}
      </div>
      {online !== undefined && <span className={cn('absolute bottom-0 right-0 rounded-full border-2 border-white dark:border-gray-900 w-3 h-3', online ? 'bg-green-400' : 'bg-gray-400')} />}
    </div>
  );
}
