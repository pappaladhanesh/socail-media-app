import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useMutation } from '@tanstack/react-query';
import { Loader2, ArrowLeft, MailCheck } from 'lucide-react';
import toast from 'react-hot-toast';

import { forgotPassword } from '../../api/auth.api';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
});

function Field({ label, error, children }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{label}</label>
      {children}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}

export default function ForgotPasswordPage() {
  const [isSubmitted, setIsSubmitted] = useState(false);

  const { mutate, isPending } = useMutation({
    mutationFn: forgotPassword,
    onSuccess: () => {
      setIsSubmitted(true);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Something went wrong'),
  });

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
  });

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-6 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md"
      >
        <div className="flex justify-center mb-8">
          <Link to="/login" className="w-12 h-12 rounded-2xl bg-brand-500 flex items-center justify-center hover:bg-brand-600 transition-colors">
            <span className="text-xl font-black text-white">N</span>
          </Link>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-3xl shadow-xl border border-gray-100 dark:border-gray-800 p-8 text-center">
          {isSubmitted ? (
            <div className="py-4">
              <div className="w-16 h-16 bg-brand-50 dark:bg-brand-500/10 text-brand-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <MailCheck size={32} />
              </div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">Check your email</h1>
              <p className="text-gray-500 dark:text-gray-400 text-sm mb-8">
                We've sent a password reset link to your email address. It will expire in 1 hour.
              </p>
              <Link
                to="/login"
                className="w-full py-3 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-900 dark:text-white font-semibold text-sm transition-colors flex items-center justify-center"
              >
                Return to login
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-8 text-left">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reset password</h1>
                <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
                  Enter your email address and we'll send you a link to reset your password.
                </p>
              </div>

              <form onSubmit={handleSubmit(mutate)} className="space-y-5 text-left" noValidate>
                <Field label="Email address" error={errors.email?.message}>
                  <input
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    {...register('email')}
                    className="w-full px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white placeholder-gray-400 text-sm outline-none focus:ring-2 focus:ring-brand-500/25 focus:border-brand-500 transition-all"
                  />
                </Field>

                <button
                  type="submit"
                  disabled={isPending}
                  className="w-full py-3 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-semibold text-sm transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {isPending ? <><Loader2 size={16} className="animate-spin" /> Sending link…</> : 'Send reset link'}
                </button>
              </form>

              <div className="mt-6 text-center">
                <Link to="/login" className="inline-flex items-center text-sm font-medium text-gray-500 hover:text-gray-900 dark:hover:text-white transition-colors">
                  <ArrowLeft size={16} className="mr-2" />
                  Back to login
                </Link>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
