import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AccessibleButton } from '../components/AccessibleButton';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { InputField } from '../components/InputField';
import { StatusBadge } from '../components/StatusBadge';
import { useAccessibility } from '../context/AccessibilityContext';
import { api } from '../services/api';
import { spacing } from '../theme/designSystem';
import { DefinitionItem, SearchResult } from '../types';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'lecture', label: 'Lectures' },
  { key: 'note', label: 'Notes' },
  { key: 'transcript', label: 'Transcript' },
  { key: 'definition', label: 'Definitions' },
  { key: 'summary', label: 'Summaries' },
] as const;

export function SearchScreen() {
  const { palette, fontScale } = useAccessibility();
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [sort, setSort] = useState<'recent' | 'alpha'>('recent');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [savedItems, setSavedItems] = useState<DefinitionItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadSaved = useCallback(async () => {
    try {
      const res = await api.getDefinitions({ bookmarked: true });
      setSavedItems(res.definitions);
    } catch {
      setSavedItems([]);
    }
  }, []);

  const runSearch = useCallback(async () => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.search({ q: query.trim(), type: activeFilter, sort });
      setResults(res.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setLoading(false);
    }
  }, [query, activeFilter, sort]);

  useEffect(() => {
    void loadSaved();
  }, [loadSaved]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void runSearch();
    }, 250);
    return () => clearTimeout(timer);
  }, [runSearch]);

  const handleRemoveBookmark = async (item: DefinitionItem) => {
    try {
      await api.updateDefinition(item.id, { isBookmarked: false });
      await loadSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove bookmark.');
    }
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: palette.background }]}
    >
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: palette.textPrimary, fontSize: 28 * fontScale }]}
      >
        Search & Saved Items
      </Text>

      <Card>
        <InputField
          label="Global Search"
          placeholder="Search lectures, notes, transcripts, definitions, summaries..."
          value={query}
          onChangeText={setQuery}
        />
        <View style={styles.filters}>
          {FILTERS.map((f) => (
            <AccessibleButton
              key={f.key}
              label={f.label}
              variant={activeFilter === f.key ? 'primary' : 'secondary'}
              onPress={() => setActiveFilter(f.key)}
            />
          ))}
        </View>
        <View style={styles.filters}>
          <AccessibleButton
            label="Sort: Recent"
            variant={sort === 'recent' ? 'primary' : 'secondary'}
            onPress={() => setSort('recent')}
          />
          <AccessibleButton
            label="Sort: A–Z"
            variant={sort === 'alpha' ? 'primary' : 'secondary'}
            onPress={() => setSort('alpha')}
          />
          <AccessibleButton
            label="Refresh"
            variant="secondary"
            onPress={() => {
              void runSearch();
              void loadSaved();
            }}
          />
        </View>
      </Card>

      {error ? <StatusBadge label={error} tone="error" /> : null}
      {loading ? <ActivityIndicator size="large" color={palette.primary} /> : null}

      {query.trim() ? (
        <>
          <Text style={[styles.sectionTitle, { color: palette.textPrimary, fontSize: 20 * fontScale }]}>
            Search Results ({results.length})
          </Text>
          {results.length === 0 && !loading ? (
            <EmptyState
              title={`No results for "${query.trim()}"`}
              description={`Try another keyword or switch the filter from "${activeFilter}".`}
            />
          ) : (
            results.map((item) => (
              <Card key={`${item.type}-${item.id}`}>
                <View style={styles.row}>
                  <Text style={[styles.itemTitle, { color: palette.textPrimary, fontSize: 16 * fontScale }]}>
                    {item.title}
                  </Text>
                  <StatusBadge label={item.type} tone="neutral" />
                </View>
                <Text style={{ color: palette.textSecondary, fontSize: 14 * fontScale }}>
                  {item.snippet}
                </Text>
                <Text style={{ color: palette.textSecondary, fontSize: 12 * fontScale }}>
                  Lecture: {item.lectureTitle}
                </Text>
              </Card>
            ))
          )}
        </>
      ) : null}

      <Text style={[styles.sectionTitle, { color: palette.textPrimary, fontSize: 20 * fontScale }]}>
        Saved Items ({savedItems.length})
      </Text>
      {savedItems.length === 0 ? (
        <EmptyState
          title="No bookmarked definitions yet"
          description="Bookmark important definitions from the Glossary tab and they will sync here automatically."
        />
      ) : (
        savedItems.map((item) => (
          <Card key={item.id}>
            <View style={styles.row}>
              <Text style={[styles.itemTitle, { color: palette.textPrimary, fontSize: 16 * fontScale }]}>
                {item.term}
              </Text>
              <StatusBadge label="Bookmarked" tone="success" />
            </View>
            <Text style={{ color: palette.textPrimary, fontSize: 14 * fontScale }}>
              {item.definition}
            </Text>
            {item.lecture_title ? (
              <Text style={{ color: palette.textSecondary, fontSize: 12 * fontScale }}>
                Lecture: {item.lecture_title}
              </Text>
            ) : null}
            <AccessibleButton
              label="Remove Bookmark"
              variant="danger"
              onPress={() => void handleRemoveBookmark(item)}
            />
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: spacing.lg, gap: spacing.md },
  title: { fontWeight: '700' },
  sectionTitle: { fontWeight: '700', marginTop: spacing.xs },
  itemTitle: { fontWeight: '700', flex: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
});
