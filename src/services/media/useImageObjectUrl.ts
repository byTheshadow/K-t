import { useEffect, useState } from 'react';
import { getImageObjectUrl, releaseImageObjectUrl } from './imageStorage';

type ImageUrlState = { key: string; url?: string };

export function useImageObjectUrl(worldId?: string, mediaId?: string, thumbnail = true): string | undefined {
  const key = `${worldId ?? ''}:${mediaId ?? ''}:${thumbnail}`;
  const [state, setState] = useState<ImageUrlState>({ key });
  useEffect(() => {
    if (!worldId || !mediaId) { setState({ key }); return; }
    let active = true;
    let created: string | undefined;
    setState({ key });
    void getImageObjectUrl(worldId, mediaId, thumbnail).then((next) => {
      if (active) { created = next; setState({ key, url: next }); }
      else releaseImageObjectUrl(next);
    }).catch(() => { if (active) setState({ key }); });
    return () => { active = false; releaseImageObjectUrl(created); };
  }, [key, worldId, mediaId, thumbnail]);
  return state.key === key ? state.url : undefined;
}
