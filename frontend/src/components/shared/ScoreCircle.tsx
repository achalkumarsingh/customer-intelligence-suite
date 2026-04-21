"use client";

import { motion, useMotionValue, useTransform, animate } from "framer-motion";
import { useEffect } from "react";
import { getScoreColor } from "@/lib/utils";

interface Props {
  score: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  animate?: boolean;
}

export function ScoreCircle({ score, size = 80, strokeWidth = 6, label, animate: doAnimate = true }: Props) {
  const R = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * R;
  const color = getScoreColor(score);

  const motionScore = useMotionValue(doAnimate ? 0 : score);
  const dashOffset = useTransform(
    motionScore,
    [0, 100],
    [circumference, 0]
  );

  useEffect(() => {
    if (doAnimate) {
      const controls = animate(motionScore, score, {
        duration: 1.5,
        ease: [0.4, 0, 0.2, 1],
      });
      return controls.stop;
    }
  }, [score, doAnimate, motionScore]);

  const displayScore = Math.round(score);

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        {/* Background track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={R}
          fill="none"
          stroke="var(--bg-elevated)"
          strokeWidth={strokeWidth}
        />
        {/* Score arc */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={R}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          style={{
            strokeDashoffset: dashOffset,
            filter: `drop-shadow(0 0 6px ${color}80)`,
          }}
        />
      </svg>
      {/* Center label */}
      <div
        className="absolute inset-0 flex flex-col items-center justify-center"
        style={{ gap: 2 }}
      >
        <motion.span
          className="font-mono font-bold"
          style={{ color, fontSize: size * 0.22 }}
        >
          {displayScore}
        </motion.span>
        {label && (
          <span
            className="text-center leading-none"
            style={{ color: "var(--text-muted)", fontSize: size * 0.1, maxWidth: size * 0.7 }}
          >
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
