import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff, Loader2, Check, X } from 'lucide-react';
import toast from 'react-hot-toast';

import { useAuthStore } from '../../store/authStore';
import { register as registerUser } from '../../api/auth.api';

const schema = z.object({
  username: z.string().min(3, 'At least 3 characters').max(30).regex(/^[a-zA-Z0-9_]+$/, 'Letters, numbers and underscores only'),
  fullName: z.string().min(2, 'At least 2 characters').max(100),
  email:    z.string().email('Enter a valid email'),
  password: z.string().min(8, 'At least 8 characters').regex(/[A-Z]/, 'Need an uppercase letter').regex(/[0-9]/, 'Need a number'),
});

function Field({ label, error, hint, children }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{label}</label>
      {children}
      {error  && <p className="text-xs text-red-500 flex items-center gap-1"><X size={11} />{error}</p>}
      {!error && hint && <p className="text-xs text-gray-400">{hint}</p>}
    </div>
  );
}

const inputCls = 'w-full px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white placeholder-gray-400 text-sm outline-none focus:ring-2 focus:ring-brand-500/25 focus:border-brand-500 transition-all';

export default function RegisterPage() {
  const { setAuth } = useAuthStore();
  const navigate    = useNavigate();
  const [showPwd, setShowPwd] = useState(false);

  const { mutate, isPending } = useMutation({
    mutationFn: registerUser,
    onSuccess: ({ data }) => {
      setAuth(data.data.user, data.data.accessToken);
      toast.success('Welcome to Nexus! 🎉');
      navigate('/');
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Registration failed'),
  });

  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(schema) });

  return (
    <div className="min-h-screen flex bg-gray-50 dark:bg-gray-950">
      {/* Left decorative panel — desktop only */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-brand-600 to-brand-800 items-center justify-center p-12">
        <div className="max-w-sm text-white space-y-6">
          <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur-sm">
            <span className="text-3xl font-black text-white">N</span>
          </div>
          <h2 className="text-4xl font-black leading-tight">
            Join the next generation of social.
          </h2>
          <ul className="space-y-3 text-brand-100">
            {[
              'Share posts, photos and stories',
              'Follow people who inspire you',
              'Discover trending content',
              'Real-time notifications',
            ].map(item => (
              <li key={item} className="flex items-center gap-3 text-sm">
                <span className="w-5 h-5 rounded-full bg-white/25 flex items-center justify-center flex-shrink-0">
                  <Check size={11} className="text-white" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-md"
        >
          {/* Mobile logo */}
          <div className="lg:hidden flex justify-center mb-8">
            <div className="w-12 h-12 rounded-2xl bg-brand-500 flex items-center justify-center">
              <span className="text-xl font-black text-white">N</span>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-900 rounded-3xl shadow-xl border border-gray-100 dark:border-gray-800 p-8">
            <div className="mb-7">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Create your account</h1>
              <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Free forever. No credit card required.</p>
            </div>

            <form onSubmit={handleSubmit(mutate)} className="space-y-4" noValidate>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Username" error={errors.username?.message} hint="Letters, numbers, _">
                  <input
                    placeholder="your_handle"
                    autoComplete="username"
                    {...register('username')}
                    className={inputCls}
                  />
                </Field>
                <Field label="Full Name" error={errors.fullName?.message}>
                  <input
                    placeholder="Jane Doe"
                    autoComplete="name"
                    {...register('fullName')}
                    className={inputCls}
                  />
                </Field>
              </div>

              <Field label="Email address" error={errors.email?.message}>
                <input
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  {...register('email')}
                  className={inputCls}
                />
              </Field>

              <Field label="Password" error={errors.password?.message} hint="8+ chars, one uppercase, one number">
                <div className="relative">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    {...register('password')}
                    className={`${inputCls} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                  >
                    {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </Field>

              <button
                type="submit"
                disabled={isPending}
                className="w-full py-3 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-semibold text-sm transition-colors disabled:opacity-60 flex items-center justify-center gap-2 mt-2"
              >
                {isPending
                  ? <><Loader2 size={16} className="animate-spin" /> Creating account…</>
                  : 'Create Account'}
              </button>
            </form>

            <p className="text-center text-sm text-gray-500 mt-6">
              Already have an account?{' '}
              <Link to="/login" className="text-brand-600 font-semibold hover:underline">Sign in</Link>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
