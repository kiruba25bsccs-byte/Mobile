import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useAccessibility } from '../context/AccessibilityContext';
import { breakpoints, radii, spacing, touchTarget } from '../theme/designSystem';

export type NavTab = 'home' | 'lectures' | 'capture' | 'definitions' | 'search' | 'settings';

const NAV_ITEMS: Array<{ id: NavTab; label: string; short: string }> = [
  { id: 'home', label: 'Home', short: 'H' },
  { id: 'lectures', label: 'Lectures', short: 'L' },
  { id: 'capture', label: 'Capture', short: 'C' },
  { id: 'definitions', label: 'Glossary', short: 'G' },
  { id: 'search', label: 'Search', short: 'S' },
  { id: 'settings', label: 'Settings', short: 'A' },
];

export function NavigationShell({
  activeTab,
  onSelectTab,
  children,
}: {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  children: React.ReactNode;
}) {
  const { width } = useWindowDimensions();
  const isWide = width >= breakpoints.tablet;
  const { palette, fontScale, highContrast } = useAccessibility();

  const renderNavItem = (item: (typeof NAV_ITEMS)[number]) => {
    const selected = activeTab === item.id;
    return (
      <TouchableOpacity
        key={item.id}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        accessibilityLabel={`${item.label} tab`}
        onPress={() => onSelectTab(item.id)}
        style={[
          isWide ? styles.railItem : styles.bottomItem,
          {
            backgroundColor: selected ? palette.primarySoft : 'transparent',
            borderColor: selected && highContrast ? palette.primary : 'transparent',
            borderWidth: selected && highContrast ? 2 : 0,
          },
        ]}
      >
        <Text
          style={[
            styles.navLabel,
            {
              color: selected ? palette.primaryDark : palette.textSecondary,
              fontWeight: selected ? '700' : '500',
              fontSize: 14 * fontScale,
            },
          ]}
        >
          {item.label}
        </Text>
      </TouchableOpacity>
    );
  };

  if (isWide) {
    return (
      <View style={[styles.wideRoot, { backgroundColor: palette.background }]}>
        <View
          accessibilityRole="tablist"
          style={[
            styles.rail,
            { backgroundColor: palette.surface, borderRightColor: palette.border },
          ]}
        >
          <Text style={[styles.brand, { color: palette.primaryDark }]}>LectureLens</Text>
          {NAV_ITEMS.map(renderNavItem)}
        </View>
        <View style={styles.content}>{children}</View>
      </View>
    );
  }

  return (
    <View style={[styles.mobileRoot, { backgroundColor: palette.background }]}>
      <View style={styles.content}>{children}</View>
      <View
        accessibilityRole="tablist"
        style={[
          styles.bottomBar,
          { backgroundColor: palette.surface, borderTopColor: palette.border },
        ]}
      >
        {NAV_ITEMS.map(renderNavItem)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wideRoot: { flex: 1, flexDirection: 'row' },
  mobileRoot: { flex: 1 },
  content: { flex: 1 },
  rail: {
    width: 220,
    padding: spacing.md,
    borderRightWidth: 1,
    gap: spacing.xs,
  },
  brand: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  railItem: {
    minHeight: touchTarget.minHeight,
    borderRadius: radii.md,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  bottomBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
  },
  bottomItem: {
    flex: 1,
    minHeight: touchTarget.minHeight,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navLabel: {
    textAlign: 'center',
  },
});
