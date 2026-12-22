import { useState, type ImgHTMLAttributes, type ReactNode } from 'react';

/** A picture that could not be loaded shows nothing (or what stands in for it), never a broken-picture mark. */
export function Photo({ fallback = null, alt = '', ...props }: ImgHTMLAttributes<HTMLImageElement> & { fallback?: ReactNode }) {
  const [failed, setFailed] = useState<string | undefined>(undefined);
  return failed !== undefined && failed === props.src ? fallback : <img {...props} alt={alt} onError={() => setFailed(props.src)} />;
}
