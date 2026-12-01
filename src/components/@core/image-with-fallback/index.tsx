import { Image, type ImageProps } from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";

interface FallbackImageProps extends ImageProps {
  fallbackSrc: string;
}

export function ImageWithFallback({ src, fallbackSrc, alt = "", ...props }: FallbackImageProps) {
  const [hasError, setHasError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setHasError(false);
    // Handle images that already failed before hydration attached onError
    const img = imgRef.current;
    if (src && img && img.complete && img.naturalWidth === 0) {
      setHasError(true);
    }
  }, [src]);

  const imageSrc = src && !hasError ? src : fallbackSrc;

  return (
    <Image
      ref={imgRef}
      src={imageSrc}
      alt={alt}
      onError={() => {
        if (!hasError) setHasError(true);
      }}
      {...props}
    />
  );
}
