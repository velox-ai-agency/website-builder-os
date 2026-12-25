import React, { useEffect, useRef, useState } from 'react';

interface LiveSiteFrameProps {
  src: string;
  title: string;
  desktopWidth?: number;
  interactive?: boolean;
  fitHeight?: boolean;
  className?: string;
}

/**
 * Renders a generated website at a true desktop viewport width (default 1280px)
 * and proportionally scales it to fit the container via ResizeObserver.
 * - Thumbnail mode (`interactive={false}`): non-blocking miniature snapshot.
 * - Preview/Compare mode (`interactive={true}`): keeps full vertical scrolling
 *   and interaction while preserving the real desktop layout.
 */
export const LiveSiteFrame: React.FC<LiveSiteFrameProps> = ({
  src,
  title,
  desktopWidth = 1280,
  interactive = false,
  fitHeight = false,
  className,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(false);
  }, [src]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      setSize({ w: el.clientWidth, h: el.clientHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = size.w > 0 ? (size.w < desktopWidth ? size.w / desktopWidth : 1) : 1;
  const iframeWidth = scale < 1 ? desktopWidth : '100%';
  const iframeHeight =
    scale < 1
      ? size.h > 0
        ? Math.ceil(size.h / scale)
        : 800
      : '100%';

  return (
    <div
      ref={wrapRef}
      className={className}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        background: '#101216',
      }}
    >
      {!loaded && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(110deg, rgba(255,255,255,0.03) 30%, rgba(255,255,255,0.08) 50%, rgba(255,255,255,0.03) 70%)',
            backgroundSize: '200% 100%',
            animation: 'lvShimmer 1.4s ease-in-out infinite',
            zIndex: 1,
            pointerEvents: 'none',
          }}
        />
      )}
      {size.w > 0 && (
        <iframe
          src={src}
          title={title}
          loading={interactive ? 'eager' : 'lazy'}
          tabIndex={interactive ? 0 : -1}
          aria-hidden={interactive ? undefined : true}
          sandbox={interactive ? 'allow-scripts allow-same-origin allow-forms allow-popups' : 'allow-scripts allow-same-origin'}
          onLoad={() => setLoaded(true)}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: iframeWidth,
            height: iframeHeight,
            border: 'none',
            background: '#fff',
            transform: scale < 1 ? `scale(${scale})` : undefined,
            transformOrigin: 'top left',
            pointerEvents: interactive ? 'auto' : 'none',
            opacity: loaded ? 1 : 0,
            transition: 'opacity 0.2s ease',
            display: 'block',
          }}
        />
      )}
    </div>
  );
};
