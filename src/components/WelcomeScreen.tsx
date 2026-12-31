import { useState } from 'react';
import { ArrowRight, BookOpen, Eye, HandMetal, MessageSquareText } from 'lucide-react';
import { KOKO_HERO_SRC, KokoMascot } from './KokoMascot';

interface WelcomeScreenProps {
  onGetStarted: () => void;
}

export function WelcomeScreen({ onGetStarted }: WelcomeScreenProps) {
  const [heroError, setHeroError] = useState(false);

  return (
    <div className="min-h-screen bg-[#f7f5ff] dark:bg-[#120e1e] text-[#1f1933] dark:text-[#f2efff] flex flex-col">
      <header className="max-w-6xl w-full mx-auto px-6 py-6 flex items-center justify-between gap-8">
        <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
          <KokoMascot size="xs" className="rounded-xl border border-[#e5ddfb]" />
          <span className="font-display font-bold text-xl tracking-tight text-[#2e1760] dark:text-white">
            Koko
          </span>
        </div>
        <button
          type="button"
          onClick={onGetStarted}
          className="px-5 py-2.5 rounded-xl bg-[#6b3fd4] hover:bg-[#592eb5] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
        >
          Get Started
        </button>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 lg:py-14 flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center w-full">
          {/* Left editorial welcome content */}
          <div className="lg:col-span-6 space-y-6">
            <div className="flex items-center gap-4">
              <KokoMascot size="lg" className="rounded-3xl shadow-md border border-[#e6defc]" />
              <div>
                <h1 className="font-display font-extrabold text-5xl sm:text-6xl tracking-tight text-[#2e1760] dark:text-white leading-none">
                  Koko
                </h1>
                <p className="mt-2 font-display font-semibold text-lg text-[#6b3fd4] dark:text-[#c6b3ff]">
                  Learn. Grow. Achieve.
                </p>
              </div>
            </div>

            <p className="text-lg sm:text-xl leading-relaxed text-[#473c66] dark:text-[#d7cff0] max-w-xl" style={{ textWrap: 'balance' }}>
              Your AI-powered learning companion for a more inclusive education.
            </p>

            <p className="text-base leading-relaxed text-[#645a80] dark:text-[#b4a9d4] max-w-xl">
              Designed for deaf and hard-of-hearing students to upload study materials, read visually with highlights, generate structured notes, ask an AI tutor, explore Indian Sign Language references, and track mastery at your own pace.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-2xl bg-[#6b3fd4] hover:bg-[#592eb5] text-white font-semibold text-base transition-colors cursor-pointer shadow-md"
              >
                <span>Get Started</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>

            <div className="pt-6 border-t border-[#e5ddfb] dark:border-[#2e244b] grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm text-[#4f446e] dark:text-[#c9bfe6]">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#6b3fd4] shrink-0" />
                <span>Smart Reader</span>
              </div>
              <div className="flex items-center gap-2">
                <MessageSquareText className="w-4 h-4 text-[#6b3fd4] shrink-0" />
                <span>AI Tutor</span>
              </div>
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#6b3fd4] shrink-0" />
                <span>Visual Mode</span>
              </div>
              <div className="flex items-center gap-2">
                <HandMetal className="w-4 h-4 text-[#6b3fd4] shrink-0" />
                <span>ISL Support</span>
              </div>
            </div>
          </div>

          {/* Right visual hero artwork */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl overflow-hidden bg-white dark:bg-[#1e1733] shadow-xl border border-[#e6defc] dark:border-[#362b57] aspect-[4/3]">
              {heroError ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-[#efeaff] to-[#ffffff] dark:from-[#261d42] dark:to-[#19132a]">
                  <KokoMascot size="xl" />
                  <p className="mt-4 font-display font-semibold text-[#2e1760] dark:text-white">
                    Visual-First Inclusive Learning
                  </p>
                </div>
              ) : (
                <img
                  src={KOKO_HERO_SRC}
                  alt="Koko AI robot wearing headphones reading a visual learning book surrounded by clean diagrams"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroError(true)}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
