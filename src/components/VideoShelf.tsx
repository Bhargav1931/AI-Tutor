'use client';

import React, { useEffect, useState } from 'react';
import { ExternalLink, Loader2, Play, Search, X, Youtube } from 'lucide-react';
import type { SubjectSlug, VideoRecommendationResult, YouTubeVideoItem } from '@/types';
import { cn } from '@/lib/utils';

const clientCache = new Map<string, VideoRecommendationResult>();

interface VideoShelfProps {
  topic: string;
  standard: number;
  subjectSlug?: SubjectSlug | 'all';
  chapterId?: string;
  limit?: number;
  variant?: 'panel' | 'compact';
  heading?: string;
  className?: string;
}

export function VideoShelf({
  topic,
  standard,
  subjectSlug = 'all',
  chapterId,
  limit = 3,
  variant = 'panel',
  heading = 'Watch on YouTube',
  className,
}: VideoShelfProps) {
  const [data, setData] = useState<VideoRecommendationResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeVideo, setActiveVideo] = useState<YouTubeVideoItem | null>(null);
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const clean = topic.trim();
    if (clean.length < 2) return;
    const key = `${clean.toLowerCase()}|${standard}|${subjectSlug}|${chapterId ?? ''}|${limit}`;
    setActiveVideo(null);

    const hit = clientCache.get(key);
    if (hit) {
      setData(hit);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams({
      topic: clean,
      standard: String(standard),
      subject: subjectSlug,
      limit: String(limit),
    });
    if (chapterId) params.set('chapterId', chapterId);

    fetch(`/api/videos?${params.toString()}`, {
      credentials: 'same-origin',
    })
      .then((r) => (r.ok ? (r.json() as Promise<VideoRecommendationResult>) : null))
      .then((json) => {
        if (cancelled || !json) return;
        clientCache.set(key, json);
        setData(json);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [topic, standard, subjectSlug, chapterId, limit]);

  if (!loading && !data) return null;

  const isCompact = variant === 'compact';

  return (
    <section
      className={cn(
        isCompact
          ? 'rounded-xl border border-paper-border bg-paper/65 p-3.5'
          : 'rounded-2xl border border-paper-border bg-white p-4 shadow-soft sm:p-5',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-50 text-red-600">
            <Youtube className="h-4 w-4" />
          </span>
          <div>
            <h3
              className={cn(
                'font-semibold text-ink',
                isCompact ? 'text-xs' : 'font-serif text-base'
              )}
            >
              {heading}
            </h3>
            {!isCompact && (
              <p className="text-[11px] text-ink-muted">
                Related explainers for <span className="font-medium text-ink-secondary">{topic}</span>
              </p>
            )}
          </div>
        </div>
        {data && (
          <span className="rounded-full border border-paper-border bg-paper px-2.5 py-0.5 text-[10.5px] font-medium text-ink-muted">
            {data.sourceLabel}
          </span>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-6 text-xs text-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin text-forest" /> Finding relevant YouTube videos…
        </div>
      ) : data ? (
        <div className="mt-3 space-y-3">
          {/* Expandable Inline Privacy-Enhanced YouTube Player */}
          {activeVideo && (
            <div className="overflow-hidden rounded-xl border border-paper-strong bg-ink">
              <div className="relative aspect-video w-full">
                <iframe
                  src={activeVideo.embedUrl}
                  title={activeVideo.title}
                  className="absolute inset-0 h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 bg-paper-linen px-3.5 py-2 text-xs">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">{activeVideo.title}</p>
                  <p className="truncate text-[11px] text-ink-muted">{activeVideo.channel}</p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={activeVideo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-paper-strong bg-white px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-red-300 hover:text-red-700"
                  >
                    Open on YouTube <ExternalLink className="h-3 w-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setActiveVideo(null)}
                    aria-label="Close video player"
                    className="rounded-lg p-1 text-ink-muted hover:bg-white hover:text-ink"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Video Cards */}
          {data.videos.length > 0 && (
            <div
              className={cn(
                'grid gap-3',
                isCompact ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-3'
              )}
            >
              {data.videos.map((v) => {
                const isPlaying = activeVideo?.videoId === v.videoId;
                const thumbFailed = failedThumbs[v.videoId];
                return (
                  <div
                    key={v.videoId}
                    className={cn(
                      'group flex flex-col overflow-hidden rounded-xl border bg-white transition',
                      isPlaying
                        ? 'border-red-400 ring-2 ring-red-100'
                        : 'border-paper-border hover:border-forest-border hover:shadow-soft'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveVideo(v)}
                      className="relative aspect-video w-full overflow-hidden bg-[#13302B] text-left"
                      aria-label={`Play ${v.title}`}
                    >
                      {!thumbFailed ? (
                        <img
                          src={v.thumbnailUrl}
                          alt={v.title}
                          loading="lazy"
                          onError={() =>
                            setFailedThumbs((prev) => ({ ...prev, [v.videoId]: true }))
                          }
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#13302B] to-[#1F4F46] px-4 text-center text-white">
                          <Youtube className="h-7 w-7 text-red-400" />
                          <p className="mt-1.5 line-clamp-2 text-[11px] font-medium text-white/90">
                            {v.title}
                          </p>
                        </div>
                      )}
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20 transition group-hover:bg-black/35">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-red-600 text-white shadow-md transition group-hover:scale-105">
                          <Play className="ml-0.5 h-4 w-4 fill-current" />
                        </span>
                      </div>
                      {v.duration && (
                        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white">
                          {v.duration}
                        </span>
                      )}
                      {isPlaying && (
                        <span className="absolute left-1.5 top-1.5 rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                          Playing
                        </span>
                      )}
                    </button>

                    <div className="flex flex-1 flex-col justify-between gap-1.5 p-2.5">
                      <div>
                        <button
                          type="button"
                          onClick={() => setActiveVideo(v)}
                          className="line-clamp-2 text-left text-xs font-semibold leading-snug text-ink hover:text-forest"
                        >
                          {v.title}
                        </button>
                        <p className="mt-0.5 truncate text-[11px] text-ink-muted">{v.channel}</p>
                        {v.reason && !isCompact && (
                          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-ink-secondary">
                            {v.reason}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-1 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setActiveVideo(v)}
                          className="font-semibold text-forest hover:underline"
                        >
                          {isPlaying ? 'Playing above' : 'Watch here'}
                        </button>
                        <a
                          href={v.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-ink-muted hover:text-red-700"
                        >
                          YouTube <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Direct Targeted YouTube Search Links */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted">
              <Search className="h-3 w-3" />
              {data.videos.length > 0 ? 'More on YouTube:' : 'Search YouTube for this concept:'}
            </span>
            {data.searchLinks.map((link) => (
              <a
                key={link.label}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-paper-strong bg-white px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition hover:border-red-300 hover:bg-red-50/60 hover:text-red-700"
              >
                {link.label} <ExternalLink className="h-2.5 w-2.5" />
              </a>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
