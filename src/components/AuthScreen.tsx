import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Loader2 } from 'lucide-react';
import { api } from '../api';
import { KokoMascot } from './KokoMascot';

interface AuthScreenProps {
  onBack: () => void;
  onAuthenticated: () => Promise<void>;
}

export function AuthScreen({ onBack, onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'signup') {
        await api.register({ name: name.trim(), email: email.trim(), password });
      } else {
        await api.login({ email: email.trim(), password });
      }
      await onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f5ff] dark:bg-[#120e1e] text-[#1f1933] dark:text-[#f2efff] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#5c517a] dark:text-[#c4b8e6] hover:text-[#2e1760] dark:hover:text-white mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Welcome</span>
        </button>

        <div className="bg-white dark:bg-[#1c1630] rounded-3xl shadow-lg border border-[#e6defc] dark:border-[#322752] p-8">
          <div className="flex flex-col items-center text-center mb-7">
            <KokoMascot size="md" className="rounded-2xl border border-[#e6defc] mb-3" />
            <h1 className="font-display font-bold text-2xl text-[#2e1760] dark:text-white">
              {mode === 'signup' ? 'Create your Koko account' : 'Welcome back to Koko'}
            </h1>
            <p className="text-sm text-[#645a80] dark:text-[#b4a9d4] mt-1">
              Learn. Grow. Achieve.
            </p>
          </div>

          {/* Mode switch */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#f2edff] dark:bg-[#271e42] rounded-xl mb-6" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white dark:bg-[#3a2d61] text-[#2e1760] dark:text-white shadow-sm'
                  : 'text-[#645a80] dark:text-[#b4a9d4] hover:text-[#2e1760] dark:hover:text-white'
              }`}
            >
              Sign Up
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white dark:bg-[#3a2d61] text-[#2e1760] dark:text-white shadow-sm'
                  : 'text-[#645a80] dark:text-[#b4a9d4] hover:text-[#2e1760] dark:hover:text-white'
              }`}
            >
              Login
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-name" className="block text-sm font-medium text-[#372d54] dark:text-[#ded7f5] mb-1.5">
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-4 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] text-[#1f1933] dark:text-white placeholder:text-[#9186ad] focus:border-[#6b3fd4] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-[#372d54] dark:text-[#ded7f5] mb-1.5">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="w-full px-4 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] text-[#1f1933] dark:text-white placeholder:text-[#9186ad] focus:border-[#6b3fd4] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium text-[#372d54] dark:text-[#ded7f5] mb-1.5">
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
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className="w-full pl-4 pr-11 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] text-[#1f1933] dark:text-white placeholder:text-[#9186ad] focus:border-[#6b3fd4] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6e648a] hover:text-[#2e1760] dark:hover:text-white p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div role="alert" className="rounded-xl bg-[#fef2f2] dark:bg-[#3a1a22] border border-[#f8c7ce] dark:border-[#6f2c3c] px-4 py-3 text-sm text-[#991b1b] dark:text-[#fecdd3]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-[#6b3fd4] hover:bg-[#592eb5] disabled:opacity-60 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm mt-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{mode === 'signup' ? 'Sign Up' : 'Login'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
