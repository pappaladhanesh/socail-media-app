import { forwardRef } from 'react';
import { cn } from '../../utils/cn';

const Input = forwardRef(({ label, error, className, ...props }, ref) => (
  <div className="space-y-1">
    {label && <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{label}</label>}
    <input ref={ref}
      className={cn('w-full px-3 py-2 rounded-xl border text-sm transition-colors outline-none',
        'bg-white dark:bg-gray-800 text-gray-900 dark:text-white',
        'border-gray-300 dark:border-gray-600',
        'focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20',
        error && 'border-red-400 focus:border-red-400 focus:ring-red-400/20', className)} {...props} />
    {error && <p className="text-xs text-red-500">{error}</p>}
  </div>
));
Input.displayName = 'Input';
export default Input;
