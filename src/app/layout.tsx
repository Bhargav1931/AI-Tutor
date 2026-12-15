import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Bookspark — Adaptive AI Textbook Tutor',
  description:
    'Textbook-grounded RAG learning studio for Class 1–12 students. Ask via text, image, video, or voice and get standard-adapted explanations with page citations.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-paper font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
