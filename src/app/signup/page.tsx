import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Check } from 'lucide-react';
import { getCurrentUser } from '@/lib/auth';
import { Logo } from '@/components/Logo';
import { SignupForm } from '@/components/auth/SignupForm';

const PERKS = [
  'Subject-wise textbook shelf tailored to Class 1–12',
  'Upload your own PDF, TXT, or Markdown chapters for instant RAG indexing',
  'Ask in text, image, video (with keyframe extraction), or voice',
  'Flip any answer into Story, Steps, Diagram, Flashcards, Quiz, or Analogy',
];

export default async function SignupPage() {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');

  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      <aside className="bg-scholar-grid hidden flex-col justify-between bg-forest p-10 text-white lg:col-span-5 lg:flex">
        <Link href="/">
          <Logo inverted />
        </Link>

        <div className="space-y-6">
          <h2 className="font-serif text-3xl font-semibold leading-snug">
            A calm, smart study desk built around your class.
          </h2>
          <ul className="space-y-3 text-sm text-white/90">
            {PERKS.map((p, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F3B85A]/20 text-[#F3B85A]">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span className="leading-relaxed">{p}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-white/60">Change your standard or learning style anytime in Profile.</p>
      </aside>

      <main className="flex flex-col items-center justify-center bg-paper px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="mb-7 lg:hidden">
          <Link href="/">
            <Logo />
          </Link>
        </div>
        <SignupForm />
      </main>
    </div>
  );
}
