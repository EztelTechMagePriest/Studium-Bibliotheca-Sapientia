import { useEffect, useState } from 'react';

/** The current theme and its colors, read from the CSS tokens, updated when the theme switches. */
export function useThemeColors() {
  const read = () => {
    const css = getComputedStyle(document.documentElement);
    const v = (name: string) => css.getPropertyValue(`--${name}`).trim();
    return {
      dark: document.documentElement.dataset.theme === 'dark',
      bg: v('bg'),
      surface: v('surface'),
      text: v('text'),
      line: v('line'),
      accent: v('accent'),
      nature: v('nature'),
      seal: v('seal'),
      primary: v('primary'),
      warning: v('warning'),
    };
  };
  const [colors, setColors] = useState(read);
  useEffect(() => {
    const observer = new MutationObserver(() => setColors(read()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);
  return colors;
}
