import React, { createContext, useContext, useMemo, useState } from 'react';
import {
  ColorPalette,
  highContrastPalette,
  lightPalette,
} from '../theme/designSystem';

interface AccessibilityContextValue {
  highContrast: boolean;
  setHighContrast: (value: boolean) => void;
  fontScale: number;
  setFontScale: (value: number) => void;
  reducedMotion: boolean;
  setReducedMotion: (value: boolean) => void;
  palette: ColorPalette;
}

const AccessibilityContext = createContext<AccessibilityContextValue | null>(
  null,
);

export function AccessibilityProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [highContrast, setHighContrast] = useState(false);
  const [fontScale, setFontScale] = useState(1);
  const [reducedMotion, setReducedMotion] = useState(false);

  const value = useMemo(
    () => ({
      highContrast,
      setHighContrast,
      fontScale,
      setFontScale,
      reducedMotion,
      setReducedMotion,
      palette: highContrast ? highContrastPalette : lightPalette,
    }),
    [highContrast, fontScale, reducedMotion],
  );

  return (
    <AccessibilityContext.Provider value={value}>
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error(
      'useAccessibility must be used inside AccessibilityProvider',
    );
  }
  return ctx;
}
