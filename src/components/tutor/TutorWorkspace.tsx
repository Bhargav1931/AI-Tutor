'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  BookOpen,
  Cpu,
  FileAudio,
  Film,
  Loader2,
  MessageSquarePlus,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AnswerMode,
  ChatMessage,
  Citation,
  Conversation,
  MessageAttachment,
  ModelSelectionId,
  SubjectSlug,
  TextbookChapter,
  TutorAnswer,
} from '@/types';
import { useUser } from '@/components/UserContext';
import { MODEL_CATALOG } from '@/lib/models';
import { ALL_STANDARDS, formatStandard, getTierForStandard } from '@/lib/standards';
import { ALL_SUBJECT_SLUGS, getSubjectMeta, getSubjectsForStandard } from '@/lib/subjects';
import { getStarterPromptsForStandard } from '@/data/textbooks';
import { cn, formatBytes, formatRelativeTime } from '@/lib/utils';
import { ModeIcon, SubjectIcon } from '@/components/SubjectIcon';
import { AnswerCard } from './AnswerCard';
import { CitationDrawer } from './CitationDrawer';
import { PromptComposer } from './PromptComposer';

interface ConversationSummary {
  id: string;
  title: string;
  standard: number;
  subjectSlug: SubjectSlug | 'all';
  chapterId?: string;
  chapterTitle?: string;
  messageCount: number;
  updatedAt: string;
}

interface TutorWorkspaceProps {
  initialConversations: ConversationSummary[];
  chapters: Array<
    Pick<TextbookChapter, 'id' | 'standard' | 'subjectSlug' | 'title' | 'chapterNumber' | 'source'>
  >;
  needsHydration?: boolean;
}

