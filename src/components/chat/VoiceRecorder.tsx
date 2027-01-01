"use client";

import React, { useEffect, useRef, useState } from "react";
import { Trash2, Square, Send, Mic, Play, Pause } from "lucide-react";
import { formatDuration } from "@/lib/format";

interface VoiceRecorderProps {
  onSend: (blob: Blob, durationSeconds: number, mimeType: string) => void;
  onCancel: () => void;
  onError: (message: string) => void;
}

const MAX_SECONDS = 300; // 5 دقائق كحد أقصى
const MIN_SECONDS = 1;

function pickSupportedMimeType(): string {
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
    "audio/ogg",
  ];
  if (typeof MediaRecorder === "undefined") return "";
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return "";
}

export function VoiceRecorder({ onSend, onCancel, onError }: VoiceRecorderProps) {
  const [phase, setPhase] = useState<"requesting" | "recording" | "preview">("requesting");
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState<number[]>(() => Array(20).fill(18));
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedMime, setRecordedMime] = useState("audio/webm");
  const [previewPlaying, setPreviewPlaying] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);
  const autoSendRef = useRef<boolean>(false);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const elapsedRef = useRef<number>(0);

  const cleanupResources = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  useEffect(() => {
    let cancelled = false;

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        onError("متصفحك لا يدعم تسجيل الرسائل الصوتية.");
        onCancel();
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const mimeType = pickSupportedMimeType();
        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);

        const actualMime = (recorder.mimeType || mimeType || "audio/webm").split(";")[0];
        setRecordedMime(actualMime);
        chunksRef.current = [];
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
        };

        recorder.onstop = () => {
          const finalDuration = Math.max(
            elapsedRef.current,
            (Date.now() - startTimeRef.current) / 1000
          );
          const blob = new Blob(chunksRef.current, { type: actualMime });
          cleanupResources();

          if (finalDuration < MIN_SECONDS || blob.size === 0) {
            onError("التسجيل قصير جداً، اضغط مع التحدث لثانية على الأقل.");
            onCancel();
            return;
          }

          if (autoSendRef.current) {
            onSend(blob, finalDuration, actualMime);
            return;
          }

          const previewUrl = URL.createObjectURL(blob);
          urlRef.current = previewUrl;
          setRecordedBlob(blob);
          setRecordedUrl(previewUrl);
          setElapsed(finalDuration);
          setPhase("preview");
        };

        // تحليل مستوى الصوت لعرض أشرطة حية
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);

          let lastUpdate = 0;
          const tickMeter = (now: number) => {
            if (now - lastUpdate > 90) {
              lastUpdate = now;
              analyser.getByteFrequencyData(dataArray);
              const avg =
                dataArray.reduce((sum, v) => sum + v, 0) / Math.max(1, dataArray.length);
              const barHeight = Math.max(14, Math.min(100, Math.round((avg / 140) * 100)));
              setLevels((prev) => [...prev.slice(1), barHeight]);
            }
            rafRef.current = requestAnimationFrame(tickMeter);
          };
          rafRef.current = requestAnimationFrame(tickMeter);
        }

        recorder.start(200);
        startTimeRef.current = Date.now();
        elapsedRef.current = 0;
        setPhase("recording");

        timerRef.current = window.setInterval(() => {
          const sec = (Date.now() - startTimeRef.current) / 1000;
          elapsedRef.current = sec;
          setElapsed(sec);
          if (sec >= MAX_SECONDS) {
            autoSendRef.current = false;
            recorder.stop();
          }
        }, 250);
      } catch (err) {
        cleanupResources();
        const message =
          err instanceof Error && err.name === "NotAllowedError"
            ? "يرجى السماح بالوصول إلى الميكروفون من إعدادات المتصفح."
            : "تعذّر الوصول إلى الميكروفون.";
        onError(message);
        onCancel();
      }
    };

    void start();

    return () => {
      cancelled = true;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      }
      cleanupResources();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStopToPreview = () => {
    autoSendRef.current = false;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  };

  const handleSendClick = () => {
    if (phase === "recording") {
      autoSendRef.current = true;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        mediaRecorderRef.current.stop();
      }
      return;
    }
    if (phase === "preview" && recordedBlob) {
      onSend(recordedBlob, elapsed, recordedMime);
    }
  };

  const handleCancel = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
    }
    cleanupResources();
    onCancel();
  };

  const togglePreviewPlay = () => {
    const audio = previewAudioRef.current;
    if (!audio) return;
    if (previewPlaying) {
      audio.pause();
      setPreviewPlaying(false);
    } else {
      void audio.play();
      setPreviewPlaying(true);
    }
  };

  return (
    <div className="flex items-center gap-2.5 rounded-2xl border border-lime-500/30 bg-[var(--accent-soft)]/60 px-3 py-2">
      <button
        type="button"
        onClick={handleCancel}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-rose-600 hover:bg-rose-500/10 transition cursor-pointer"
        aria-label="إلغاء التسجيل"
        title="إلغاء التسجيل"
      >
        <Trash2 className="h-4 w-4" />
      </button>

      {phase === "requesting" ? (
        <div className="flex-1 flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <Mic className="h-4 w-4 text-[var(--accent)] animate-pulse" />
          <span>جاري طلب إذن الميكروفون...</span>
        </div>
      ) : phase === "recording" ? (
        <div className="flex-1 flex items-center gap-3 min-w-0">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-rose-500 animate-pulse" />
          <span className="text-sm font-semibold tabular-nums text-[var(--text-primary)]" dir="ltr">
            {formatDuration(elapsed)}
          </span>
          <div className="flex-1 flex items-center gap-[3px] h-7 overflow-hidden" dir="ltr">
            {levels.map((lvl, idx) => (
              <span
                key={idx}
                style={{ height: `${lvl}%` }}
                className="flex-1 max-w-[4px] rounded-full bg-[var(--accent)] transition-all duration-100"
              />
            ))}
          </div>
          <button
            type="button"
            onClick={handleStopToPreview}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-surface-muted)] transition cursor-pointer"
            aria-label="إيقاف للاستماع قبل الإرسال"
            title="إيقاف ومعاينة"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        </div>
      ) : (
        <div className="flex-1 flex items-center gap-2.5 min-w-0">
          {recordedUrl && (
            <audio
              ref={previewAudioRef}
              src={recordedUrl}
              onEnded={() => setPreviewPlaying(false)}
            />
          )}
          <button
            type="button"
            onClick={togglePreviewPlay}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[var(--accent)] border border-[var(--border-subtle)] cursor-pointer"
            aria-label={previewPlaying ? "إيقاف المعاينة" : "استماع للتسجيل"}
          >
            {previewPlaying ? (
              <Pause className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current -ms-0.5" />
            )}
          </button>
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            معاينة التسجيل ({formatDuration(elapsed)})
          </span>
        </div>
      )}

      <button
        type="button"
        onClick={handleSendClick}
        disabled={phase === "requesting"}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] transition disabled:opacity-50 cursor-pointer"
        aria-label="إرسال الرسالة الصوتية"
        title="إرسال"
      >
        <Send className="h-4 w-4 -scale-x-100" />
      </button>
    </div>
  );
}
