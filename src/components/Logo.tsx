import { cn } from '@/lib/utils';

interface LogoProps {
  inverted?: boolean;
  compact?: boolean;
  className?: string;
}

export function Logo({ inverted = false, compact = false, className }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span
        className={cn(
          'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors',
          inverted
            ? 'border-white/20 bg-white/10 text-white'
            : 'border-forest/15 bg-forest text-white shadow-soft'
        )}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3.5 6.5C3.5 5.67 4.17 5 5 5H8.8C10.57 5 12 6.43 12 8.2V19C12 17.78 11.02 16.8 9.8 16.8H5C4.17 16.8 3.5 16.13 3.5 15.3V6.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M20.5 6.5C20.5 5.67 19.83 5 19 5H15.2C13.43 5 12 6.43 12 8.2V19C12 17.78 12.98 16.8 14.2 16.8H19C19.83 16.8 20.5 16.13 20.5 15.3V6.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M12 1.2L12.7 3.1L14.6 3.8L12.7 4.5L12 6.4L11.3 4.5L9.4 3.8L11.3 3.1L12 1.2Z"
            fill="#F3B85A"
          />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              'font-serif text-xl font-semibold tracking-tight',
              inverted ? 'text-white' : 'text-ink'
            )}
          >
            Bookspark
          </span>
          <span
            className={cn(
              'mt-0.5 text-[10px] font-medium uppercase tracking-[0.14em]',
              inverted ? 'text-white/70' : 'text-ink-muted'
            )}
          >
            AI Textbook Tutor
          </span>
        </span>
      )}
    </span>
  );
}