export function TutorWorkspace({
  initialConversations,
  chapters: initialChapters,
  needsHydration = false,
}: TutorWorkspaceProps) {
  const { user, engine, setUser } = useUser();
  const searchParams = useSearchParams();

  const [historyOpen, setHistoryOpen] = useState(true);
  const [conversations, setConversations] = useState<ConversationSummary[]>(initialConversations);
  const [chapters, setChapters] = useState(initialChapters);
  const [activeConv, setActiveConv] = useState<Conversation | null>(null);
  const [loadingConv, setLoadingConv] = useState(false);

  // Scope state
  const [standard, setStandard] = useState<number>(user.standard);
  const [subjectSlug, setSubjectSlug] = useState<SubjectSlug | 'all'>('all');
  const [chapterId, setChapterId] = useState<string | undefined>(undefined);
  const [includeOtherStandards, setIncludeOtherStandards] = useState(false);
  const [selectedModel, setSelectedModel] = useState<ModelSelectionId>(
    user.preferredModel || 'auto'
  );

  // Hydrate when rendered via cookie-blocked iframe fallback
  useEffect(() => {
    if (!needsHydration) return;
    Promise.all([
      fetch('/api/chat/conversations', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
      fetch('/api/textbooks', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
    ]).then(([cData, tData]) => {
      if (cData?.conversations) setConversations(cData.conversations);
      if (tData?.chapters) setChapters(tData.chapters);
    });
  }, [needsHydration]);

  // Composer state
  const [prompt, setPrompt] = useState('');
  const [mode, setMode] = useState<AnswerMode>(user.preferredMode || 'explain');
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [sending, setSending] = useState(false);
  const [transformingId, setTransformingId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [activeCitation, setActiveCitation] = useState<Citation | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const initAppliedRef = useRef(false);

  // Apply URL query parameters on initial mount (when launched from reader/dashboard)
  useEffect(() => {
    if (initAppliedRef.current) return;
    initAppliedRef.current = true;
    const pSubject = searchParams.get('subject');
    const pChapter = searchParams.get('chapter');
    const pPrompt = searchParams.get('prompt') || searchParams.get('q');
    const pMode = searchParams.get('mode') as AnswerMode | null;
    const pChat = searchParams.get('chat');

    if (pChat) {
      loadConversation(pChat);
      return;
    }
    if (pSubject && (pSubject === 'all' || ALL_SUBJECT_SLUGS.includes(pSubject as SubjectSlug))) {
      setSubjectSlug(pSubject as SubjectSlug | 'all');
    }
    if (pChapter) {
      const found = chapters.find((c) => c.id === pChapter);
      if (found) {
        setChapterId(found.id);
        setSubjectSlug(found.subjectSlug);
        setStandard(found.standard);
      }
    }
    if (pMode) setMode(pMode);
    if (pPrompt) setPrompt(pPrompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Collapse history drawer on small screens initially
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setHistoryOpen(false);
    }
  }, []);

  const refreshHistory = useCallback(async () => {
    const res = await fetch('/api/chat/conversations', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { conversations: ConversationSummary[] };
      setConversations(data.conversations);
    }
  }, []);

  async function loadConversation(id: string) {
    setLoadingConv(true);
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/chat/conversations/${id}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not open chat.');
      const data = (await res.json()) as { conversation: Conversation };
      setActiveConv(data.conversation);
      setStandard(data.conversation.standard);
      setSubjectSlug(data.conversation.subjectSlug);
      setChapterId(data.conversation.chapterId);
      setIncludeOtherStandards(data.conversation.includeOtherStandards);
      if (window.innerWidth < 1024) setHistoryOpen(false);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to load chat.');
    } finally {
      setLoadingConv(false);
    }
  }

  function startNewChat() {
    setActiveConv(null);
    setChapterId(undefined);
    setSubjectSlug('all');
    setStandard(user.standard);
    setAttachments([]);
    setErrorBanner(null);
    if (window.innerWidth < 1024) setHistoryOpen(false);
  }

  async function handleDeleteChat(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    const res = await fetch(`/api/chat/conversations/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConv?.id === id) setActiveConv(null);
    }
  }

  async function sendQuestion(override?: { text?: string; mode?: AnswerMode; subject?: SubjectSlug | 'all' }) {
    const content = (override?.text ?? prompt).trim();
    const useMode = override?.mode ?? mode;
    const useSubject = override?.subject ?? subjectSlug;
    if (!content && attachments.length === 0) return;

    setSending(true);
    setErrorBanner(null);

    const optimisticUserMsg: ChatMessage = {
      id: `temp_${Date.now()}`,
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
      attachments: attachments.length > 0 ? [...attachments] : undefined,
      requestedMode: useMode,
    };

    const hadActive = Boolean(activeConv);
    const previousConv = activeConv;
    if (activeConv) {
      setActiveConv({ ...activeConv, messages: [...activeConv.messages, optimisticUserMsg] });
    } else {
      setActiveConv({
        id: '',
        userId: user.id,
        title: content.slice(0, 48) || 'New study chat',
        standard,
        subjectSlug: useSubject,
        chapterId,
        includeOtherStandards,
        messages: [optimisticUserMsg],
        createdAt: optimisticUserMsg.createdAt,
        updatedAt: optimisticUserMsg.createdAt,
      });
    }
    setPrompt('');
    const sentAttachments = [...attachments];
    setAttachments([]);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);

    try {
      const res = await fetch('/api/chat/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: hadActive && previousConv?.id ? previousConv.id : undefined,
          content,
          mode: useMode,
          model: selectedModel,
          subjectSlug: useSubject,
          chapterId,
          includeOtherStandards,
          standardOverride: standard,
          attachments: sentAttachments,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send question.');

      setActiveConv(data.conversation as Conversation);
      setUser((prev) => ({ ...prev, questionsAsked: prev.questionsAsked + 1 }));
      await refreshHistory();
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Something went wrong.');
      setPrompt(content);
      setAttachments(sentAttachments);
      setActiveConv(previousConv);
    } finally {
      setSending(false);
    }
  }

  async function handleTransform(messageId: string, newMode: AnswerMode, stdOverride?: number) {
    if (!activeConv) return;
    setTransformingId(messageId);
    setErrorBanner(null);
    try {
      const res = await fetch('/api/chat/transform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: activeConv.id,
          messageId,
          mode: newMode,
          model: selectedModel,
          standardOverride: stdOverride,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not switch explanation mode.');
      const updatedMsg = data.message as ChatMessage;
      setActiveConv((prev) =>
        prev
          ? {
              ...prev,
              messages: prev.messages.map((m) => (m.id === messageId ? updatedMsg : m)),
            }
          : prev
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not update explanation.');
    } finally {
      setTransformingId(null);
    }
  }

  async function handleSaveNote(answer: TutorAnswer, citations: Citation[]): Promise<boolean> {
    const primary = citations[0];
    const res = await fetch('/api/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: answer.headline,
        subjectSlug: primary?.subjectSlug ?? subjectSlug,
        standard: answer.standard,
        chapterId: primary?.chapterId,
        chapterTitle: primary?.chapterTitle,
        mode: answer.mode,
        content: [answer.intro, ...answer.sections.map((s) => `${s.heading}: ${s.body}`)]
          .join('\n\n')
          .replace(/\*\*/g, ''),
        keyTakeaways: answer.keyTakeaways,
        flashcards: answer.flashcards,
        citations,
      }),
    });
    return res.ok;
  }

  async function handleQuizComplete(score: number, total: number) {
    const res = await fetch('/api/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quizResult: { score, total } }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.user) setUser(data.user);
    }
  }

  const availableSubjects = useMemo(() => {
    const stdSubjects = new Set(getSubjectsForStandard(standard));
    chapters.filter((c) => c.standard === standard).forEach((c) => stdSubjects.add(c.subjectSlug));
    return Array.from(stdSubjects);
  }, [chapters, standard]);

  const pinnedChapter = useMemo(
    () => (chapterId ? chapters.find((c) => c.id === chapterId) : undefined),
    [chapterId, chapters]
  );

  const starters = useMemo(() => getStarterPromptsForStandard(standard), [standard]);
  const tier = getTierForStandard(standard);

  return (
    <div className="relative flex h-[calc(100vh-3.5rem)] min-h-0 flex-1 overflow-hidden lg:h-screen">
      {/* Recent Chats Left Drawer */}
      {historyOpen && (
        <aside className="flex w-64 shrink-0 flex-col border-r border-paper-border bg-paper/95">
          <div className="flex items-center justify-between border-b border-paper-border px-3 py-3">
            <button
              type="button"
              onClick={startNewChat}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-forest px-3 py-2 text-xs font-semibold text-white transition hover:bg-forest-hover"
            >
              <MessageSquarePlus className="h-4 w-4" />
              New Study Chat
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              className="ml-1.5 rounded-lg p-1.5 text-ink-muted hover:bg-paper-linen hover:text-ink"
              aria-label="Hide chat history"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 space-y-1 overflow-y-auto p-2">
            {conversations.length === 0 ? (
              <div className="px-3 py-8 text-center text-xs text-ink-muted">
                <MessageSquareText className="mx-auto mb-2 h-6 w-6 opacity-40" />
                Your past study questions appear here automatically.
              </div>
            ) : (
              conversations.map((c) => {
                const active = activeConv?.id === c.id;
                return (
                  <div
                    key={c.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => loadConversation(c.id)}
                    onKeyDown={(e) => e.key === 'Enter' && loadConversation(c.id)}
                    className={cn(
                      'group flex cursor-pointer items-start justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition',
                      active
                        ? 'bg-forest-tint text-forest'
                        : 'text-ink-secondary hover:bg-paper-linen hover:text-ink'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">{c.title}</p>
                      <p className="mt-0.5 text-[10px] text-ink-muted">
                        Cl.{c.standard} · {c.messageCount} msgs · {formatRelativeTime(c.updatedAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteChat(c.id, e)}
                      aria-label="Delete chat"
                      className="rounded p-1 text-ink-muted opacity-0 transition hover:bg-white hover:text-red-600 group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      )}

      {/* Main Chat Pane */}
      <div className="flex min-w-0 flex-1 flex-col bg-paper">
        {/* Sticky Scope Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-border bg-white/90 px-4 py-2.5 backdrop-blur">
          <div className="flex flex-wrap items-center gap-2">
            {!historyOpen && (
              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                className="rounded-lg border border-paper-border bg-paper p-1.5 text-ink-secondary hover:bg-paper-linen"
                aria-label="Show chat history"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}

            <select
              value={standard}
              onChange={(e) => {
                setStandard(parseInt(e.target.value, 10));
                setChapterId(undefined);
              }}
              aria-label="Select student standard"
              className="rounded-lg border border-paper-border bg-paper px-2.5 py-1.5 text-xs font-semibold text-forest focus:border-forest focus:outline-none"
            >
              {ALL_STANDARDS.map((s) => (
                <option key={s} value={s}>
                  {formatStandard(s)} {s === user.standard ? '(Yours)' : ''}
                </option>
              ))}
            </select>

            <select
              value={subjectSlug}
              onChange={(e) => {
                setSubjectSlug(e.target.value as SubjectSlug | 'all');
                setChapterId(undefined);
              }}
              aria-label="Filter textbook subject"
              className="rounded-lg border border-paper-border bg-paper px-2.5 py-1.5 text-xs font-medium text-ink focus:border-forest focus:outline-none"
            >
              <option value="all">All Subjects</option>
              {availableSubjects.map((slug) => (
                <option key={slug} value={slug}>
                  {getSubjectMeta(slug).name}
                </option>
              ))}
            </select>

            {pinnedChapter && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-forest-border bg-forest-tint px-2.5 py-1 text-xs font-semibold text-forest">
                <BookOpen className="h-3.5 w-3.5" />
                <span className="max-w-[200px] truncate">{pinnedChapter.title}</span>
                <button
                  type="button"
                  onClick={() => setChapterId(undefined)}
                  aria-label="Clear pinned chapter"
                  className="rounded-full p-0.5 hover:bg-white/60"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-1 rounded-lg border border-paper-border bg-paper px-2 py-1">
              <Cpu
                className={cn(
                  'h-3.5 w-3.5 shrink-0',
                  engine.multimodalCloud ? 'text-emerald-600' : 'text-ochre'
                )}
              />
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value as ModelSelectionId)}
                aria-label="Select AI model"
                className="bg-transparent text-xs font-medium text-ink focus:outline-none"
              >
                {MODEL_CATALOG.map((m) => {
                  const provStatus =
                    m.provider === 'auto' || m.provider === 'local-rag'
                      ? { configured: true }
                      : engine.providers.find((p) => p.id === m.provider);
                  return (
                    <option key={m.id} value={m.id}>
                      {m.shortLabel}
                      {provStatus?.configured ? '' : ' (add key)'}
                    </option>
                  );
                })}
              </select>
              {!engine.multimodalCloud && (
                <Link
                  href="/profile#models"
                  title="Connect Gemini, OpenAI, Claude, or OpenRouter"
                  className="ml-0.5 rounded bg-forest-tint px-1.5 py-0.5 text-[10px] font-semibold text-forest hover:bg-forest hover:text-white"
                >
                  + Key
                </Link>
              )}
            </div>

            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-ink-secondary">
              <input
                type="checkbox"
                checked={includeOtherStandards}
                onChange={(e) => setIncludeOtherStandards(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-paper-strong accent-forest"
              />
              <span>Include other classes</span>
            </label>
          </div>
        </div>

        {/* Messages Viewport */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          <div className="mx-auto max-w-4xl space-y-5">
            {loadingConv ? (
              <div className="flex items-center justify-center py-20 text-sm text-ink-muted">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-forest" /> Loading chat…
              </div>
            ) : !activeConv || activeConv.messages.length === 0 ? (
              <div className="py-8 sm:py-14">
                <div className="mx-auto max-w-2xl text-center">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-forest-border bg-forest-tint px-3 py-1 text-xs font-semibold text-forest">
                    {formatStandard(standard)} · {tier.name}
                  </span>
                  <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                    What shall we understand today?
                  </h1>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">
                    Ask in <strong>text, image, video, or voice</strong>. Every answer pulls from your
                    indexed textbooks with page citations, adapted for {formatStandard(standard)}.
                  </p>
                </div>

                <div className="mt-8 grid gap-3 sm:grid-cols-2">
                  {starters.map((st, idx) => {
                    const sm = getSubjectMeta(st.subjectSlug === 'all' ? 'science' : st.subjectSlug);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setMode(st.mode);
                          sendQuestion({ text: st.question, mode: st.mode, subject: st.subjectSlug });
                        }}
                        className="group flex flex-col justify-between rounded-2xl border border-paper-border bg-white p-4 text-left shadow-soft transition hover:border-forest-border hover:shadow-card"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold', sm.badgeClass)}>
                            <SubjectIcon slug={sm.slug} className="h-3 w-3" />
                            {sm.shortName}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-paper-linen px-2 py-0.5 text-[10px] font-medium capitalize text-ink-muted">
                            <ModeIcon mode={st.mode} className="h-3 w-3" />
                            {st.mode}
                          </span>
                        </div>
                        <p className="mt-2.5 text-sm font-semibold text-ink group-hover:text-forest">
                          {st.label}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                          “{st.question}”
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              activeConv.messages.map((msg) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-2xl space-y-2 rounded-2xl rounded-br-md bg-forest px-4 py-3 text-white shadow-soft">
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {msg.attachments.map((att) => (
                            <div
                              key={att.id}
                              className="overflow-hidden rounded-xl border border-white/15 bg-white/10 p-1.5"
                            >
                              {att.kind === 'image' && (
                                <img
                                  src={att.inlineDataUrl || att.url}
                                  alt={att.name}
                                  className="max-h-48 max-w-[260px] rounded-lg bg-white object-contain"
                                />
                              )}
                              {att.kind === 'video' && (
                                <div className="space-y-1">
                                  <video
                                    controls
                                    src={att.url}
                                    className="max-h-48 max-w-[280px] rounded-lg"
                                    preload="metadata"
                                  />
                                  {att.keyframes && att.keyframes.length > 0 && (
                                    <div className="flex items-center gap-1">
                                      <Film className="h-3 w-3 text-white/75" />
                                      <span className="text-[10px] text-white/80">
                                        {att.keyframes.length} extracted keyframes
                                      </span>
                                    </div>
                                  )}
                                </div>
                              )}
                              {att.kind === 'audio' && (
                                <div className="space-y-1 px-1 py-0.5">
                                  <div className="flex items-center gap-1.5 text-[11px] text-white/90">
                                    <FileAudio className="h-3.5 w-3.5" />
                                    <span className="truncate">{att.name}</span>
                                    <span className="text-white/60">({formatBytes(att.size)})</span>
                                  </div>
                                  {att.url ? (
                                    <audio controls src={att.url} className="h-8 w-56" preload="metadata" />
                                  ) : (
                                    <p className="text-[10px] text-white/70">Voice clip processed</p>
                                  )}
                                  {att.transcript && (
                                    <p className="max-w-[240px] text-[10px] italic text-white/80">
                                      “{att.transcript}”
                                    </p>
                                  )}
                                </div>
                              )}
                              {att.caption && (
                                <p className="mt-1 max-w-[260px] text-[11px] italic text-white/80">
                                  {att.caption}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                      {msg.content && (
                        <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.content}</p>
                      )}
                    </div>
                  </div>
                ) : msg.answer ? (
                  <AnswerCard
                    key={msg.id}
                    messageId={msg.id}
                    answer={msg.answer}
                    citations={msg.citations ?? []}
                    isTransforming={transformingId === msg.id}
                    onTransform={handleTransform}
                    onSelectCitation={setActiveCitation}
                    onFollowUp={(q) => sendQuestion({ text: q })}
                    onSaveNote={handleSaveNote}
                    onQuizComplete={handleQuizComplete}
                  />
                ) : null
              )
            )}

            {sending && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-paper-border bg-white px-4 py-3.5 text-sm text-ink-secondary shadow-soft">
                <Loader2 className="h-4 w-4 animate-spin text-forest" />
                <span>Searching indexed textbooks & crafting your {formatStandard(standard)} explanation…</span>
              </div>
            )}

            {errorBanner && (
              <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
                <span>{errorBanner}</span>
                <button type="button" onClick={() => setErrorBanner(null)}>
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        </div>

        {/* Sticky Composer */}
        <div className="border-t border-paper-border bg-paper/95 px-4 pb-4 pt-2.5 backdrop-blur sm:px-8">
          <div className="mx-auto max-w-4xl">
            <PromptComposer
              value={prompt}
              onChange={setPrompt}
              mode={mode}
              onModeChange={setMode}
              attachments={attachments}
              onAttachmentsChange={setAttachments}
              onSubmit={() => sendQuestion()}
              disabled={sending}
              multimodalCloud={engine.multimodalCloud}
            />
          </div>
        </div>
      </div>

      <CitationDrawer citation={activeCitation} onClose={() => setActiveCitation(null)} />
    </div>
  );
}
