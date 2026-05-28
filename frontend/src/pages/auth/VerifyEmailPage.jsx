import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Loader2, CheckCircle2, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';

import { verifyEmail, resendVerification } from '../../api/auth.api';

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

export default function VerifyEmailPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [showResend, setShowResend] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);

  // Automatically verify the token when the page loads
  const { isLoading, isError, error, isSuccess } = useQuery({
    queryKey: ['verifyEmail', token],
    queryFn: () => verifyEmail(token),
    retry: false, // Don't retry since tokens expire or get consumed
    staleTime: 0,
    gcTime: 0,
  });

  const { mutate: resend, isPending: isResending } = useMutation({
    mutationFn: resendVerification,
    onSuccess: () => {
      setResendSuccess(true);
      toast.success('Verification email sent');
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to send verification email'),
  });

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (isError) {
      setShowResend(true);
    }
  }, [isError]);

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
          {isLoading ? (
            <div className="py-8 flex flex-col items-center">
              <Loader2 size={40} className="animate-spin text-brand-500 mb-4" />
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">Verifying your email...</h1>
              <p className="text-gray-500 dark:text-gray-400 mt-2">Please wait a moment</p>
            </div>
          ) : isSuccess ? (
            <div className="py-4">
              <div className="w-16 h-16 bg-green-50 dark:bg-green-500/10 text-green-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 size={32} />
              </div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">Email verified!</h1>
              <p className="text-gray-500 dark:text-gray-400 text-sm mb-8">
                Your email address has been successfully verified. You now have full access to all features.
              </p>
              <Link
                to="/"
                className="w-full py-3 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-semibold text-sm transition-colors flex items-center justify-center"
              >
                Go to Feed
              </Link>
            </div>
          ) : (
            <div className="py-4 text-left">
              <div className="w-16 h-16 bg-red-50 dark:bg-red-500/10 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <XCircle size={32} />
              </div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-3 text-center">Verification failed</h1>
              <p className="text-gray-500 dark:text-gray-400 text-sm mb-8 text-center">
                {error?.response?.data?.message || 'This verification link is invalid or has expired.'}
              </p>

              {resendSuccess ? (
                <div className="bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 p-4 rounded-xl text-sm text-center">
                  A new verification link has been sent to your email. Please check your inbox.
                </div>
              ) : (
                <form onSubmit={handleSubmit(resend)} className="space-y-5" noValidate>
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300 text-center mb-2">
                    Request a new verification link:
                  </p>
                  <Field label="Email address" error={errors.email?.message}>
                    <input
                      type="email"
                      placeholder="you@example.com"
                      {...register('email')}
                      className="w-full px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white placeholder-gray-400 text-sm outline-none focus:ring-2 focus:ring-brand-500/25 focus:border-brand-500 transition-all"
                    />
                  </Field>

                  <button
                    type="submit"
                    disabled={isResending}
                    className="w-full py-3 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 hover:bg-gray-800 dark:hover:bg-gray-100 font-semibold text-sm transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
                  >
                    {isResending ? <><Loader2 size={16} className="animate-spin" /> Sending…</> : 'Resend link'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
