"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Ghi âm giọng người học, lưu theo chỉ số câu. `onRecorded(idx, durationMs, blob)` gọi khi bản ghi kết thúc.
 * `onError`: không mở được micro (không truyền → hộp thoại của trình duyệt).
 * `releaseMic`: tắt micro sau mỗi bản ghi — để mở thì iOS phát video nhỏ tiếng / rè.
 */
export function useRecorder(
  onRecorded?: (key: number, durationMs: number, blob: Blob) => void,
  { onError, releaseMic = false }: { onError?: () => void; releaseMic?: boolean } = {},
) {
  const [opening, setOpening] = useState(false); // đang mở micro (có thể đang hỏi quyền) — chưa ghi
  const [recordingKey, setRecordingKey] = useState<number | null>(null);
  const [recordings, setRecordings] = useState<Record<number, string>>({});
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const urlsRef = useRef<Record<number, string>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mountedRef = useRef(true);
  const openingRef = useRef(false); // đang chờ người học cho phép micro
  const cancelsRef = useRef(0); // huỷ trong lúc đang chờ micro → mở xong thì không ghi nữa
  const onRecordedRef = useRef(onRecorded);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onRecordedRef.current = onRecorded;
    onErrorRef.current = onError;
  });

  const closeMic = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const stopPlay = useCallback(() => {
    if (!audioRef.current) return;
    audioRef.current.pause();
    audioRef.current = null;
  }, []);

  const stop = useCallback(() => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  /** Bỏ bản đang ghi (không lưu, không gọi onRecorded) và tắt micro */
  const cancel = useCallback(() => {
    cancelsRef.current++;
    const rec = recorderRef.current;
    recorderRef.current = null;
    if (rec) {
      rec.onstop = null;
      if (rec.state === "recording") rec.stop();
    }
    closeMic();
    setRecordingKey(null);
  }, [closeMic]);

  /** true = đã bắt đầu ghi */
  const start = useCallback(
    async (key: number): Promise<boolean> => {
      if (openingRef.current) return false;
      stop();
      stopPlay();
      const cancels = cancelsRef.current;
      openingRef.current = true;
      setOpening(true);
      try {
        streamRef.current ??= await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        if (!mountedRef.current || cancels !== cancelsRef.current) return false;
        if (onErrorRef.current) onErrorRef.current();
        else alert("Không truy cập được micro. Hãy cho phép quyền micro trong trình duyệt.");
        return false;
      } finally {
        openingRef.current = false;
        if (mountedRef.current) setOpening(false);
      }
      if (!mountedRef.current || cancels !== cancelsRef.current) {
        closeMic();
        return false;
      }
      const rec = new MediaRecorder(streamRef.current);
      const chunks: Blob[] = [];
      const startedAt = Date.now();
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        if (recorderRef.current === rec) recorderRef.current = null;
        if (releaseMic) closeMic();
        if (!mountedRef.current) return;
        const durationMs = Date.now() - startedAt;
        const blob = new Blob(chunks, { type: rec.mimeType });
        const url = URL.createObjectURL(blob);
        if (urlsRef.current[key]) URL.revokeObjectURL(urlsRef.current[key]);
        urlsRef.current[key] = url;
        setRecordings((r) => ({ ...r, [key]: url }));
        setRecordingKey(null);
        onRecordedRef.current?.(key, durationMs, blob);
      };
      recorderRef.current = rec;
      rec.start();
      setRecordingKey(key);
      return true;
    },
    [stop, stopPlay, closeMic, releaseMic],
  );

  const play = useCallback(
    (key: number) => {
      const url = recordings[key];
      if (!url) return;
      stopPlay();
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => {
        if (audioRef.current === audio) audioRef.current = null;
      };
      void audio.play();
    },
    [recordings, stopPlay],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopPlay();
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      recorderRef.current = null;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      Object.values(urlsRef.current).forEach((u) => URL.revokeObjectURL(u));
      urlsRef.current = {};
    };
  }, [stopPlay]);

  return { opening, recordingKey, recordings, start, stop, cancel, play, stopPlay };
}
