'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Camera,
  FileAudio,
  Film,
  ImagePlus,
  Loader2,
  Mic,
  Sparkles,
  Square,
  Video,
  X,
} from 'lucide-react';
import type { AnswerMode, MessageAttachment } from '@/types';
import { ANSWER_MODES } from '@/lib/standards';
import { SAMPLE_DIAGRAMS } from '@/data/textbooks';
import { cn, formatBytes, formatDuration } from '@/lib/utils';
import { ModeIcon } from '@/components/SubjectIcon';

interface PromptComposerProps {
  value: string;
  onChange: (val: string) => void;
  mode: AnswerMode;
  onModeChange: (mode: AnswerMode) => void;
  attachments: MessageAttachment[];
  onAttachmentsChange: React.Dispatch<React.SetStateAction<MessageAttachment[]>>;
  onSubmit: () => void;
  disabled?: boolean;
  multimodalCloud: boolean;
  placeholder?: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

async function uploadMediaFile(file: File | Blob, filename: string): Promise<MessageAttachment> {
  const fd = new FormData();
  fd.append('file', file, filename);
  const res = await fetch('/api/uploads', { method: 'POST', body: fd });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Upload failed');
  return data as MessageAttachment;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read media'));
    reader.readAsDataURL(blob);
  });
}

async function createCompactImageDataUrl(
  source: Blob | string,
  maxDim = 1280,
  quality = 0.8
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  const isUrl = typeof source === 'string';
  const objUrl = isUrl ? source : URL.createObjectURL(source);
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Image decode failed'));
      img.src = objUrl;
    });
    const natW = img.naturalWidth || 800;
    const natH = img.naturalHeight || 600;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length > 2_600_000) return null;
    return { dataUrl, width: w, height: h };
  } catch {
    return null;
  } finally {
    if (!isUrl) URL.revokeObjectURL(objUrl);
  }
}

