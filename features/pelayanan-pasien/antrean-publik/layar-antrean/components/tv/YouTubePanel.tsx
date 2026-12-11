'use client';

import { useEffect, useMemo, useRef } from 'react';
import { PlaySquare } from 'lucide-react';
import { registerDisplayFrame } from '@/lib/announcement/display-media';

const YOUTUBE_HOSTS = ['www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com', 'youtube-nocookie.com'];

/**
 * URL iframe dari URL embed playlist yang sudah dinormalisasi server
 * (`youtube.com/embed/videoseries?list=ID`). Selain host YouTube ditolak.
 */
function buildEmbedSrc(url: string, muted: boolean): string | null {
  try {
    const parsed = new URL(url);
    const list = parsed.searchParams.get('list');
    if (!YOUTUBE_HOSTS.includes(parsed.hostname) || !list) return null;

    const src = new URL('https://www.youtube.com/embed/videoseries');
    src.search = new URLSearchParams({
      list,
      autoplay: '1',
      mute: muted ? '1' : '0',
      loop: '1',
      rel: '0',
      controls: '0',
      playsinline: '1',
      iv_load_policy: '3',
      enablejsapi: '1',
      origin: window.location.origin,
    }).toString();
    return src.toString();
  } catch {
    return null;
  }
}

/** Waktu kirim ulang perintah volume setelah iframe dimuat (pemutar YouTube perlu waktu siap). */
const SYNC_DELAYS_MS = [800, 2500, 6000];

/**
 * Playlist YouTube di panel kanan layar TV, seperti video layar NAVA:
 * diputar otomatis & berulang, dan dikecilkan selama nomor antrean disuarakan.
 */
export default function YouTubePanel({
  url,
  muted,
  volume,
  duckVolume,
}: {
  url: string;
  muted: boolean;
  volume: number;
  duckVolume: number;
}) {
  const ref = useRef<HTMLIFrameElement>(null);
  const src = useMemo(() => buildEmbedSrc(url, muted), [url, muted]);

  useEffect(() => {
    const iframe = ref.current;
    if (!iframe || !src) return;

    const frame = registerDisplayFrame(iframe, { preferMuted: muted, normalVolume: volume, duckVolume });
    const timers: number[] = [];
    const onLoad = () => SYNC_DELAYS_MS.forEach((ms) => timers.push(window.setTimeout(frame.sync, ms)));

    iframe.addEventListener('load', onLoad);
    // Volume diubah dari pengaturan tanpa memuat ulang iframe.
    frame.sync();

    return () => {
      iframe.removeEventListener('load', onLoad);
      timers.forEach(clearTimeout);
      frame.unregister();
    };
  }, [src, muted, volume, duckVolume]);

  return (
    <div className="flex-1 min-h-0 bg-white rounded-[1.5rem] shadow-sm border border-slate-100 p-4 flex flex-col overflow-hidden">
      <div className="relative flex-1 min-h-0 rounded-2xl overflow-hidden bg-slate-900">
        {src ? (
          <iframe
            ref={ref}
            key={src}
            src={src}
            title="Video informasi klinik"
            className="absolute inset-0 w-full h-full"
            allow="autoplay; encrypted-media; picture-in-picture"
            // YouTube menolak embed tanpa Referer (error 153).
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-400">
            <PlaySquare className="w-12 h-12" />
            <p className="text-sm">Playlist YouTube belum diatur dengan benar.</p>
          </div>
        )}
      </div>
    </div>
  );
}
