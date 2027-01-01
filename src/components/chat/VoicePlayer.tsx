"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Play, Pause, AlertCircle } from "lucide-react";
import { formatDuration } from "@/lib/format";
import { Spinner } from "@/components/ui/Spinner";

// منسّق عام لضمان تشغيل رسالة صوتية واحدة فقط في كل لحظة
let activeAudioStopper: (() => void) | null = null;

interface VoicePlayerProps {
  src: string | null;
  durationHint?: number | null;
  seed?: string;
  isMine?: boolean;
  loading?: boolean;
}

const SPEEDS = [1, 1.5, 2] as const;
const BAR_COUNT = 28;

export function VoicePlayer({
  src,
  durationHint,
  seed = "voice",
  isMine = false,
  loading = false,
}: VoicePlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(durationHint ?? 0);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [audioError, setAudioError] = useState(false);

  // توليد شكل موجي ثابت وجميل لكل رسالة انطلاقاً من معرّفها
  const bars = useMemo(() => {
    const out: number[] = [];
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) {
      hash = (hash * 33 + seed.charCodeAt(i)) % 997;
    }
    for (let i = 0; i < BAR_COUNT; i += 1) {
      hash = (hash * 17 + i * 29 + 13) % 997;
      const wave = Math.sin((i / BAR_COUNT) * Math.PI) * 0.55 + 0.45;
      const height = Math.max(22, Math.min(96, Math.round(((hash % 65) + 25) * wave)));
      out.push(height);
    }
    return out;
  }, [seed]);

  useEffect(() => {
    if (durationHint && durationHint > 0 && duration === 0) {
      setDuration(durationHint);
    }
  }, [durationHint, duration]);

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      if (audio) {
        audio.pause();
      }
    };
  }, []);

  const stopPlaybackRef = useRef<() => void>(() => {});
  const stopPlayback = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
    }
    setPlaying(false);
  };
  stopPlaybackRef.current = stopPlayback;

  useEffect(() => {
    return () => {
      if (activeAudioStopper === stopPlaybackRef.current) {
        activeAudioStopper = null;
      }
    };
  }, []);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !src) return;

    if (playing) {
      stopPlayback();
      if (activeAudioStopper === stopPlayback) activeAudioStopper = null;
      return;
    }

    if (activeAudioStopper && activeAudioStopper !== stopPlayback) {
      activeAudioStopper();
    }

    setAudioError(false);
    try {
      audio.playbackRate = SPEEDS[speedIdx];
      await audio.play();
      activeAudioStopper = stopPlayback;
      setPlaying(true);
    } catch {
      setAudioError(true);
      setPlaying(false);
    }
  };

  const cycleSpeed = () => {
    const nextIdx = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(nextIdx);
    if (audioRef.current) {
      audioRef.current.playbackRate = SPEEDS[nextIdx];
    }
  };

  const handleSeek = (barIndex: number) => {
    const audio = audioRef.current;
    if (!audio || !duration || !Number.isFinite(duration)) return;
    const ratio = (barIndex + 0.5) / BAR_COUNT;
    const target = ratio * duration;
    audio.currentTime = target;
    setCurrentTime(target);
  };

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <div className="flex items-center gap-2.5 min-w-[235px] max-w-[300px] py-0.5">
      {src && (
        <audio
          ref={audioRef}
          src={src}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onEnded={() => {
            setPlaying(false);
            setCurrentTime(0);
            if (activeAudioStopper === stopPlayback) activeAudioStopper = null;
          }}
          onError={() => {
            setAudioError(true);
            setPlaying(false);
          }}
        />
      )}

      <button
        type="button"
        onClick={togglePlay}
        disabled={loading || !src}
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition cursor-pointer disabled:opacity-60 ${
          isMine
            ? "bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]"
            : "bg-[var(--accent-soft)] text-[var(--accent)] hover:opacity-90"
        }`}
        aria-label={playing ? "إيقاف مؤقت" : "تشغيل الرسالة الصوتية"}
      >
        {loading ? (
          <Spinner className="h-4 w-4" />
        ) : audioError ? (
          <AlertCircle className="h-4 w-4" />
        ) : playing ? (
          <Pause className="h-4 w-4 fill-current" />
        ) : (
          <Play className="h-4 w-4 fill-current -ms-0.5" />
        )}
      </button>

      <div className="flex-1 flex flex-col gap-1.5 min-w-0">
        {/* أشرطة الموجة الصوتية القابلة للنقر والتقديم */}
        <div
          className="flex items-center gap-[2px] h-7"
          dir="ltr"
          role="slider"
          aria-label="تقدّم الرسالة الصوتية"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
        >
          {bars.map((height, idx) => {
            const active = idx / BAR_COUNT <= progress && (playing || currentTime > 0);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleSeek(idx)}
                className="flex-1 h-full flex items-center justify-center cursor-pointer group"
                tabIndex={-1}
              >
                <span
                  style={{ height: `${height}%` }}
                  className={`w-[2.5px] rounded-full transition-colors ${
                    active
                      ? "bg-[var(--accent)]"
                      : isMine
                      ? "bg-lime-900/25 dark:bg-lime-100/30 group-hover:bg-lime-800/45"
                      : "bg-slate-400/45 dark:bg-slate-500/45 group-hover:bg-lime-600/60"
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-secondary)]">
          <span className="tabular-nums" dir="ltr">
            {playing || currentTime > 0 ? formatDuration(currentTime) : formatDuration(duration)}
            {duration > 0 && (playing || currentTime > 0) ? ` / ${formatDuration(duration)}` : ""}
          </span>

          <button
            type="button"
            onClick={cycleSpeed}
            className="rounded-md bg-black/5 dark:bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold hover:bg-black/10 dark:hover:bg-white/15 transition tabular-nums cursor-pointer"
            dir="ltr"
            title="تغيير سرعة التشغيل"
          >
            {SPEEDS[speedIdx]}x
          </button>
        </div>
      </div>
    </div>
  );
}
