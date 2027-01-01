import { useEffect, useState } from "react";
import { resolveMediaSignedUrl } from "@/lib/upload";

export function useSignedUrl(
  bucket: string | null,
  path: string | null,
  fallbackUrl: string | null,
  localUrl?: string
): { url: string | null; loading: boolean; error: boolean } {
  const [url, setUrl] = useState<string | null>(() => {
    if (localUrl) return localUrl;
    if (fallbackUrl && !fallbackUrl.startsWith("storage://")) return fallbackUrl;
    return null;
  });
  const [loading, setLoading] = useState<boolean>(() => Boolean(!localUrl && bucket && path));
  const [error, setError] = useState(false);

  useEffect(() => {
    if (localUrl) {
      setUrl(localUrl);
      setLoading(false);
      setError(false);
      return;
    }

    if (!bucket || !path) {
      const usable = fallbackUrl && !fallbackUrl.startsWith("storage://") ? fallbackUrl : null;
      setUrl(usable);
      setLoading(false);
      setError(!usable);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(false);

    resolveMediaSignedUrl(bucket, path, fallbackUrl)
      .then((resolved) => {
        if (cancelled) return;
        setUrl(resolved);
        setError(!resolved);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setUrl(null);
        setError(true);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [bucket, path, fallbackUrl, localUrl]);

  return { url, loading, error };
}
