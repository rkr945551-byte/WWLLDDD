import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { Camera, Eye, EyeOff, Lock, Globe, ArrowRight, RefreshCw } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import {
  BRAND_COVER_IMAGE,
  DEFAULT_AVATAR_IMAGE,
  isNativeCapacitor,
  isValidMediaUrl,
  uploadMediaFile,
} from '../lib/media';
import { createUserProfileAndPrivateInfo, sanitizeUsername } from '../lib/socialApi';
import { VALIDATION_LIMITS, type UserProfile } from '../types/social';
import { Avatar } from './MediaRenderer';

interface AuthScreenProps {
  firebaseUser: User | null;
  needsOnboarding: boolean;
  onProfileCreated: (profile: UserProfile) => void;
}

export function AuthScreen({ firebaseUser, needsOnboarding, onProfileCreated }: AuthScreenProps) {
  const nativeApp = isNativeCapacitor();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [authMethod, setAuthMethod] = useState<'google' | 'email'>(nativeApp ? 'email' : 'google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Onboarding state
  const [username, setUsername] = useState(
    firebaseUser?.email ? sanitizeUsername(firebaseUser.email.split('@')[0] || 'creator') : ''
  );
  const [displayName, setDisplayName] = useState(firebaseUser?.displayName ?? '');
  const [bio, setBio] = useState('');
  const [photoUrl, setPhotoUrl] = useState(firebaseUser?.photoURL ?? DEFAULT_AVATAR_IMAGE);
  const [isPrivate, setIsPrivate] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const handleGoogleAuth = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await sendEmailVerification(cred.user);
        setInfoMsg('Verification email sent. Please verify your inbox, then tap refresh below.');
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'Email/Password sign-in is not enabled in Firebase Console for this project. Enable Email/Password under Authentication -> Sign-in method, or continue with Google Sign-In.'
        );
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
        setErrorMsg('Invalid email or password.');
      } else if (code === 'auth/email-already-in-use') {
        setErrorMsg('An account with this email already exists. Switch to Login.');
      } else if (code === 'auth/weak-password') {
        setErrorMsg('Password must be at least 6 characters.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select an image file for your profile photo.');
      return;
    }
    setErrorMsg(null);
    setUploadingPhoto(true);
    try {
      const uploaded = await uploadMediaFile(file);
      setPhotoUrl(uploaded.url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not upload profile photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setErrorMsg(null);

    if (photoUrl.trim() && !isValidMediaUrl(photoUrl)) {
      setErrorMsg('Profile photo must be a valid HTTP/HTTPS URL or uploaded image.');
      return;
    }

    setLoading(true);
    try {
      const profile = await createUserProfileAndPrivateInfo({
        uid: firebaseUser.uid,
        email: firebaseUser.email ?? '',
        username,
        displayName,
        bio,
        photoUrl: photoUrl.trim() || DEFAULT_AVATAR_IMAGE,
        isPrivate,
      });
      onProfileCreated(profile);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await reload(firebaseUser);
      if (!auth.currentUser?.emailVerified) {
        setErrorMsg('Email is still unverified. Check your inbox and click the verification link.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not refresh status.');
    } finally {
      setLoading(false);
    }
  };

  // Case 1: Signed in via Email/Password but email is not verified yet
  if (firebaseUser && !firebaseUser.emailVerified) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-5">
        <div className="w-full max-w-md border border-white/15 bg-neutral-950 rounded-3xl p-6 space-y-5">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold tracking-tight">WWLLDDD</h1>
            <p className="text-sm text-neutral-400">Verify your email to activate your account</p>
          </div>
          <p className="text-sm text-neutral-300 leading-relaxed">
            A verification link was sent to <span className="text-white font-medium">{firebaseUser.email}</span>.
            Confirm your email before posting or messaging.
          </p>
          {errorMsg && <p className="text-sm text-red-400">{errorMsg}</p>}
          {infoMsg && <p className="text-sm text-neutral-200">{infoMsg}</p>}
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleRefreshVerification}
              disabled={loading}
              className="w-full min-h-[48px] rounded-xl bg-white text-black font-semibold text-sm flex items-center justify-center gap-2 hover:bg-neutral-200 transition-colors disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{loading ? 'Checking...' : "I've Verified My Email"}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                setErrorMsg(null);
                try {
                  await sendEmailVerification(firebaseUser);
                  setInfoMsg('Verification link re-sent.');
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to resend email.');
                }
              }}
              className="w-full min-h-[44px] rounded-xl border border-white/20 text-white text-sm font-medium hover:bg-white/5 transition-colors"
            >
              Resend Verification Email
            </button>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="w-full min-h-[44px] text-xs text-neutral-400 hover:text-white transition-colors"
            >
              Log out and switch account
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Case 2: Authenticated & verified, needs WWLLDDD profile onboarding
  if (firebaseUser && needsOnboarding) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-lg border border-white/15 bg-neutral-950 rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight">Set up your profile</h1>
              <p className="text-sm text-neutral-400 mt-1">Choose your handle and visibility on WWLLDDD.</p>
            </div>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="min-h-[44px] px-3 text-xs text-neutral-400 hover:text-white transition-colors"
            >
              Log out
            </button>
          </div>

          <form onSubmit={handleCompleteOnboarding} className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar src={photoUrl} alt="Profile preview" size="lg" />
              <div className="flex-1 space-y-2">
                <label className="inline-flex min-h-[44px] px-4 rounded-xl border border-white/20 items-center gap-2 text-xs font-medium text-white cursor-pointer hover:bg-white/5 transition-colors">
                  <Camera className="w-4 h-4" />
                  <span>{uploadingPhoto ? 'Uploading...' : 'Upload Profile Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
                <p className="text-xs text-neutral-500">JPG, PNG, or WebP up to 25 MB</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="onboard-username" className="block text-xs font-medium text-neutral-300">
                Username
              </label>
              <div className="flex items-center bg-black border border-white/15 rounded-xl px-3.5 focus-within:border-white">
                <span className="text-neutral-500 text-sm mr-1">@</span>
                <input
                  id="onboard-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
                  minLength={VALIDATION_LIMITS.USERNAME_MIN}
                  maxLength={VALIDATION_LIMITS.USERNAME_MAX}
                  placeholder="minimal_lens"
                  className="w-full min-h-[46px] bg-transparent text-sm text-white placeholder:text-neutral-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="onboard-name" className="block text-xs font-medium text-neutral-300">
                Display Name
              </label>
              <input
                id="onboard-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value.slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX))}
                maxLength={VALIDATION_LIMITS.DISPLAY_NAME_MAX}
                placeholder="Your name"
                className="w-full min-h-[46px] bg-black border border-white/15 rounded-xl px-3.5 text-sm text-white placeholder:text-neutral-600 focus:border-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="onboard-bio" className="block text-xs font-medium text-neutral-300">
                Bio
              </label>
              <textarea
                id="onboard-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, VALIDATION_LIMITS.BIO_MAX))}
                maxLength={VALIDATION_LIMITS.BIO_MAX}
                placeholder="Visual notes, monochrome frames, and short films."
                className="w-full bg-black border border-white/15 rounded-xl p-3.5 text-sm text-white placeholder:text-neutral-600 focus:border-white focus:outline-none resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setIsPrivate(false)}
                className={`min-h-[52px] rounded-xl border p-3 text-left transition-colors ${
                  !isPrivate ? 'bg-white text-black border-white' : 'bg-black text-white border-white/15 hover:border-white/30'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Globe className="w-4 h-4" />
                  <span>Public Profile</span>
                </div>
                <p className={`text-[11px] mt-1 ${!isPrivate ? 'text-neutral-700' : 'text-neutral-400'}`}>
                  Anyone can view posts
                </p>
              </button>
              <button
                type="button"
                onClick={() => setIsPrivate(true)}
                className={`min-h-[52px] rounded-xl border p-3 text-left transition-colors ${
                  isPrivate ? 'bg-white text-black border-white' : 'bg-black text-white border-white/15 hover:border-white/30'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Lock className="w-4 h-4" />
                  <span>Private Profile</span>
                </div>
                <p className={`text-[11px] mt-1 ${isPrivate ? 'text-neutral-700' : 'text-neutral-400'}`}>
                  Approve followers first
                </p>
              </button>
            </div>

            {errorMsg && <p className="text-sm text-red-400">{errorMsg}</p>}

            <button
              type="submit"
              disabled={loading || uploadingPhoto}
              className="w-full min-h-[48px] rounded-xl bg-white text-black text-sm font-semibold flex items-center justify-center gap-2 hover:bg-neutral-200 transition-colors disabled:opacity-50"
            >
              <span>{loading ? 'Creating Profile...' : 'Enter WWLLDDD'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Case 3: Unauthenticated Login / Sign Up split screen
  return (
    <div className="min-h-screen bg-black text-white grid grid-cols-1 lg:grid-cols-12">
      {/* Editorial Monochrome Cover Panel */}
      <div className="relative lg:col-span-7 min-h-[260px] lg:min-h-screen overflow-hidden border-b lg:border-b-0 lg:border-r border-white/10">
        <img
          src={BRAND_COVER_IMAGE}
          alt="WWLLDDD architectural monochrome atrium"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/55 to-black/30" />
        <div className="relative z-10 h-full flex flex-col justify-between p-6 sm:p-10 lg:p-14">
          <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            WWLLDDD
          </div>
          <div className="max-w-lg space-y-3 pt-12 lg:pt-0">
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08] text-balance">
              Pure frames. Unfiltered motion.
            </h1>
            <p className="text-sm sm:text-base text-neutral-300 leading-relaxed max-w-md">
              Share photography, vertical Reels, and direct conversations in a quiet, distraction-free monochrome space.
            </p>
          </div>
        </div>
      </div>

      {/* Login & Sign Up Panel */}
      <div className="lg:col-span-5 flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          {/* Login vs Sign Up Segmented Tabs */}
          <div className="grid grid-cols-2 p-1 bg-neutral-950 border border-white/15 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                mode === 'login' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                mode === 'signup' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>

          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold tracking-tight">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="text-sm text-neutral-400">
              {mode === 'login'
                ? 'Sign in to access your feed, Reels, and direct chats.'
                : 'Join WWLLDDD with Google or email authentication.'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogleAuth}
            disabled={loading}
            className="w-full min-h-[48px] rounded-xl bg-white text-black text-sm font-semibold flex items-center justify-center gap-3 hover:bg-neutral-200 transition-colors disabled:opacity-50"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            <span>{mode === 'login' ? 'Continue with Google' : 'Sign up with Google'}</span>
          </button>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-white/15" />
            <button
              type="button"
              onClick={() => setAuthMethod(authMethod === 'google' ? 'email' : 'google')}
              className="text-xs text-neutral-400 hover:text-white transition-colors min-h-[44px] px-2"
            >
              {authMethod === 'google' ? 'Use email & password instead' : 'Hide email form'}
            </button>
            <div className="h-px flex-1 bg-white/15" />
          </div>

          {authMethod === 'email' && (
            <form onSubmit={handleEmailAuth} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="block text-xs font-medium text-neutral-300">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[46px] bg-neutral-950 border border-white/15 rounded-xl px-3.5 text-sm text-white placeholder:text-neutral-600 focus:border-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="auth-password" className="block text-xs font-medium text-neutral-300">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full min-h-[46px] bg-neutral-950 border border-white/15 rounded-xl pl-3.5 pr-12 text-sm text-white placeholder:text-neutral-600 focus:border-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className={`w-full min-h-[48px] rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 ${
                  nativeApp
                    ? 'bg-white text-black hover:bg-neutral-200'
                    : 'border border-white/25 bg-neutral-950 text-white hover:bg-white/10'
                }`}
              >
                {loading
                  ? 'Authenticating...'
                  : mode === 'login'
                    ? 'Login with Email'
                    : 'Create Account'}
              </button>
            </form>
          )}

          {errorMsg && (
            <div className="border border-red-500/40 bg-red-950/30 rounded-xl p-3.5 text-xs text-red-300 leading-relaxed">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="border border-white/25 bg-neutral-950 rounded-xl p-3.5 text-xs text-neutral-200 leading-relaxed">
              {infoMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
