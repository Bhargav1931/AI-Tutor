'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  BookOpenCheck,
  ExternalLink,
  Loader2,
  Pin,
  Play,
  PlayCircle,
  Plus,
  Sparkles,
  Trash2,
  X,
  Youtube,
} from 'lucide-react';
import type {
  SubjectSlug,
  VideoRecommendationResult,
  YouTubeVideoItem,
} from '@/types';

interface VideoShelfProps {
  topic: string;
  standard: number;
  subjectSlug?: SubjectSlug | 'all';
  chapterId?: string;
  limit?: number;
  heading?: string;
  variant?: 'panel' | 'compact';
  allowPin?: boolean;
  showSearchCards?: boolean;
  onVideoCountChange?: (count: number) => void;
}

const clientCache = new Map<string, VideoRecommendationResult>();

export function VideoShelf({
  topic,
  standard,
  subjectSlug = 'all',
  chapterId,
  limit = 3,
  heading = 'Watch & learn on YouTube',
  variant = 'panel',
  allowPin = false,
  showSearchCards,
  onVideoCountChange,
}: VideoShelfProps) {
  const cleanTopic = topic.trim();
  const cacheKey = `${cleanTopic.toLowerCase()}|${standard}|${subjectSlug}|${chapterId ?? ''}|${limit}`;
  const [data, setData] = useState<VideoRecommendationResult | null>(
    () => clientCache.get(cacheKey) ?? null
  );
  const [loading, setLoading] = useState(!clientCache.has(cacheKey));
  const [active, setActive] = useState<YouTubeVideoItem | null>(null);

  // Inline "+ Add YouTube link" state
  const [pinOpen, setPinOpen] = useState(false);
  const [pinUrl, setPinUrl] = useState('');
  const [pinTitle, setPinTitle] = useState('');
  const [pinSaving, setPinSaving] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const loadVideos = useCallback(
    async (refresh = false) => {
      if (!cleanTopic && !chapterId) return;
      if (!refresh) {
        const hit = clientCache.get(cacheKey);
        if (hit) {
          setData(hit);
          setLoading(false);
          onVideoCountChange?.(hit.videos.length);
          return;
        }
      }
      setLoading(true);
      try {
        const qs = new URLSearchParams({
          topic: cleanTopic,
          standard: String(standard),
          subject: subjectSlug,
          limit: String(limit),
        });
        if (chapterId) qs.set('chapterId', chapterId);
        if (refresh) qs.set('refresh', '1');
        const res = await fetch(`/api/videos?${qs.toString()}`);
        if (!res.ok) return;
        const json = (await res.json()) as VideoRecommendationResult;
        clientCache.set(cacheKey, json);
        setData(json);
        onVideoCountChange?.(json.videos.length);
      } catch {
        // non-fatal
      } finally {
        setLoading(false);
      }
    },
    [cacheKey, chapterId, cleanTopic, limit, onVideoCountChange, standard, subjectSlug]
  );

  useEffect(() => {
    setActive(null);
    void loadVideos(false);
  }, [loadVideos]);

  async function handlePinSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!chapterId || !pinUrl.trim() || pinSaving) return;
    setPinSaving(true);
    setPinError(null);
    try {
      const res = await fetch('/api/videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterId,
          url: pinUrl.trim(),
          title: pinTitle.trim() || `${cleanTopic} — YouTube Lesson`,
        }),
      });
      const json = (await res.json()) as {
        video?: YouTubeVideoItem;
        error?: string;
      };
      if (!res.ok || !json.video) {
        setPinError(json.error ?? 'Could not save this YouTube link.');
        return;
      }
      setPinUrl('');
      setPinTitle('');
      setPinOpen(false);
      // Invalidate client cache for this chapter & reload
      for (const k of Array.from(clientCache.keys())) {
        if (k.includes(`|${chapterId}|`)) clientCache.delete(k);
      }
      await loadVideos(true);
      setActive(json.video);
    } catch {
      setPinError('Network error while saving video.');
    } finally {
      setPinSaving(false);
    }
  }

  async function handleRemovePinned(videoId: string) {
    if (!chapterId) return;
    try {
      await fetch(
        `/api/videos?chapterId=${encodeURIComponent(chapterId)}&videoId=${encodeURIComponent(videoId)}`,
        { method: 'DELETE' }
      );
      if (active?.videoId === videoId) setActive(null);
      for (const k of Array.from(clientCache.keys())) {
        if (k.includes(`|${chapterId}|`)) clientCache.delete(k);
      }
      await loadVideos(true);
    } catch {
      // non-fatal
    }
  }

  if (!cleanTopic && !chapterId) return null;

  const isCompact = variant === 'compact';
  const videos = data?.videos ?? [];
  const searchLinks = data?.searchLinks ?? [];
  const shouldShowCards = showSearchCards ?? !isCompact;

  const cardIcon = (kind?: string) => {
    if (kind === 'visual') return Sparkles;
    if (kind === 'solutions') return BookOpenCheck;
    return PlayCircle;
  };

  return (
    <section
      className={
        isCompact
          ? 'mt-3 pt-3 border-t border-line'
          : 'rounded-2xl border border-line bg-surface p-4 sm:p-5'
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-6 h-6 rounded-lg bg-red-600/10 text-red-600 flex items-center justify-center shrink-0">
            <Youtube className="w-3.5 h-3.5" />
          </span>
          <h4 className="text-[13px] font-semibold text-ink truncate">{heading}</h4>
          {data && (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-bg-subtle text-ink-soft shrink-0">
              {videos.length > 0 ? `${videos.length} playable · ` : ''}
              {data.sourceLabel}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {allowPin && chapterId && (
            <button
              type="button"
              onClick={() => {
                setPinOpen((o) => !o);
                setPinError(null);
              }}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-line text-[11.5px] font-medium text-ink-muted hover:text-ink hover:bg-bg-subtle transition-colors cursor-pointer"
            >
              {pinOpen ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
              {pinOpen ? 'Cancel' : 'Add YouTube link'}
            </button>
          )}
          {searchLinks[0] && (
            <a
              href={searchLinks[0].url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-ink-muted hover:text-ink transition-colors"
            >
              More on YouTube
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>

      {/* Inline "+ Add YouTube link" form */}
      {pinOpen && allowPin && chapterId && (
        <form
          onSubmit={handlePinSubmit}
          className="mb-3.5 p-3 rounded-xl border border-line bg-bg-subtle space-y-2"
        >
          <p className="text-[12px] text-ink-muted">
            Paste any YouTube lesson URL to embed and save it directly on this chapter:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px_auto] gap-2">
            <input
              type="url"
              required
              value={pinUrl}
              onChange={(e) => setPinUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... or youtu.be/..."
              className="h-9 px-3 rounded-lg border border-line bg-surface text-[12.5px] text-ink placeholder:text-ink-soft focus:outline-none focus:border-ink"
            />
            <input
              type="text"
              value={pinTitle}
              onChange={(e) => setPinTitle(e.target.value)}
              placeholder="Short title (optional)"
              className="h-9 px-3 rounded-lg border border-line bg-surface text-[12.5px] text-ink placeholder:text-ink-soft focus:outline-none focus:border-ink"
            />
            <button
              type="submit"
              disabled={pinSaving || !pinUrl.trim()}
              className="h-9 px-3.5 rounded-lg bg-ink text-white text-[12px] font-medium hover:bg-ink/90 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {pinSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Pin className="w-3.5 h-3.5" />}
              Save & play
            </button>
          </div>
          {pinError && <p className="text-[11.5px] text-red-600">{pinError}</p>}
        </form>
      )}

      {/* Expandable inline player */}
      {active && (
        <div className="mb-3.5 rounded-xl overflow-hidden border border-line bg-black">
          <div className="relative w-full aspect-video">
            <iframe
              key={active.videoId}
              src={active.embedUrl}
              title={active.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="absolute inset-0 w-full h-full border-0"
            />
          </div>
          <div className="flex items-center justify-between gap-2 px-3 py-2 bg-surface border-t border-line">
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-ink truncate">{active.title}</p>
              <p className="text-[11px] text-ink-soft truncate">
                {active.channel}
                {active.duration ? ` · ${active.duration}` : ''}
                {active.pinned ? ' · Pinned to chapter' : ''}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {active.pinned && allowPin && chapterId && (
                <button
                  type="button"
                  onClick={() => handleRemovePinned(active.videoId)}
                  className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-line text-[11px] text-red-600 hover:bg-red-50 cursor-pointer"
                  title="Remove pinned video"
                >
                  <Trash2 className="w-3 h-3" />
                  Remove
                </button>
              )}
              <a
                href={active.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-line text-[11px] font-medium text-ink hover:bg-bg-subtle"
              >
                Open on YouTube
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => setActive(null)}
                className="w-7 h-7 rounded-md border border-line flex items-center justify-center text-ink-muted hover:text-ink hover:bg-bg-subtle cursor-pointer"
                aria-label="Close video player"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Loading skeletons */}
      {loading && !data && (
        <div
          className={`grid gap-2.5 ${
            isCompact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'
          }`}
        >
          {Array.from({ length: Math.min(limit, isCompact ? 2 : 3) }).map((_, i) => (
            <div key={i} className="rounded-xl border border-line overflow-hidden animate-pulse">
              <div className="aspect-video bg-bg-subtle" />
              <div className="p-2.5 space-y-1.5">
                <div className="h-3 bg-bg-subtle rounded w-4/5" />
                <div className="h-2.5 bg-bg-subtle rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Embedded playable video cards */}
      {!loading && videos.length > 0 && (
        <div
          className={`grid gap-2.5 ${
            isCompact
              ? 'grid-cols-1 sm:grid-cols-2'
              : videos.length >= 3
                ? 'grid-cols-1 sm:grid-cols-3'
                : videos.length === 2
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2'
          }`}
        >
          {videos.map((v) => {
            const isSelected = active?.videoId === v.videoId;
            return (
              <div
                key={v.videoId}
                className={`group rounded-xl border overflow-hidden transition-colors flex flex-col ${
                  isSelected
                    ? 'border-ink bg-bg-subtle'
                    : 'border-line bg-surface hover:border-line-strong'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActive(isSelected ? null : v)}
                  className="text-left cursor-pointer flex-1 flex flex-col"
                >
                  <div className="relative w-full aspect-video bg-ink/5 overflow-hidden">
                    <img
                      src={v.thumbnailUrl}
                      alt={v.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    />
                    <span className="absolute inset-0 bg-black/15 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                      <span className="w-9 h-9 rounded-full bg-black/75 text-white flex items-center justify-center shadow-sm group-hover:bg-red-600 transition-colors">
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </span>
                    </span>
                    {v.pinned && (
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-white text-[10px] font-medium inline-flex items-center gap-1">
                        <Pin className="w-2.5 h-2.5" />
                        Pinned
                      </span>
                    )}
                    {v.duration && (
                      <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-mono">
                        {v.duration}
                      </span>
                    )}
                  </div>
                  <div className="p-2.5">
                    <p className="text-[12.5px] font-medium text-ink leading-snug line-clamp-2">
                      {v.title}
                    </p>
                    <p className="text-[11px] text-ink-soft mt-1 truncate">{v.channel}</p>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* 3 focused YouTube lesson launch cards (ensures EVERY chapter has working YouTube videos) */}
      {!loading && shouldShowCards && searchLinks.length > 0 && (
        <div className={videos.length > 0 ? 'mt-3 pt-3 border-t border-line' : ''}>
          {videos.length === 0 && (
            <p className="text-[12px] text-ink-muted mb-2.5">
              Choose a lesson format below to watch on YouTube
              {allowPin && chapterId
                ? ', or click “Add YouTube link” to embed your favourite video right inside this chapter.'
                : '.'}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {searchLinks.slice(0, 3).map((link) => {
              const Icon = cardIcon(link.kind);
              return (
                <a
                  key={link.query}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start gap-2.5 p-2.5 rounded-xl border border-line bg-bg-subtle/60 hover:bg-bg-subtle hover:border-line-strong transition-colors"
                >
                  <span className="w-7 h-7 rounded-lg bg-red-600/10 text-red-600 flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-red-600 group-hover:text-white transition-colors">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-semibold text-ink leading-tight flex items-center gap-1">
                      <span className="truncate">{link.label}</span>
                      <ExternalLink className="w-3 h-3 text-ink-soft shrink-0 opacity-70 group-hover:opacity-100" />
                    </p>
                    {link.subtitle && (
                      <p className="text-[10.5px] text-ink-soft mt-0.5 line-clamp-1">
                        {link.subtitle}
                      </p>
                    )}
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      )}

      {/* Compact inline fallback when no playable videos */}
      {!loading && !shouldShowCards && videos.length === 0 && searchLinks[0] && (
        <a
          href={searchLinks[0].url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-line hover:bg-bg-subtle transition-colors text-[12px] text-ink"
        >
          <span className="truncate">
            Search YouTube for <span className="font-medium">“{searchLinks[0].query}”</span>
          </span>
          <ExternalLink className="w-3.5 h-3.5 text-ink-soft shrink-0" />
        </a>
      )}
    </section>
  );
}
