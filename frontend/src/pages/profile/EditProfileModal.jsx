import { useState, useRef, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Camera, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import { updateProfile, updateAvatar } from '../../api/users.api';
import { useAuthStore } from '../../store/authStore';

export default function EditProfileModal({ isOpen, onClose, profile }) {
  const [formData, setFormData] = useState({
    fullName: '',
    username: '',
    bio: '',
    location: '',
    website: '',
  });
  const [avatarFile, setAvatarFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const fileInputRef = useRef(null);

  const queryClient = useQueryClient();
  // FIX: authStore exposes `updateUser`, not `setUser`
  const updateUser   = useAuthStore(s => s.updateUser);
  const navigate     = useNavigate();

  // Sync form whenever the modal opens or the profile prop changes
  useEffect(() => {
    if (profile && isOpen) {
      setFormData({
        fullName: profile.fullName  || '',
        username: profile.username  || '',
        bio:      profile.bio       || '',
        location: profile.location  || '',
        website:  profile.website   || '',
      });
      setPreviewUrl(profile.avatarUrl || '');
      setAvatarFile(null);
    }
  }, [profile, isOpen]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);



  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be smaller than 5 MB');
      return;
    }
    setAvatarFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  // ─── Avatar mutation ─────────────────────────────────────
  const avatarMutation = useMutation({
    mutationFn: (file) => {
      const fd = new FormData();
      fd.append('avatar', file);
      return updateAvatar(fd);
    },
    onSuccess: (res) => {
      const newUrl = res?.data?.data?.avatarUrl;
      if (!newUrl) return;
      // Update auth store (navbar avatar updates instantly)
      updateUser({ avatarUrl: newUrl });
      // Update profile cache
      queryClient.setQueryData(['profile', formData.username], (old) => {
        if (!old) return old;
        const p = old.data?.data?.profile;
        if (!p) return old;
        return {
          ...old,
          data: { ...old.data, data: { ...old.data.data, profile: { ...p, avatarUrl: newUrl } } },
        };
      });
      // Invalidate feed so post-card avatars refresh
      queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });

  // ─── Profile text mutation ────────────────────────────────
  const profileMutation = useMutation({
    mutationFn: (data) => updateProfile(data),
    onSuccess: (res) => {
      const updatedUser = res?.data?.data?.user;
      if (!updatedUser) return;

      // Update auth store so sidebar name/username reflects immediately
      updateUser(updatedUser);

      const oldUsername = profile.username;
      const newUsername = updatedUser.username;

      if (newUsername && newUsername !== oldUsername) {
        // Username changed — invalidate old key and redirect to new URL
        queryClient.removeQueries({ queryKey: ['profile', oldUsername] });
        queryClient.invalidateQueries({ queryKey: ['user-posts', oldUsername] });
        navigate(`/profile/${newUsername}`, { replace: true });
      } else {
        // Patch the cached profile in-place
        queryClient.setQueryData(['profile', oldUsername], (old) => {
          if (!old) return old;
          const p = old.data?.data?.profile;
          if (!p) return old;
          return {
            ...old,
            data: { ...old.data, data: { ...old.data.data, profile: { ...p, ...updatedUser } } },
          };
        });
      }
    },
  });

  const handleSubmit = async (e) => {
    e?.preventDefault();
    try {
      // 1. Upload avatar first if a new file was selected
      if (avatarFile) {
        await avatarMutation.mutateAsync(avatarFile);
      }

      // 2. Only send fields that actually changed
      const changed = {};
      if (formData.fullName !== profile.fullName) changed.fullName = formData.fullName;
      if (formData.username !== profile.username) changed.username = formData.username;
      if (formData.bio       !== (profile.bio       ?? '')) changed.bio      = formData.bio;
      if (formData.location  !== (profile.location  ?? '')) changed.location = formData.location;
      if (formData.website   !== (profile.website   ?? '')) changed.website  = formData.website;

      if (Object.keys(changed).length > 0) {
        await profileMutation.mutateAsync(changed);
      }

      toast.success('Profile updated!');
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save profile');
    }
  };

  const isPending = avatarMutation.isPending || profileMutation.isPending;

  // Close on Escape key
  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen && !isPending) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, isPending, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="ep-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex justify-center items-end md:items-center sm:p-4 md:p-6"
        >
          {/* Backdrop */}
          <div
            onClick={!isPending ? onClose : undefined}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />

          {/* Modal Container */}
          <motion.div
            key="ep-modal"
            initial={{ y: '100%', scale: 1 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="relative z-10 flex flex-col bg-white dark:bg-gray-900 shadow-2xl w-full rounded-t-3xl md:rounded-2xl max-h-[90dvh] md:max-h-[85vh] md:w-[500px]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag handle pill — mobile only */}
            <div className="md:hidden flex justify-center pt-3 pb-1 flex-shrink-0">
              <div className="w-10 h-1 rounded-full bg-gray-300 dark:bg-gray-600" />
            </div>

            {/* ── Sticky header ─────────────────────────────────── */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800/50 flex-shrink-0 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md z-10">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">Edit Profile</h2>
              <button
                onClick={onClose}
                disabled={isPending}
                className="p-2 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors disabled:opacity-40"
              >
                <X size={20} />
              </button>
            </div>

            {/* ── Scrollable body ───────────────────────────────────
                CRITICAL: min-h-0 lets flex-1 actually shrink so
                overflow-y-auto can scroll instead of expanding.      */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-6 space-y-8 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-200 dark:[&::-webkit-scrollbar-thumb]:bg-gray-700 [&::-webkit-scrollbar-thumb]:rounded-full">

              {/* Avatar picker */}
              <div className="flex flex-col items-center gap-3">
                <div
                  className="relative w-28 h-28 rounded-full bg-brand-500 cursor-pointer overflow-hidden group shadow-lg ring-4 ring-white dark:ring-gray-900 transition-transform hover:scale-105"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {previewUrl ? (
                    <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white text-4xl font-bold">
                      {formData.fullName?.[0] ?? 'U'}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Camera className="text-white" size={28} />
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-sm text-brand-500 font-semibold hover:text-brand-600 transition-colors"
                >
                  Change profile photo
                </button>
              </div>

              {/* Form Fields Grouping */}
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {[
                    { key: 'fullName', label: 'Display Name', type: 'text', placeholder: 'Your name' },
                    { key: 'username', label: 'Username',     type: 'text', placeholder: 'yourhandle' },
                  ].map(({ key, label, type, placeholder }) => (
                    <div key={key}>
                      <label className="block text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-1.5">
                        {label}
                      </label>
                      <input
                        type={type}
                        value={formData[key]}
                        onChange={(e) => setFormData(prev => ({ ...prev, [key]: e.target.value }))}
                        placeholder={placeholder}
                        className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700/50 rounded-xl text-sm outline-none text-gray-900 dark:text-white placeholder-gray-400 focus:bg-white dark:focus:bg-gray-800 focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all shadow-sm hover:border-gray-300 dark:hover:border-gray-600"
                      />
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-1.5">Bio</label>
                  <textarea
                    value={formData.bio}
                    onChange={(e) => setFormData(prev => ({ ...prev, bio: e.target.value }))}
                    rows={3}
                    maxLength={500}
                    placeholder="Write something about yourself…"
                    className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700/50 rounded-xl text-sm outline-none text-gray-900 dark:text-white placeholder-gray-400 focus:bg-white dark:focus:bg-gray-800 focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all shadow-sm hover:border-gray-300 dark:hover:border-gray-600 resize-none"
                  />
                  <p className="text-xs text-gray-400 text-right mt-1.5">{formData.bio.length}/500</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {[
                    { key: 'website',  label: 'Website',      type: 'url',  placeholder: 'https://...' },
                    { key: 'location', label: 'Location',     type: 'text', placeholder: 'City, Country' },
                  ].map(({ key, label, type, placeholder }) => (
                    <div key={key}>
                      <label className="block text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-1.5">
                        {label}
                      </label>
                      <input
                        type={type}
                        value={formData[key]}
                        onChange={(e) => setFormData(prev => ({ ...prev, [key]: e.target.value }))}
                        placeholder={placeholder}
                        className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700/50 rounded-xl text-sm outline-none text-gray-900 dark:text-white placeholder-gray-400 focus:bg-white dark:focus:bg-gray-800 focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all shadow-sm hover:border-gray-300 dark:hover:border-gray-600"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom padding so last field clears the sticky footer */}
              <div className="h-2" />
            </div>

            {/* ── Sticky footer ─────────────────────────────────── */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 dark:border-gray-800/50 flex-shrink-0 bg-white dark:bg-gray-900 z-10">
              <button
                type="button"
                onClick={onClose}
                disabled={isPending}
                className="px-6 py-2.5 rounded-full text-sm font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isPending}
                className="px-6 py-2.5 rounded-full text-sm font-bold bg-brand-500 hover:bg-brand-600 active:scale-95 text-white transition-all disabled:opacity-60 flex items-center gap-2 min-w-[100px] justify-center shadow-md shadow-brand-500/20"
              >
                {isPending ? <><Loader2 size={16} className="animate-spin" /> Saving…</> : 'Save changes'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

