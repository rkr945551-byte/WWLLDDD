import React, { useEffect, useState } from 'react';
import { signOut } from 'firebase/auth';
import { Camera, Globe, Lock, LogOut, X } from 'lucide-react';
import { auth } from '../lib/firebase';
import { isValidMediaUrl, uploadMediaFile } from '../lib/media';
import {
  getUserPrivateInfo,
  sanitizeUsername,
  updateUserPrivateSettings,
  updateUserProfileAndSyncPosts,
} from '../lib/socialApi';
import { VALIDATION_LIMITS, type UserProfile } from '../types/social';
import { Avatar } from './MediaRenderer';

interface SettingsModalProps {
  open: boolean;
  currentUser: UserProfile;
  userEmail: string;
  onClose: () => void;
  onUpdated: (profile: UserProfile) => void;
}

export function SettingsModal({
  open,
  currentUser,
  userEmail,
  onClose,
  onUpdated,
}: SettingsModalProps) {
  const [username, setUsername] = useState(currentUser.username);
  const [displayName, setDisplayName] = useState(currentUser.displayName);
  const [bio, setBio] = useState(currentUser.bio);
  const [photoUrl, setPhotoUrl] = useState(currentUser.photoUrl);
  const [isPrivate, setIsPrivate] = useState(currentUser.isPrivate);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [showActivityStatus, setShowActivityStatus] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setUsername(currentUser.username);
    setDisplayName(currentUser.displayName);
    setBio(currentUser.bio);
    setPhotoUrl(currentUser.photoUrl);
    setIsPrivate(currentUser.isPrivate);
    setError(null);
    setSavedMsg(null);

    getUserPrivateInfo(currentUser.uid)
      .then((priv) => {
        if (priv) {
          setNotificationsEnabled(priv.notificationsEnabled);
          setShowActivityStatus(priv.showActivityStatus);
        }
      })
      .catch(() => {
        // ignore secondary load error
      });
  }, [open, currentUser]);

  if (!open) return null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Select an image file for your profile photo.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const res = await uploadMediaFile(file);
      setPhotoUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);

    if (photoUrl.trim() && !isValidMediaUrl(photoUrl)) {
      setError('Profile photo must be a valid HTTP/HTTPS URL or uploaded image.');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateUserProfileAndSyncPosts(currentUser, {
        username,
        displayName,
        bio,
        photoUrl,
        isPrivate,
      });
      await updateUserPrivateSettings(currentUser.uid, userEmail, {
        notificationsEnabled,
        showActivityStatus,
      });
      onUpdated(updated);
      setSavedMsg('Settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] bg-neutral-950 border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 bg-white/25 rounded-full mx-auto mt-3" />

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <h2 className="font-display text-base font-bold text-white">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-5 pb-safe">
          {/* Profile Photo */}
          <div className="flex items-center gap-4">
            <Avatar src={photoUrl} alt={displayName} size="lg" />
            <div className="space-y-1.5">
              <label className="inline-flex min-h-[44px] px-4 rounded-xl border border-white/20 items-center gap-2 text-xs font-semibold text-white cursor-pointer hover:bg-white/5 transition-colors">
                <Camera className="w-4 h-4" />
                <span>{uploading ? 'Uploading...' : 'Change Profile Photo'}</span>
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </label>
              <p className="text-[11px] text-neutral-500">{userEmail || 'Signed in with Google'}</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="set-username" className="text-xs font-medium text-neutral-400">
                Username
              </label>
              <div className="flex items-center bg-black border border-white/15 rounded-xl px-3.5 focus-within:border-white">
                <span className="text-neutral-500 text-sm mr-1">@</span>
                <input
                  id="set-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
                  minLength={VALIDATION_LIMITS.USERNAME_MIN}
                  maxLength={VALIDATION_LIMITS.USERNAME_MAX}
                  className="w-full min-h-[44px] bg-transparent text-sm text-white focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="set-name" className="text-xs font-medium text-neutral-400">
                Display Name
              </label>
              <input
                id="set-name"
                type="text"
                required
                value={displayName}
                onChange={(e) =>
                  setDisplayName(e.target.value.slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX))
                }
                maxLength={VALIDATION_LIMITS.DISPLAY_NAME_MAX}
                className="w-full min-h-[44px] bg-black border border-white/15 rounded-xl px-3.5 text-sm text-white focus:border-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="set-bio" className="text-xs font-medium text-neutral-400">
                Bio
              </label>
              <textarea
                id="set-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, VALIDATION_LIMITS.BIO_MAX))}
                maxLength={VALIDATION_LIMITS.BIO_MAX}
                className="w-full bg-black border border-white/15 rounded-xl p-3.5 text-sm text-white focus:border-white focus:outline-none resize-none"
              />
            </div>
          </div>

          {/* Account Privacy */}
          <div className="space-y-2 pt-2 border-t border-white/10">
            <p className="text-xs font-semibold text-neutral-300">Account Visibility</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setIsPrivate(false)}
                className={`min-h-[52px] rounded-xl border p-3 text-left transition-colors ${
                  !isPrivate ? 'bg-white text-black border-white' : 'bg-black text-white border-white/15'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Globe className="w-4 h-4" />
                  <span>Public</span>
                </div>
                <p className={`text-[11px] mt-1 ${!isPrivate ? 'text-neutral-700' : 'text-neutral-500'}`}>
                  Visible in Explore
                </p>
              </button>
              <button
                type="button"
                onClick={() => setIsPrivate(true)}
                className={`min-h-[52px] rounded-xl border p-3 text-left transition-colors ${
                  isPrivate ? 'bg-white text-black border-white' : 'bg-black text-white border-white/15'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Lock className="w-4 h-4" />
                  <span>Private</span>
                </div>
                <p className={`text-[11px] mt-1 ${isPrivate ? 'text-neutral-700' : 'text-neutral-500'}`}>
                  Followers only
                </p>
              </button>
            </div>
          </div>

          {/* Preferences */}
          <div className="space-y-2 pt-2 border-t border-white/10">
            <label className="flex items-center justify-between min-h-[48px] cursor-pointer">
              <span className="text-sm text-neutral-200">In-app activity notifications</span>
              <input
                type="checkbox"
                checked={notificationsEnabled}
                onChange={(e) => setNotificationsEnabled(e.target.checked)}
                className="w-5 h-5 accent-white"
              />
            </label>
            <label className="flex items-center justify-between min-h-[48px] cursor-pointer">
              <span className="text-sm text-neutral-200">Show activity status in chat</span>
              <input
                type="checkbox"
                checked={showActivityStatus}
                onChange={(e) => setShowActivityStatus(e.target.checked)}
                className="w-5 h-5 accent-white"
              />
            </label>
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}
          {savedMsg && <p className="text-xs text-neutral-200">{savedMsg}</p>}

          <div className="space-y-3 pt-2">
            <button
              type="submit"
              disabled={saving || uploading}
              className="w-full min-h-[48px] rounded-xl bg-white text-black text-sm font-semibold hover:bg-neutral-200 transition-colors disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>

            <button
              type="button"
              onClick={async () => {
                onClose();
                await signOut(auth);
              }}
              className="w-full min-h-[48px] rounded-xl border border-red-500/40 text-red-400 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-red-950/30 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Log Out</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
