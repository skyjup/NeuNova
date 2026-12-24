import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { Message, Settings, Profile } from '../../types/domain';
import { MessageBubble } from './MessageBubble';
/** Variable-height window. All transcript rows remain in the database, not in the DOM. */
export function VirtualMessages({
  messages,
  scroller,
  pinned,
  settings,
  busy,
  profile,
}: {
  messages: Message[];
  scroller: RefObject<HTMLDivElement | null>;
  pinned: RefObject<boolean>;
  settings: Settings;
  busy: boolean;
  profile: Profile;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [margin, setMargin] = useState(0);
  useEffect(() => {
    const update = () => {
      if (root.current && scroller.current)
        setMargin(
          root.current.getBoundingClientRect().top -
            scroller.current.getBoundingClientRect().top +
            scroller.current.scrollTop,
        );
    };
    update();
    const observer = new ResizeObserver(update);
    if (scroller.current) observer.observe(scroller.current);
    return () => observer.disconnect();
  }, [scroller]);
  const virtual = useVirtualizer({
    count: messages.length,
    getScrollElement: () => scroller.current,
    estimateSize: (i) => Math.min(1800, 120 + messages[i].content.length * 0.32),
    overscan: 6,
    getItemKey: (i) => messages[i].id,
    scrollMargin: margin,
    useAnimationFrameWithResizeObserver: true,
  });
  const total = virtual.getTotalSize();
  useLayoutEffect(() => {
    if (pinned.current && messages.length) {
      const frame = requestAnimationFrame(() => {
        const el = scroller.current;
        if (!el || !pinned.current) return;
        el.scrollTop = el.scrollHeight;
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [messages, total, pinned, scroller]);
  return (
    <div
      ref={root}
      className="virtual-messages"
      style={{ height: total, position: 'relative' }}
      aria-label="Riwayat percakapan"
    >
      {virtual.getVirtualItems().map((item) => (
        <div
          key={item.key}
          data-index={item.index}
          ref={virtual.measureElement}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            transform: `translateY(${item.start - margin}px)`,
          }}
        >
          <MessageBubble
            message={messages[item.index]}
            last={item.index === messages.length - 1}
            busy={busy}
            settings={settings}
            profile={profile}
          />
        </div>
      ))}
    </div>
  );
}
