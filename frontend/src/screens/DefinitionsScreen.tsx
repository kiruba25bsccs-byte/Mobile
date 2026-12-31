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
import { DefinitionItem, Lecture } from '../types';

export function DefinitionsScreen() {
  const { palette, fontScale } = useAccessibility();
  const [items, setItems] = useState<DefinitionItem[]>([]);
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [query, setQuery] = useState('');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [selectedLectureId, setSelectedLectureId] = useState('');
  const [term, setTerm] = useState('');
  const [definition, setDefinition] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [defRes, lecRes] = await Promise.all([
        api.getDefinitions({ q: query.trim() || undefined, bookmarked: bookmarkedOnly }),
        api.getLectures(),
      ]);
      setItems(defRes.definitions);
      setLectures(lecRes.lectures);
      if (!selectedLectureId && lecRes.lectures.length > 0) {
        setSelectedLectureId(lecRes.lectures[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load definitions.');
    } finally {
      setLoading(false);
    }
  }, [query, bookmarkedOnly, selectedLectureId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAdd = async () => {
    if (!selectedLectureId || !term.trim() || !definition.trim()) {
      setError('Select a lecture and enter both a term and definition.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.createDefinition(selectedLectureId, {
        term: term.trim(),
        definition: definition.trim(),
        category: 'definition',
      });
      setTerm('');
      setDefinition('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save definition.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleBookmark = async (item: DefinitionItem) => {
    try {
      await api.updateDefinition(item.id, { isBookmarked: !item.is_bookmarked });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update bookmark.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteDefinition(id);
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete definition.');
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
        Definitions & Bookmarks
      </Text>

      {error ? <StatusBadge label={error} tone="error" /> : null}

      <Card>
        <InputField
          label="Search Definitions"
          placeholder="Search terms or explanations..."
          value={query}
          onChangeText={setQuery}
        />
        <View style={styles.row}>
          <AccessibleButton
            label="All Definitions"
            variant={!bookmarkedOnly ? 'primary' : 'secondary'}
            onPress={() => setBookmarkedOnly(false)}
          />
          <AccessibleButton
            label="Bookmarked Only"
            variant={bookmarkedOnly ? 'primary' : 'secondary'}
            onPress={() => setBookmarkedOnly(true)}
          />
        </View>
      </Card>

      <Card>
        <Text style={[styles.sectionTitle, { color: palette.textPrimary, fontSize: 18 * fontScale }]}>
          Add Key Definition
        </Text>
        <View style={styles.row}>
          {lectures.map((lec) => (
            <AccessibleButton
              key={lec.id}
              label={lec.title}
              variant={selectedLectureId === lec.id ? 'primary' : 'secondary'}
              onPress={() => setSelectedLectureId(lec.id)}
            />
          ))}
        </View>
        <InputField label="Term" placeholder="e.g., Accessibility Tree" value={term} onChangeText={setTerm} />
        <InputField
          label="Definition / Formula"
          placeholder="Clear explanation..."
          value={definition}
          onChangeText={setDefinition}
          multiline
        />
        <AccessibleButton label="Save Definition" loading={saving} onPress={() => void handleAdd()} />
      </Card>

      {loading ? <ActivityIndicator size="large" color={palette.primary} /> : null}

      {!loading && items.length === 0 ? (
        <EmptyState
          title="No definitions found"
          description="Save important terms, formulas, and concepts from your lectures to build your study glossary."
        />
      ) : (
        items.map((item) => (
          <Card key={item.id}>
            <View style={styles.row}>
              <Text style={[styles.itemTitle, { color: palette.textPrimary, fontSize: 18 * fontScale }]}>
                {item.term}
              </Text>
              <StatusBadge label={item.category} tone="neutral" />
              {item.is_bookmarked ? <StatusBadge label="Bookmarked" tone="success" /> : null}
            </View>
            <Text style={{ color: palette.textPrimary, fontSize: 15 * fontScale, lineHeight: 22 }}>
              {item.definition}
            </Text>
            {item.lecture_title ? (
              <Text style={{ color: palette.textSecondary, fontSize: 13 * fontScale }}>
                Lecture: {item.lecture_title}
              </Text>
            ) : null}
            <View style={styles.row}>
              <AccessibleButton
                label={item.is_bookmarked ? 'Remove Bookmark' : 'Bookmark'}
                variant="secondary"
                onPress={() => void handleToggleBookmark(item)}
              />
              <AccessibleButton
                label="Delete"
                variant="danger"
                onPress={() => void handleDelete(item.id)}
              />
            </View>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: spacing.lg, gap: spacing.md },
  title: { fontWeight: '700' },
  sectionTitle: { fontWeight: '700' },
  itemTitle: { fontWeight: '700', flex: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
});
