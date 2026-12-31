import { useState } from 'react';
import { Check, LogOut } from 'lucide-react';
import type { UserProfile } from '../types';
import { KokoMascot } from './KokoMascot';

interface SettingsScreenProps {
  user: UserProfile;
  onSaveSettings: (patch: Partial<UserProfile>) => Promise<void>;
  onLogout: () => Promise<void>;
}

const LANGUAGES = ['English', 'Hindi', 'Tamil', 'Telugu', 'Marathi', 'Bengali'];

export function SettingsScreen({ user, onSaveSettings, onLogout }: SettingsScreenProps) {
  const [name, setName] = useState(user.name);
  const [language, setLanguage] = useState(user.language);
  const [theme, setTheme] = useState<'light' | 'dark'>(user.theme);
  const [highContrast, setHighContrast] = useState(user.highContrast);
  const [fontSize, setFontSize] = useState(user.fontSize);
  const [mastered, setMastered] = useState(user.masteryThresholds.mastered);
  const [revision, setRevision] = useState(user.masteryThresholds.revision);
  const [studyReminders, setStudyReminders] = useState(user.notifications.studyReminders);
  const [quizFeedback, setQuizFeedback] = useState(user.notifications.quizFeedback);
  const [weeklyDigest, setWeeklyDigest] = useState(user.notifications.weeklyDigest);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  async function handleSave() {
    setError('');
    setSavedMsg('');
    if (revision >= mastered) {
      setError('Revision threshold must be lower than the Mastery threshold.');
      return;
    }
    setSaving(true);
    try {
      await onSaveSettings({
        name: name.trim() || user.name,
        language,
        theme,
        highContrast,
        fontSize,
        masteryThresholds: { mastered, revision },
        notifications: { studyReminders, quizFeedback, weeklyDigest },
      });
      setSavedMsg('Settings saved to your account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Profile Information */}
      <section className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-6 shadow-sm space-y-4">
        <h2 className="font-display font-bold text-lg text-[#2e1760] dark:text-white">
          Profile Information
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-name" className="block text-sm font-medium mb-1.5">
              Full name
            </label>
            <input
              id="set-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166]"
            />
          </div>
          <div>
            <label htmlFor="set-email" className="block text-sm font-medium mb-1.5">
              Email address
            </label>
            <input
              id="set-email"
              type="email"
              value={user.email}
              disabled
              className="w-full px-4 py-2.5 rounded-xl bg-[#f3f0fa] dark:bg-[#19132a] border border-[#e5ddfb] dark:border-[#322752] text-[#6e648a]"
            />
          </div>
        </div>
      </section>

      {/* Language & Appearance */}
      <section className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-6 shadow-sm space-y-5">
        <h2 className="font-display font-bold text-lg text-[#2e1760] dark:text-white">
          Language &amp; Appearance
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-lang" className="block text-sm font-medium mb-1.5">
              Learning Language
            </label>
            <select
              id="set-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166]"
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="set-font" className="block text-sm font-medium mb-1.5 tabular-nums">
              Default Reader Font Size ({fontSize}px)
            </label>
            <input
              id="set-font"
              type="range"
              min={14}
              max={24}
              step={2}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-full accent-[#6b3fd4] mt-3"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer ${
              theme === 'light'
                ? 'bg-[#efeaff] border-[#6b3fd4] text-[#462390]'
                : 'border-[#dcd2fa] dark:border-[#3e3166]'
            }`}
          >
            Light Mode
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer ${
              theme === 'dark'
                ? 'bg-[#34265c] border-[#8057ec] text-white'
                : 'border-[#dcd2fa] dark:border-[#3e3166]'
            }`}
          >
            Dark Mode
          </button>
          <label className="inline-flex items-center gap-2 ml-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={highContrast}
              onChange={(e) => setHighContrast(e.target.checked)}
              className="w-4 h-4 accent-[#6b3fd4]"
            />
            <span>High contrast reading surface</span>
          </label>
        </div>
      </section>

      {/* Mastery Calculation Thresholds */}
      <section className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-6 shadow-sm space-y-4">
        <h2 className="font-display font-bold text-lg text-[#2e1760] dark:text-white">
          Quiz Mastery Thresholds
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-mastered" className="block text-sm font-medium mb-1.5">
              Mastered at (%)
            </label>
            <input
              id="set-mastered"
              type="number"
              min={60}
              max={100}
              value={mastered}
              onChange={(e) => setMastered(Number(e.target.value))}
              className="w-full px-4 py-2.5 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="set-revision" className="block text-sm font-medium mb-1.5">
              Completed / Revision at (%)
            </label>
            <input
              id="set-revision"
              type="number"
              min={30}
              max={95}
              value={revision}
              onChange={(e) => setRevision(Number(e.target.value))}
              className="w-full px-4 py-2.5 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] tabular-nums"
            />
          </div>
        </div>
      </section>

      {/* Notification Preferences */}
      <section className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-6 shadow-sm space-y-3">
        <h2 className="font-display font-bold text-lg text-[#2e1760] dark:text-white">
          Notification Preferences
        </h2>
        {[
          { label: 'Visual study reminders', checked: studyReminders, set: setStudyReminders },
          { label: 'Quiz completion feedback summaries', checked: quizFeedback, set: setQuizFeedback },
          { label: 'Weekly learning progress digest', checked: weeklyDigest, set: setWeeklyDigest },
        ].map((item) => (
          <label key={item.label} className="flex items-center justify-between gap-4 py-1.5 text-sm cursor-pointer">
            <span>{item.label}</span>
            <input
              type="checkbox"
              checked={item.checked}
              onChange={(e) => item.set(e.target.checked)}
              className="w-4 h-4 accent-[#6b3fd4]"
            />
          </label>
        ))}
      </section>

      {error && (
        <p role="alert" className="text-sm text-[#b91c1c] dark:text-[#fda4af] font-medium">
          {error}
        </p>
      )}
      {savedMsg && (
        <p role="status" className="text-sm text-[#177e63] dark:text-[#6fd9bb] font-medium">
          {savedMsg}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#6b3fd4] hover:bg-[#592eb5] text-white text-sm font-semibold cursor-pointer"
        >
          <Check className="w-4 h-4" />
          <span>{saving ? 'Saving…' : 'Save Settings'}</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#f8c7ce] dark:border-[#6f2c3c] text-[#991b1b] dark:text-[#fecdd3] text-sm font-semibold hover:bg-[#fef2f2] dark:hover:bg-[#3a1a22] cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>

      {/* About Koko */}
      <section className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-6 shadow-sm flex items-start gap-4">
        <KokoMascot size="sm" className="border border-[#ece5ff]" />
        <div>
          <h2 className="font-display font-bold text-base text-[#2e1760] dark:text-white">
            About Koko — Learn. Grow. Achieve.
          </h2>
          <p className="text-sm text-[#645a80] dark:text-[#b4a9d4] mt-1 leading-relaxed">
            Koko is an inclusive, visual-first learning platform created primarily for deaf and hard-of-hearing students. Important learning information is delivered visually through clear text, structured notes, labelled diagrams, synchronized captions, and verified Indian Sign Language reference guides.
          </p>
        </div>
      </section>
    </div>
  );
}
