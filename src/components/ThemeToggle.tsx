import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface ThemeToggleProps {
  variant?: 'header' | 'drawer';
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ variant = 'header', className = '' }) => {
  const { isDark, toggleTheme } = useTheme();

  if (variant === 'drawer') {
    return (
      <div
        className={`flex items-center justify-between py-2 ${className}`}
      >
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-200">
          {isDark ? (
            <Moon className="w-4 h-4 text-[#FBBF24]" />
          ) : (
            <Sun className="w-4 h-4 text-amber-700" />
          )}
          <span>{isDark ? 'Dark mode' : 'Light mode'}</span>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          role="switch"
          aria-checked={isDark}
          className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full bg-slate-300 dark:bg-[#0B3D91] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3D91]"
        >
          <span
            className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transform transition-transform duration-200 mt-0.5 ${
              isDark ? 'translate-x-5.5' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      id="theme-toggle-btn"
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`w-10 h-10 flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#0B1324] dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors duration-150 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3D91] ${className}`}
    >
      {isDark ? (
        <Sun className="w-[18px] h-[18px]" strokeWidth={2} />
      ) : (
        <Moon className="w-[18px] h-[18px]" strokeWidth={2} />
      )}
    </button>
  );
};
