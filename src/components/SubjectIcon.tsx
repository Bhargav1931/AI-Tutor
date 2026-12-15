import {
  Atom,
  BookOpen,
  BookOpenText,
  Calculator,
  Cpu,
  FlaskConical,
  Globe,
  HelpCircle,
  Layers,
  Leaf,
  Lightbulb,
  ListOrdered,
  Network,
  Sparkles,
  TestTube2,
} from 'lucide-react';
import type { AnswerMode, SubjectSlug } from '@/types';

export function SubjectIcon({ slug, className = 'h-4 w-4' }: { slug: SubjectSlug | string; className?: string }) {
  switch (slug) {
    case 'science':
      return <FlaskConical className={className} />;
    case 'mathematics':
      return <Calculator className={className} />;
    case 'physics':
      return <Atom className={className} />;
    case 'chemistry':
      return <TestTube2 className={className} />;
    case 'biology':
      return <Leaf className={className} />;
    case 'social-studies':
      return <Globe className={className} />;
    case 'english':
      return <BookOpen className={className} />;
    case 'computer-science':
      return <Cpu className={className} />;
    default:
      return <BookOpenText className={className} />;
  }
}

export function ModeIcon({ mode, className = 'h-4 w-4' }: { mode: AnswerMode; className?: string }) {
  switch (mode) {
    case 'explain':
      return <Sparkles className={className} />;
    case 'story':
      return <BookOpenText className={className} />;
    case 'steps':
      return <ListOrdered className={className} />;
    case 'diagram':
      return <Network className={className} />;
    case 'flashcards':
      return <Layers className={className} />;
    case 'quiz':
      return <HelpCircle className={className} />;
    case 'analogy':
      return <Lightbulb className={className} />;
  }
}
