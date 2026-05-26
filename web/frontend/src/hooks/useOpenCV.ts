import { useEffect, useState } from 'react';

let loadPromise: Promise<unknown> | null = null;

async function doLoad(): Promise<unknown> {
  const mod: any = await import('@techstark/opencv-js');
  const cv = mod.default ?? mod;
  if (typeof cv.getBuildInformation === 'function') {
    return cv;
  }
  return new Promise((resolve, reject) => {
    const prev = cv.onRuntimeInitialized;
    cv.onRuntimeInitialized = () => {
      if (typeof prev === 'function') prev();
      resolve(cv);
    };
    setTimeout(() => reject(new Error('OpenCV WASM load timeout')), 30000);
  });
}

export function loadOpenCV(): Promise<unknown> {
  if (!loadPromise) {
    loadPromise = doLoad();
  }
  return loadPromise;
}

export function useOpenCV() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadOpenCV()
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err : new Error(String(err)));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { ready, error };
}
