import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AccessibleButton } from '../components/AccessibleButton';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { InputField } from '../components/InputField';
import { useAccessibility } from '../context/AccessibilityContext';
import { spacing } from '../theme/designSystem';

const FILTERS = ['All', 'Notes', 'Transcript', 'Board Text'] as const;

export function SearchScreen() {
  const { palette, fontScale } = useAccessibility();
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<(typeof FILTERS)[number]>('All');

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: palette.background }]}
    >
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: palette.textPrimary, fontSize: 28 * fontScale }]}
      >
        Search Lectures
      </Text>

      <Card>
        <InputField
          label="Search across notes, transcripts, and board text"
          placeholder="Search keywords, formulas, or topics..."
          value={query}
          onChangeText={setQuery}
        />
        <View style={styles.filters}>
          {FILTERS.map((filter) => (
            <AccessibleButton
              key={filter}
              label={filter}
              variant={activeFilter === filter ? 'primary' : 'secondary'}
              onPress={() => setActiveFilter(filter)}
            />
          ))}
        </View>
      </Card>

      <EmptyState
        title={query.trim() ? `No results for "${query.trim()}"` : 'Ready to search'}
        description={`Searching in: ${activeFilter}. Capture or sync lectures to index them here.`}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  title: {
    fontWeight: '700',
  },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
