import { useState } from 'react';
import { BookOpen } from 'lucide-react';

export const KOKO_MASCOT_SRC = '/src/assets/images/koko_mascot_1798703455278.jpg';
export const KOKO_HERO_SRC = '/src/assets/images/koko_welcome_hero_1798703456463.jpg';

interface KokoMascotProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  alt?: string;
}

const sizeMap = {
  xs: 'w-9 h-9',
  sm: 'w-12 h-12',
  md: 'w-16 h-16',
  lg: 'w-28 h-28',
  xl: 'w-40 h-40',
};

export function KokoMascot({ size = 'md', className = '', alt = 'Koko AI robot mascot wearing headphones and reading a book' }: KokoMascotProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${sizeMap[size]} rounded-2xl bg-lavender-100 dark:bg-lavender-900/60 flex items-center justify-center text-lavender-700 dark:text-lavender-200 shrink-0 ${className}`}
        role="img"
        aria-label={alt}
      >
        <BookOpen className="w-1/2 h-1/2" />
      </div>
    );
  }

  return (
    <img
      src={KOKO_MASCOT_SRC}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeMap[size]} object-cover rounded-2xl bg-white shadow-sm shrink-0 ${className}`}
    />
  );
}
