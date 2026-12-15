// Motion tokens (docs/DESIGN.md section 11). Only transform and opacity are animated.
export const duration = { fast: 0.15, base: 0.25, slow: 0.4 };
export const ease = {
  out: [0.22, 1, 0.36, 1] as const,
  in: [0.55, 0, 1, 0.45] as const,
};

/**
 * Route change: the new page fades in rising 8 px; instant under reduced motion. No exit fade:
 * a page kept on screen while fading out reads the new address, so its guards would redirect again.
 */
export const pageTransition = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: duration.base, ease: ease.out } },
};

/** Lists: 40 ms apart, first 8 items only. */
export const stagger = (index: number) => ({
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: duration.base, ease: ease.out, delay: Math.min(index, 7) * 0.04 },
  },
});
