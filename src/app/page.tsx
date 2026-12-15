import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Film,
  ImagePlus,
  Layers,
  Mic,
  Network,
  Sparkles,
  Upload,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { LandingPreview } from '@/components/LandingPreview';
import { getCurrentUser } from '@/lib/auth';
import { SUBJECT_META } from '@/lib/subjects';
import { SubjectIcon } from '@/components/SubjectIcon';
import { cn } from '@/lib/utils';

export default async function HomePage() {
  const user = await getCurrentUser();
  const featuredSubjects = Object.values(SUBJECT_META).slice(0, 6);

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-paper-border bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/">
            <Logo />
          </Link>
          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-sm font-semibold text-white shadow-soft transition hover:bg-forest-hover"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-ink-secondary transition hover:bg-paper-linen hover:text-ink"
                >
                  Log in
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-sm font-semibold text-white shadow-soft transition hover:bg-forest-hover"
                >
                  Get started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:pb-24 lg:pt-20">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-6 lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-forest-border bg-forest-tint px-3 py-1 text-xs font-semibold text-forest">
              <Sparkles className="h-3.5 w-3.5 text-ochre" />
              Class 1–12 Textbook Tutor
            </span>
            <h1 className="font-serif text-4xl font-semibold leading-[1.12] tracking-tight text-ink sm:text-5xl">
              Every textbook chapter, explained clearly.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-ink-secondary">
              Study directly from your Class 1–12 textbooks with page citations, concept boards,
              flashcards, and quizzes. Ask by text, image, video, or voice — and inspect the exact
              source page.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={user ? '/dashboard' : '/signup'}
                className="inline-flex items-center gap-2 rounded-xl bg-forest px-6 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-forest-hover"
              >
                {user ? 'Continue studying' : 'Create student account'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!user && (
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-paper-strong bg-white px-5 py-3 text-sm font-semibold text-ink transition hover:border-forest-border hover:bg-paper-linen"
                >
                  Try demo student
                </Link>
              )}
            </div>
            <p className="text-xs text-ink-muted">
              Pre-loaded with Class 1–12 curriculum chapters · Upload your own PDF, TXT, or Markdown notes.
            </p>
          </div>

          <div className="lg:col-span-6">
            <LandingPreview />
          </div>
        </div>
      </section>

      {/* Core Pillars */}
      <section className="border-y border-paper-border bg-paper-linen/55 py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-paper-border bg-white p-6 shadow-soft">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-forest-tint text-forest">
                <BookOpen className="h-5 w-5" />
              </div>
              <h2 className="mt-4 font-serif text-xl font-semibold text-ink">
                Grounded in your textbooks
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Browse chapters subject-wise or upload your own textbook PDFs. Every answer links
                directly to the cited page.
              </p>
            </div>

            <div className="rounded-2xl border border-paper-border bg-white p-6 shadow-soft">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-ochre-tint text-ochre">
                <Mic className="h-5 w-5" />
              </div>
              <h2 className="mt-4 font-serif text-xl font-semibold text-ink">
                Ask in text, image, video, or voice
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Type a question, attach a notebook photo or short video clip, or speak aloud with
                live transcription.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-medium text-ink-muted">
                <span className="inline-flex items-center gap-1 rounded-md bg-paper-linen px-2 py-0.5"><ImagePlus className="h-3 w-3" /> Image</span>
                <span className="inline-flex items-center gap-1 rounded-md bg-paper-linen px-2 py-0.5"><Film className="h-3 w-3" /> Video</span>
                <span className="inline-flex items-center gap-1 rounded-md bg-paper-linen px-2 py-0.5"><Mic className="h-3 w-3" /> Voice</span>
                <span className="inline-flex items-center gap-1 rounded-md bg-paper-linen px-2 py-0.5"><Upload className="h-3 w-3" /> PDF</span>
              </div>
            </div>

            <div className="rounded-2xl border border-paper-border bg-white p-6 shadow-soft">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E9F0FA] text-[#234B8A]">
                <Network className="h-5 w-5" />
              </div>
              <h2 className="mt-4 font-serif text-xl font-semibold text-ink">
                Five study formats
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Switch any answer between Clear Explanation, Step-by-Step, Visual Diagram,
                Flashcards, and Quick Quiz — or open it on the Concept Board.
              </p>
              <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-forest">
                <Layers className="h-3.5 w-3.5" /> Plus audio read-aloud & saved study notes
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Subjects Preview */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
              Organized neatly by standard & subject
            </h2>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Sign in to unlock tailored shelves for your class — plus full search across earlier standards.
            </p>
          </div>
          <Link
            href={user ? '/subjects' : '/signup'}
            className="inline-flex items-center gap-1 text-sm font-semibold text-forest hover:underline"
          >
            Explore all subjects <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {featuredSubjects.map((s) => (
            <div
              key={s.slug}
              className="flex items-start gap-3.5 rounded-2xl border border-paper-border bg-white p-4 shadow-soft"
            >
              <span className={cn('mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border', s.badgeClass)}>
                <SubjectIcon slug={s.slug} className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-ink">{s.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{s.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-paper-border bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-ink-muted sm:px-6 lg:px-8">
          <Logo />
          <div className="flex flex-wrap items-center gap-4">
            <p>Class 1–12 textbook study workspace with page citations.</p>
            <Link
              href={user?.role === 'developer' ? '/dev' : '/dev/login'}
              className="rounded-lg border border-paper-border px-2.5 py-1 font-medium text-ink-secondary transition hover:border-slate-400 hover:text-ink"
            >
              Developer Portal
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
