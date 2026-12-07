import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, pushToast } = useStore();
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword } = useAuth();

  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  if (!authModalOpen) return null;

  const handleGoogle = async () => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      await signInWithGoogle();
      setAuthModalOpen(false);
      pushToast('Signed in to your NEXORA account.', 'success');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      if (mode === 'forgot') {
        await resetPassword(email);
        setInfoMsg('Password reset link sent to your email address.');
      } else if (mode === 'signup') {
        if (password.length < 6) {
          setErrorMsg('Password must be at least 6 characters.');
          setSubmitting(false);
          return;
        }
        await signUpWithEmail(name, email, password);
        setInfoMsg(
          'Account created. Please check your inbox to verify your email address, or sign in with Google for immediate verified access.'
        );
      } else {
        await signInWithEmail(email, password);
        setAuthModalOpen(false);
        pushToast('Welcome back to NEXORA.', 'success');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      if (msg.includes('operation-not-allowed')) {
        setErrorMsg(
          'Email/Password sign-in is not yet enabled in Firebase Console (Authentication -> Sign-in method -> Email/Password). Please use Google Sign-In below.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Account authentication"
    >
      <div className="bg-white border border-[#E6E2DA] w-full max-w-md p-7 relative shadow-2xl">
        <button
          type="button"
          onClick={() => setAuthModalOpen(false)}
          aria-label="Close sign in modal"
          className="absolute top-4 right-4 p-2 text-[#52504C] hover:text-[#0B0B0D] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <p className="text-xs tracking-[0.2em] text-[#B8934A]">NEXORA ACCOUNT</p>
        <h2 className="mt-1 font-display text-3xl text-[#0B0B0D]">
          {mode === 'login' ? 'Sign In' : mode === 'signup' ? 'Create Account' : 'Reset Password'}
        </h2>
        <p className="mt-1 text-xs text-[#52504C]">
          Access saved addresses, wishlist, verified checkout, and order tracking.
        </p>

        <div className="mt-5">
          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogle}
            className="w-full py-2.5 px-4 bg-[#0B0B0D] text-white text-sm font-medium hover:bg-[#232327] transition-colors disabled:opacity-50 cursor-pointer"
          >
            Continue with Google
          </button>
        </div>

        <div className="my-5 flex items-center gap-3 text-xs text-[#8A857C]">
          <div className="flex-1 h-px bg-[#E6E2DA]" />
          <span>or with email</span>
          <div className="flex-1 h-px bg-[#E6E2DA]" />
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 bg-[#FDF2F2] border border-[#E8C5C5] text-xs text-[#8E2A22]">
            {errorMsg}
          </div>
        )}
        {infoMsg && (
          <div className="mb-4 p-3 bg-[#F3F8F4] border border-[#C6DFCB] text-xs text-[#245A31]">
            {infoMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium text-[#3A3835] mb-1">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#3A3835] mb-1">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
            />
          </div>

          {mode !== 'forgot' && (
            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#3A3835] mb-1">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 border border-[#0B0B0D] text-[#0B0B0D] text-sm font-medium hover:bg-[#0B0B0D] hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In with Email'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Send Reset Link'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs text-[#52504C]">
          {mode === 'login' ? (
            <>
              <button type="button" onClick={() => setMode('signup')} className="hover:text-[#0B0B0D] underline cursor-pointer">
                Create an account
              </button>
              <button type="button" onClick={() => setMode('forgot')} className="hover:text-[#0B0B0D] underline cursor-pointer">
                Forgot password?
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setMode('login')} className="hover:text-[#0B0B0D] underline cursor-pointer">
              Back to Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
