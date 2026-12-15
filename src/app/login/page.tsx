import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BookOpen } from 'lucide-react';
import { getCurrentUser } from '@/lib/auth';
import { Logo } from '@/components/Logo';
import { LoginForm } from '@/components/auth/LoginForm';

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');

  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Left Scholarly Panel */}
      <aside className="bg-scholar-grid hidden flex-col justify-between bg-forest p-10 text-white lg:col-span-5 lg:flex">
        <Link href="/">
          <Logo inverted />
        </Link>

        <div className="space-y-6">
          <h2 className="font-serif text-3xl font-semibold leading-snug">
            Pick up right where your last chapter left off.
          </h2>
          <p className="max-w-sm text-sm leading-relaxed text-white/80">
            Access your class textbooks subject-wise, inspect cited passages, and flip any answer
            into stories, diagrams, flashcards, or quizzes.
          </p>

          <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#F3B85A]">
              <BookOpen className="h-3.5 w-3.5" /> Grounded Citation Preview
            </p>
            <p className="mt-2 font-serif text-sm leading-relaxed text-white/95">
              “Spreading the same force over a larger area lowers pressure — that is why school bags
              use broad straps and sharp knives slice effortlessly.”
            </p>
            <p className="mt-2 font-mono text-[11px] text-white/70">
              Science · Class 8 · Force & Pressure · p. 136
            </p>
          </div>
        </div>

        <p className="text-xs text-white/60">Bookspark · Adaptive AI Textbook Tutor</p>
      </aside>

      {/* Right Form Panel */}
      <main className="flex flex-col items-center justify-center bg-paper px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="mb-8 lg:hidden">
          <Link href="/">
            <Logo />
          </Link>
        </div>
        <LoginForm />
      </main>
    </div>
  );
}
