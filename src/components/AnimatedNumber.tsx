import React, { useEffect, useRef, useState } from 'react';
import { formatSigned } from '../scoring';

interface Props {
  value: number;
  signed?: boolean;
  className?: string;
  duration?: number;
}

export const AnimatedNumber: React.FC<Props> = ({
  value,
  signed = true,
  className = '',
  duration = 380,
}) => {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const startVal = fromRef.current;
    const diff = value - startVal;
    if (diff === 0) {
      setDisplay(value);
      return;
    }

    const startTime = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      // Ease-out quintic for crisp iOS deceleration
      const eased = 1 - Math.pow(1 - t, 4);
      const current = Math.round(startVal + diff * eased);
      setDisplay(current);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = value;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      fromRef.current = value;
    };
  }, [value, duration]);

  return (
    <span className={`num ${className}`}>
      {signed ? formatSigned(display) : display}
    </span>
  );
};
