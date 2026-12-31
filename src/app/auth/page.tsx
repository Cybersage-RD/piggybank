'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail, PiggyBank, ShieldCheck, Smartphone } from 'lucide-react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirebaseServices } from '@/lib/firebase';

export default function AuthPage() {
  const [method, setMethod] = useState<'email' | 'phone'>('email');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('+91 ');
  const [otp, setOtp] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const services = getFirebaseServices();
    if (!services) {
      setStatus(
        'Firebase Web config not set — use Sandbox Demo Mode on the Dashboard or configure .env.local and the Firebase Emulator Suite.',
      );
      return;
    }
    try {
      if (method === 'email') {
        if (mode === 'signup') {
          await createUserWithEmailAndPassword(services.auth, email, password);
          setStatus('Account created! Redirect to Dashboard to create a wallet.');
        } else {
          await signInWithEmailAndPassword(services.auth, email, password);
          setStatus('Signed in successfully via Firebase Auth.');
        }
      } else {
        setStatus(
          'Phone OTP uses Firebase reCAPTCHA verifier in production; configure a test phone number in Firebase Auth Emulator.',
        );
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Authentication failed.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-emerald-600 dark:text-slate-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
        </Link>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-elevated dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <PiggyBank className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">PiggyBank Auth</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Email/Password &amp; Phone OTP via Firebase Auth
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setMethod('email')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                method === 'email'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-500'
              }`}
            >
              <Mail className="h-3.5 w-3.5" /> Email
            </button>
            <button
              type="button"
              onClick={() => setMethod('phone')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                method === 'phone'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-500'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" /> Phone OTP
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {method === 'email' ? (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  {mode === 'signin' ? 'Sign In' : 'Create Account'}
                </button>
                <p className="text-center text-xs text-slate-500">
                  {mode === 'signin' ? 'New to PiggyBank?' : 'Already have an account?'}{' '}
                  <button
                    type="button"
                    onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
                    className="font-semibold text-emerald-600 hover:underline"
                  >
                    {mode === 'signin' ? 'Sign up' : 'Sign in'}
                  </button>
                </p>
              </>
            ) : (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium">Mobile Number</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98200 00000"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">6-Digit OTP (optional)</label>
                  <input
                    type="text"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••••"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-center font-mono text-sm tracking-[0.4em] dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Send / Verify Phone OTP
                </button>
              </>
            )}
          </form>

          {status && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{status}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
