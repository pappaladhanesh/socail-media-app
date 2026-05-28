import { useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import {
  Settings, Moon, Sun, Shield, Bell, LogOut, Trash2,
  User, Mail,
} from 'lucide-react';
import toast from 'react-hot-toast';

function SettingToggle({ enabled, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 ${
        enabled ? 'bg-brand-500' : 'bg-gray-200 dark:bg-gray-700'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transform transition-transform ${
          enabled ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

function SettingRow({ icon: Icon, label, description, children }) {
  return (
    <div className="flex items-center justify-between py-3">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {Icon && <Icon size={18} className="text-gray-500 dark:text-gray-400 flex-shrink-0" />}
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-900 dark:text-white">{label}</p>
          {description && <p className="text-xs text-gray-400 mt-0.5 truncate">{description}</p>}
        </div>
      </div>
      <div className="ml-4 flex-shrink-0">{children}</div>
    </div>
  );
}

function SettingCard({ title, children }) {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 px-4 divide-y divide-gray-100 dark:divide-gray-800">
      <div className="py-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">{title}</p>
      </div>
      {children}
    </div>
  );
}

export default function SettingsPage() {
  const user = useAuthStore(s => s.user);
  const { theme, toggleTheme } = useThemeStore();
  const [loggingOut, setLoggingOut] = useState(false);

  // Local-only placeholder toggles
  const [privacyToggles, setPrivacyToggles] = useState({
    privateAccount: user?.isPrivate ?? false,
    activityStatus: true,
  });
  const [notifToggles, setNotifToggles] = useState({
    push: true,
    email: false,
    likes: true,
    comments: true,
    follows: true,
  });

  const toggle = (group, setter) => (key) =>
    setter(prev => ({ ...prev, [key]: !prev[key] }));

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await useAuthStore.getState().logout();
    } catch {
      toast.error('Logout failed. Please try again.');
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Settings size={22} className="text-gray-700 dark:text-gray-300" />
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Settings</h1>
      </div>

      {/* Appearance */}
      <SettingCard title="Appearance">
        <SettingRow
          icon={theme === 'dark' ? Moon : Sun}
          label={theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
          description="Switch between light and dark theme"
        >
          <SettingToggle enabled={theme === 'dark'} onToggle={toggleTheme} />
        </SettingRow>
      </SettingCard>

      {/* Account */}
      <SettingCard title="Account">
        <SettingRow icon={User} label="Username" description={`@${user?.username ?? ''}`}>
          <span className="text-xs text-gray-400 px-2 py-1 bg-gray-100 dark:bg-gray-800 rounded-lg">
            Read-only
          </span>
        </SettingRow>
        <SettingRow icon={Mail} label="Email" description={user?.email ?? ''}>
          <span className="text-xs text-gray-400 px-2 py-1 bg-gray-100 dark:bg-gray-800 rounded-lg">
            Read-only
          </span>
        </SettingRow>
      </SettingCard>

      {/* Privacy */}
      <SettingCard title="Privacy">
        <SettingRow
          icon={Shield}
          label="Private Account"
          description="Only approved followers see your posts"
        >
          <SettingToggle
            enabled={privacyToggles.privateAccount}
            onToggle={() => toggle('privacy', setPrivacyToggles)('privateAccount')}
          />
        </SettingRow>
        <SettingRow
          icon={Shield}
          label="Show Activity Status"
          description="Let others see when you were last active"
        >
          <SettingToggle
            enabled={privacyToggles.activityStatus}
            onToggle={() => toggle('privacy', setPrivacyToggles)('activityStatus')}
          />
        </SettingRow>
      </SettingCard>

      {/* Notifications */}
      <SettingCard title="Notifications">
        <SettingRow icon={Bell} label="Push Notifications" description="Receive push alerts">
          <SettingToggle
            enabled={notifToggles.push}
            onToggle={() => toggle('notif', setNotifToggles)('push')}
          />
        </SettingRow>
        <SettingRow icon={Bell} label="Email Notifications" description="Get updates via email">
          <SettingToggle
            enabled={notifToggles.email}
            onToggle={() => toggle('notif', setNotifToggles)('email')}
          />
        </SettingRow>
        <SettingRow icon={Bell} label="Likes" description="Notify when someone likes your post">
          <SettingToggle
            enabled={notifToggles.likes}
            onToggle={() => toggle('notif', setNotifToggles)('likes')}
          />
        </SettingRow>
        <SettingRow icon={Bell} label="Comments" description="Notify when someone comments">
          <SettingToggle
            enabled={notifToggles.comments}
            onToggle={() => toggle('notif', setNotifToggles)('comments')}
          />
        </SettingRow>
        <SettingRow icon={Bell} label="Follows" description="Notify when someone follows you">
          <SettingToggle
            enabled={notifToggles.follows}
            onToggle={() => toggle('notif', setNotifToggles)('follows')}
          />
        </SettingRow>
      </SettingCard>

      {/* Danger Zone */}
      <SettingCard title="Danger Zone">
        <div className="py-3 space-y-3">
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 hover:bg-red-50 dark:hover:bg-red-950/20 text-gray-700 dark:text-gray-300 hover:text-red-600 dark:hover:text-red-400 transition-colors disabled:opacity-50"
          >
            <LogOut size={18} className="flex-shrink-0" />
            <span className="text-sm font-medium">
              {loggingOut ? 'Signing out…' : 'Sign Out'}
            </span>
          </button>
          <button
            disabled
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-400 cursor-not-allowed opacity-50"
          >
            <Trash2 size={18} className="flex-shrink-0" />
            <span className="text-sm font-medium">Delete Account</span>
            <span className="ml-auto text-xs bg-gray-200 dark:bg-gray-700 px-2 py-0.5 rounded-full">
              Coming soon
            </span>
          </button>
        </div>
      </SettingCard>

      <p className="text-center text-xs text-gray-400 pb-4">
        Nexus Social · v1.0.0
      </p>
    </div>
  );
}