async function extractVideoKeyframes(
  file: Blob,
  count = 3
): Promise<{ keyframes: string[]; durationSec: number }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.src = objectUrl;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Could not decode video'));
      setTimeout(() => reject(new Error('Video metadata timeout')), 6000);
    });

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const canvas = document.createElement('canvas');
    const targetW = Math.min(480, video.videoWidth || 480);
    const ratio = video.videoWidth ? targetW / video.videoWidth : 1;
    canvas.width = targetW;
    canvas.height = Math.max(180, Math.round((video.videoHeight || 270) * ratio));
    const ctx = canvas.getContext('2d');
    const keyframes: string[] = [];

    if (ctx) {
      const fractions = count === 3 ? [0.15, 0.5, 0.85] : [0.2, 0.75];
      for (let i = 0; i < fractions.length; i++) {
        const t = Math.min(duration - 0.05, Math.max(0.05, duration * fractions[i]));
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 1500);
          video.onseeked = () => {
            clearTimeout(timer);
            resolve();
          };
          video.currentTime = t;
        });
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const frameDataUrl = canvas.toDataURL('image/jpeg', 0.68);
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.68)
        );
        if (blob) {
          try {
            await uploadMediaFile(blob, `keyframe-${i + 1}.jpg`);
          } catch {
            // keep compact inline data URL for serverless vision
          }
        }
        if (frameDataUrl && frameDataUrl.length < 480_000) {
          keyframes.push(frameDataUrl);
        }
      }
    }
    return { keyframes, durationSec: Math.round(duration) };
  } catch {
    return { keyframes: [], durationSec: 0 };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function PromptComposer({
  value,
  onChange,
  mode,
  onModeChange,
  attachments,
  onAttachmentsChange,
  onSubmit,
  disabled = false,
  multimodalCloud,
  placeholder = 'Ask anything from your textbooks — or attach a photo, video, or voice note…',
}: PromptComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const [uploadingLabel, setUploadingLabel] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  // Voice recording state
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [waveformBars, setWaveformBars] = useState<number[]>(new Array(18).fill(18));
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const voiceTranscriptAccRef = useRef('');

  // Camera / Video capture modal
  const [captureMode, setCaptureMode] = useState<'photo' | 'video' | null>(null);
  const [recordingVideo, setRecordingVideo] = useState(false);
  const [videoSeconds, setVideoSeconds] = useState(0);
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const camRecorderRef = useRef<MediaRecorder | null>(null);
  const camChunksRef = useRef<Blob[]>([]);
  const camTimerRef = useRef<number | null>(null);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(180, Math.max(46, el.scrollHeight))}px`;
  }, [value]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupVoice();
      cleanupCamera();
    };
  }, []);

  function cleanupVoice() {
    if (voiceTimerRef.current) window.clearInterval(voiceTimerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    voiceStreamRef.current?.getTracks().forEach((t) => t.stop());
    voiceStreamRef.current = null;
    try {
      speechRecRef.current?.stop();
    } catch {
      // ignore
    }
    speechRecRef.current = null;
    audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
  }

  function cleanupCamera() {
    if (camTimerRef.current) window.clearInterval(camTimerRef.current);
    camStreamRef.current?.getTracks().forEach((t) => t.stop());
    camStreamRef.current = null;
    setRecordingVideo(false);
    setVideoSeconds(0);
  }

  async function handleFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    setMediaError(null);

    if (attachments.length >= 4) {
      setMediaError('You can attach up to 4 files per question.');
      return;
    }

    for (const file of files.slice(0, 4 - attachments.length)) {
      try {
        const isVideo = file.type.startsWith('video/');
        const isAudio = file.type.startsWith('audio/');
        const isImage = file.type.startsWith('image/');
        setUploadingLabel(
          isVideo ? `Uploading video & extracting frames…` : isAudio ? `Uploading voice clip…` : `Optimizing & uploading image…`
        );

        let inlineDataUrl: string | undefined;
        let width: number | undefined;
        let height: number | undefined;

        if (isImage) {
          const compact = await createCompactImageDataUrl(file);
          if (compact) {
            inlineDataUrl = compact.dataUrl;
            width = compact.width;
            height = compact.height;
          }
        } else if (isAudio && file.size <= 1_800_000) {
          inlineDataUrl = await blobToDataUrl(file).catch(() => undefined);
        }

        let uploaded: MessageAttachment;
        try {
          uploaded = await uploadMediaFile(file, file.name);
        } catch (err) {
          // Graceful serverless fallback when a file exceeds transient proxy body limits
          if (isImage && inlineDataUrl) {
            uploaded = {
              id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              kind: 'image',
              name: file.name,
              mimeType: 'image/jpeg',
              size: file.size,
              url: inlineDataUrl,
            };
          } else {
            throw err;
          }
        }

        if (inlineDataUrl) uploaded.inlineDataUrl = inlineDataUrl;
        if (width) uploaded.width = width;
        if (height) uploaded.height = height;

        if (isVideo) {
          const { keyframes, durationSec } = await extractVideoKeyframes(file, 3);
          uploaded.keyframes = keyframes;
          if (durationSec > 0) uploaded.durationSec = durationSec;
        }
        onAttachmentsChange((prev) => [...prev, uploaded]);
      } catch (err) {
        setMediaError(err instanceof Error ? err.message : 'Could not attach file.');
      } finally {
        setUploadingLabel(null);
      }
    }
  }

  function addSampleDiagram(sample: (typeof SAMPLE_DIAGRAMS)[number]) {
    setSamplesOpen(false);
    setMediaError(null);
    const attId = `att_${sample.id}_${Date.now()}`;
    const att: MessageAttachment = {
      id: attId,
      kind: 'image',
      name: `${sample.label}.svg`,
      mimeType: sample.mimeType,
      size: sample.size,
      url: sample.url,
      width: sample.width,
      height: sample.height,
      caption: sample.caption,
      sampleTopicHint: sample.sampleTopicHint,
    };
    onAttachmentsChange((prev) => [...prev.slice(0, 3), att]);
    // Rasterize SVG to a compact JPEG so cloud vision models (Gemini/GPT-4o/Claude) can inspect it directly
    createCompactImageDataUrl(sample.url, 1024, 0.85).then((compact) => {
      if (!compact) return;
      onAttachmentsChange((prev) =>
        prev.map((a) => (a.id === attId ? { ...a, inlineDataUrl: compact.dataUrl } : a))
      );
    });
    if (!value.trim()) onChange(sample.suggestedQuestion);
    if (sample.id === 'sample-triangle' || sample.id === 'sample-circuit') {
      onModeChange('steps');
    }
    textareaRef.current?.focus();
  }

  // ===== VOICE RECORDING + LIVE TRANSCRIPTION =====
  async function startVoiceRecording() {
    setMediaError(null);
    voiceTranscriptAccRef.current = '';
    setLiveTranscript('');
    setVoiceSeconds(0);

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMediaError('Microphone recording is not available in this browser. You can upload an audio file instead.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceStreamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/ogg')
          ? 'audio/ogg'
          : '';
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      voiceRecorderRef.current = recorder;
      voiceChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) voiceChunksRef.current.push(e.data);
      };
      recorder.start();
      setRecordingVoice(true);

      const startedAt = Date.now();
      voiceTimerRef.current = window.setInterval(() => {
        setVoiceSeconds(Math.floor((Date.now() - startedAt) / 1000));
      }, 250);

      // Live audio waveform via Web Audio API
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(data);
          const bars: number[] = [];
          for (let i = 0; i < 18; i++) {
            const v = data[i % data.length] ?? 0;
            bars.push(Math.max(14, Math.min(100, Math.round((v / 255) * 100))));
          }
          setWaveformBars(bars);
          rafRef.current = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        // Ignore visualizer failure
      }

      // Simultaneous browser Speech-to-Text when available
      const SR = (
        window as unknown as {
          SpeechRecognition?: new () => SpeechRecognitionLike;
          webkitSpeechRecognition?: new () => SpeechRecognitionLike;
        }
      ).SpeechRecognition || (
        window as unknown as {
          webkitSpeechRecognition?: new () => SpeechRecognitionLike;
        }
      ).webkitSpeechRecognition;

      if (SR) {
        try {
          const rec = new SR();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = 'en-IN';
          rec.onresult = (event) => {
            let finalPart = '';
            let interimPart = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const r = event.results[i];
              const text = r[0]?.transcript ?? '';
              if (r.isFinal) finalPart += text + ' ';
              else interimPart += text;
            }
            if (finalPart) {
              voiceTranscriptAccRef.current = (voiceTranscriptAccRef.current + ' ' + finalPart).trim();
            }
            setLiveTranscript((voiceTranscriptAccRef.current + ' ' + interimPart).trim());
          };
          rec.onerror = () => undefined;
          rec.start();
          speechRecRef.current = rec;
        } catch {
          // SpeechRecognition optional
        }
      }
    } catch {
      setMediaError('Microphone permission was denied. Allow mic access or upload an audio clip.');
      cleanupVoice();
    }
  }

  async function stopVoiceRecording(saveClip: boolean) {
    const recorder = voiceRecorderRef.current;
    const duration = Math.max(1, voiceSeconds);
    const transcript = (liveTranscript || voiceTranscriptAccRef.current).trim();
    setRecordingVoice(false);

    if (!recorder || !saveClip) {
      try {
        recorder?.stop();
      } catch {
        // ignore
      }
      cleanupVoice();
      setLiveTranscript('');
      return;
    }

    const blob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        resolve(new Blob(voiceChunksRef.current, { type: recorder.mimeType || 'audio/webm' }));
      };
      recorder.stop();
    });
    cleanupVoice();

    try {
      setUploadingLabel('Saving voice note…');
      const uploaded = await uploadMediaFile(blob, `voice-question-${Date.now()}.webm`);
      uploaded.kind = 'audio';
      uploaded.durationSec = duration;
      if (blob.size <= 1_800_000) {
        uploaded.inlineDataUrl = await blobToDataUrl(blob).catch(() => undefined);
      }
      if (transcript) {
        uploaded.transcript = transcript;
        onChange(value.trim() ? `${value.trim()} ${transcript}` : transcript);
      }
      onAttachmentsChange((prev) => [...prev.slice(0, 3), uploaded]);
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Failed to save voice clip.');
    } finally {
      setUploadingLabel(null);
      setLiveTranscript('');
    }
  }

  // ===== CAMERA / VIDEO CAPTURE MODAL =====
  async function openCapture(kind: 'photo' | 'video') {
    setMediaError(null);
    setCaptureMode(kind);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMediaError('Camera access is not supported here. Use the file upload button instead.');
        setCaptureMode(null);
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 } },
        audio: kind === 'video',
      });
      camStreamRef.current = stream;
      setTimeout(() => {
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = stream;
          previewVideoRef.current.play().catch(() => undefined);
        }
      }, 60);
    } catch {
      setMediaError('Camera permission denied or no camera detected. You can upload an image or video file instead.');
      cleanupCamera();
      setCaptureMode(null);
    }
  }

  async function snapPhoto() {
    const video = previewVideoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1024;
    canvas.height = video.videoHeight || 768;
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob((b) => r(b), 'image/jpeg', 0.85));
    cleanupCamera();
    setCaptureMode(null);
    if (!blob) return;
    try {
      setUploadingLabel('Uploading snapshot…');
      const uploaded = await uploadMediaFile(blob, `notebook-photo-${Date.now()}.jpg`);
      onAttachmentsChange((prev) => [...prev.slice(0, 3), uploaded]);
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Failed to upload photo.');
    } finally {
      setUploadingLabel(null);
    }
  }

  function startVideoCapture() {
    const stream = camStreamRef.current;
    if (!stream) return;
    const mimeType = MediaRecorder.isTypeSupported('video/webm') ? 'video/webm' : '';
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    camRecorderRef.current = rec;
    camChunksRef.current = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) camChunksRef.current.push(e.data);
    };
    rec.start();
    setRecordingVideo(true);
    const startedAt = Date.now();
    camTimerRef.current = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setVideoSeconds(elapsed);
      if (elapsed >= 30) stopVideoCapture();
    }, 250);
  }

  async function stopVideoCapture() {
    const rec = camRecorderRef.current;
    if (!rec) return;
    const blob = await new Promise<Blob>((resolve) => {
      rec.onstop = () =>
        resolve(new Blob(camChunksRef.current, { type: rec.mimeType || 'video/webm' }));
      rec.stop();
    });
    cleanupCamera();
    setCaptureMode(null);
    try {
      setUploadingLabel('Uploading recorded video & extracting keyframes…');
      const uploaded = await uploadMediaFile(blob, `study-clip-${Date.now()}.webm`);
      const { keyframes, durationSec } = await extractVideoKeyframes(blob, 3);
      uploaded.keyframes = keyframes;
      uploaded.durationSec = durationSec || Math.max(1, videoSeconds);
      onAttachmentsChange((prev) => [...prev.slice(0, 3), uploaded]);
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Failed to save video.');
    } finally {
      setUploadingLabel(null);
    }
  }

  function updateCaption(id: string, caption: string) {
    onAttachmentsChange((prev) => prev.map((a) => (a.id === id ? { ...a, caption } : a)));
  }

  function removeAttachment(id: string) {
    onAttachmentsChange((prev) => prev.filter((a) => a.id !== id));
  }

  const canSend = !disabled && !uploadingLabel && !recordingVoice && (value.trim().length > 0 || attachments.length > 0);

  return (
    <div className="relative">
      {/* Hidden File Inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/webm,audio/mp4"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Answer Mode Quick Selector Strip */}
      <div className="mb-2 flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="shrink-0 text-[11px] font-semibold text-ink-muted">Answer as:</span>
        {ANSWER_MODES.map((m) => {
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onModeChange(m.id)}
              title={m.description}
              className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition',
                active
                  ? 'border-forest bg-forest text-white shadow-soft'
                  : 'border-paper-border bg-white text-ink-secondary hover:border-forest-border hover:bg-forest-tint hover:text-forest'
              )}
            >
              <ModeIcon mode={m.id} className="h-3.5 w-3.5" />
              <span>{m.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Main Composer Card */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files?.length) handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          'rounded-2xl border bg-white p-3 shadow-composer transition focus-within:border-forest focus-within:ring-2 focus-within:ring-forest/15',
          dragOver ? 'border-forest ring-2 ring-forest/20 bg-forest-tint/20' : 'border-paper-strong'
        )}
      >
        {/* Attached Media Previews */}
        {attachments.length > 0 && (
          <div className="mb-2.5 flex flex-wrap gap-2.5">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="flex w-full max-w-sm items-start gap-2.5 rounded-xl border border-paper-border bg-paper p-2"
              >
                {att.kind === 'image' && (
                  <img
                    src={att.inlineDataUrl || att.url}
                    alt={att.name}
                    className="h-16 w-16 shrink-0 rounded-lg border border-paper-border bg-white object-cover"
                  />
                )}
                {att.kind === 'video' && (
                  <div className="flex shrink-0 flex-col gap-1">
                    {att.keyframes && att.keyframes.length > 0 ? (
                      <div className="flex gap-0.5 overflow-hidden rounded-lg border border-paper-border">
                        {att.keyframes.slice(0, 3).map((kf, i) => (
                          <img key={i} src={kf} alt={`Frame ${i + 1}`} className="h-14 w-10 object-cover" />
                        ))}
                      </div>
                    ) : (
                      <div className="flex h-14 w-16 items-center justify-center rounded-lg bg-paper-muted text-forest">
                        <Film className="h-5 w-5" />
                      </div>
                    )}
                    <span className="text-[10px] font-mono text-ink-muted">
                      {att.keyframes?.length ? `${att.keyframes.length} frames` : 'Video'}
                      {att.durationSec ? ` · ${formatDuration(att.durationSec)}` : ''}
                    </span>
                  </div>
                )}
                {att.kind === 'audio' && (
                  <div className="flex h-14 w-12 shrink-0 items-center justify-center rounded-lg bg-forest-tint text-forest">
                    <FileAudio className="h-5 w-5" />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-1">
                    <p className="truncate text-xs font-semibold text-ink">{att.name}</p>
                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      className="rounded p-0.5 text-ink-muted hover:bg-paper-muted hover:text-ink"
                      aria-label={`Remove ${att.name}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-[10px] text-ink-muted">
                    {att.kind.toUpperCase()} · {formatBytes(att.size)}
                    {att.durationSec && att.kind === 'audio' ? ` · ${formatDuration(att.durationSec)}` : ''}
                  </p>
                  {att.kind === 'audio' && (
                    <audio controls src={att.url} className="h-7 w-full" preload="metadata" />
                  )}
                  {(att.kind === 'image' || att.kind === 'video') && (
                    <input
                      type="text"
                      value={att.caption ?? ''}
                      onChange={(e) => updateCaption(att.id, e.target.value)}
                      placeholder={
                        multimodalCloud
                          ? 'Optional note about this file…'
                          : 'Describe diagram/topic (boosts offline RAG)…'
                      }
                      className="w-full rounded-md border border-paper-border bg-white px-2 py-1 text-[11px] text-ink placeholder:text-ink-muted focus:border-forest focus:outline-none"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Voice Recording Banner */}
        {recordingVoice && (
          <div className="mb-2.5 flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50/70 p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
                <span className="text-xs font-semibold text-red-900">
                  Listening… {formatDuration(voiceSeconds)}
                </span>
                <div className="flex h-6 items-center gap-0.5" aria-hidden="true">
                  {waveformBars.map((h, i) => (
                    <span
                      key={i}
                      className="w-1 rounded-full bg-red-500 transition-all duration-75"
                      style={{ height: `${Math.max(4, Math.round((h / 100) * 24))}px` }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => stopVoiceRecording(false)}
                  className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => stopVoiceRecording(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700"
                >
                  <Square className="h-3 w-3" /> Attach
                </button>
              </div>
            </div>
            {liveTranscript && (
              <p className="text-xs italic text-red-950">“{liveTranscript}”</p>
            )}
          </div>
        )}

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onPaste={(e) => {
            const imgs = Array.from(e.clipboardData.files).filter((f) =>
              f.type.startsWith('image/')
            );
            if (imgs.length > 0) handleFiles(imgs);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (canSend) onSubmit();
            }
          }}
          placeholder={placeholder}
          disabled={disabled}
          className="w-full resize-none bg-transparent px-1 py-1 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:outline-none disabled:opacity-60"
        />

        {/* Upload / Error Status */}
        {(uploadingLabel || mediaError) && (
          <div className="mt-1 flex items-center gap-2 px-1 text-xs">
            {uploadingLabel && (
              <span className="inline-flex items-center gap-1.5 font-medium text-forest">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> {uploadingLabel}
              </span>
            )}
            {mediaError && <span className="text-red-700">{mediaError}</span>}
          </div>
        )}

        {/* Bottom Multimodal Toolbar */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-paper-border pt-2">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              disabled={disabled || recordingVoice}
              title="Upload an image or textbook photo"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:bg-paper-linen hover:text-forest disabled:opacity-50"
            >
              <ImagePlus className="h-4 w-4 text-forest" />
              <span>Image</span>
            </button>

            <button
              type="button"
              onClick={() => openCapture('photo')}
              disabled={disabled || recordingVoice}
              title="Capture a photo with your camera"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-ink-secondary transition hover:bg-paper-linen hover:text-forest disabled:opacity-50"
            >
              <Camera className="h-4 w-4 text-ink-muted" />
              <span className="hidden sm:inline">Camera</span>
            </button>

            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              disabled={disabled || recordingVoice}
              title="Upload a short study video (extracts keyframes)"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:bg-paper-linen hover:text-forest disabled:opacity-50"
            >
              <Film className="h-4 w-4 text-[#234B8A]" />
              <span>Video</span>
            </button>

            <button
              type="button"
              onClick={() => openCapture('video')}
              disabled={disabled || recordingVoice}
              title="Record a short video clip"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-ink-secondary transition hover:bg-paper-linen hover:text-forest disabled:opacity-50"
            >
              <Video className="h-4 w-4 text-ink-muted" />
              <span className="hidden sm:inline">Record</span>
            </button>

            <button
              type="button"
              onClick={() => (recordingVoice ? stopVoiceRecording(true) : startVoiceRecording())}
              disabled={disabled}
              title="Ask with your voice (records + live transcribes)"
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition disabled:opacity-50',
                recordingVoice
                  ? 'bg-red-600 text-white'
                  : 'text-ink-secondary hover:bg-paper-linen hover:text-forest'
              )}
            >
              <Mic className={cn('h-4 w-4', recordingVoice ? 'text-white' : 'text-ochre')} />
              <span>Voice</span>
            </button>

            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              disabled={disabled || recordingVoice}
              title="Upload an audio clip"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-ink-secondary transition hover:bg-paper-linen hover:text-forest disabled:opacity-50"
            >
              <FileAudio className="h-4 w-4 text-ink-muted" />
              <span className="hidden md:inline">Audio</span>
            </button>

            {/* Sample Textbook Diagram Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setSamplesOpen((o) => !o)}
                disabled={disabled || recordingVoice}
                className="inline-flex items-center gap-1 rounded-lg border border-paper-border bg-paper px-2.5 py-1 text-xs font-medium text-ink-secondary transition hover:border-forest-border hover:text-forest"
              >
                <Sparkles className="h-3.5 w-3.5 text-ochre" />
                <span>Sample diagram</span>
              </button>
              {samplesOpen && (
                <div className="absolute bottom-full left-0 z-30 mb-2 w-72 rounded-xl border border-paper-strong bg-white p-2 shadow-card">
                  <p className="px-2 py-1 text-[11px] font-semibold text-ink-muted">
                    Try a sample textbook image:
                  </p>
                  {SAMPLE_DIAGRAMS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => addSampleDiagram(s)}
                      className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition hover:bg-paper-linen"
                    >
                      <img
                        src={s.url}
                        alt={s.label}
                        className="h-10 w-14 shrink-0 rounded border border-paper-border bg-paper object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">{s.label}</p>
                        <p className="text-[10px] text-ink-muted">{s.subject}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onSubmit}
            disabled={!canSend}
            aria-label="Send question"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-forest px-4 text-xs font-semibold text-white shadow-soft transition hover:bg-forest-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            {disabled ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <span>Ask Tutor</span>
                <ArrowUp className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Camera / Video Capture Modal */}
      {captureMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-paper-strong bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-paper-border px-4 py-3">
              <h4 className="text-sm font-semibold text-ink">
                {captureMode === 'photo' ? 'Capture Textbook Photo' : 'Record Study Video (max 30s)'}
              </h4>
              <button
                type="button"
                onClick={() => {
                  cleanupCamera();
                  setCaptureMode(null);
                }}
                className="rounded-lg p-1 text-ink-muted hover:bg-paper-linen"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative bg-ink">
              <video
                ref={previewVideoRef}
                muted
                playsInline
                className="aspect-video w-full object-cover"
              />
              {recordingVideo && (
                <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-1 font-mono text-xs font-semibold text-white">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                  REC {formatDuration(videoSeconds)}
                </span>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 bg-paper px-4 py-3">
              {captureMode === 'photo' ? (
                <button
                  type="button"
                  onClick={snapPhoto}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-hover"
                >
                  <Camera className="h-4 w-4" /> Capture & Attach
                </button>
              ) : recordingVideo ? (
                <button
                  type="button"
                  onClick={stopVideoCapture}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                >
                  <Square className="h-3.5 w-3.5" /> Stop & Attach
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startVideoCapture}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-hover"
                >
                  <Video className="h-4 w-4" /> Start Recording
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
