import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AccessibleButton } from '../components/AccessibleButton';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { InputField } from '../components/InputField';
import { StatusBadge } from '../components/StatusBadge';
import { useAccessibility } from '../context/AccessibilityContext';
import { api } from '../services/api';
import { radii, spacing } from '../theme/designSystem';
import { Lecture } from '../types';

const SORT_OPTIONS = [
  { key: 'date_desc', label: 'Newest' },
  { key: 'date_asc', label: 'Oldest' },
  { key: 'title_asc', label: 'Title A–Z' },
] as const;

export function LecturesScreen() {
  const { palette, fontScale } = useAccessibility();
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [sort, setSort] = useState<string>('date_desc');

  const [editing, setEditing] = useState<Lecture | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [lecturerName, setLecturerName] = useState('');
  const [lectureDate, setLectureDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState<Lecture | null>(null);

  const loadLectures = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getLectures({
        q: query.trim() || undefined,
        subject: subjectFilter.trim() || undefined,
        sort,
      });
      setLectures(res.lectures);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load lectures.');
    } finally {
      setLoading(false);
    }
  }, [query, subjectFilter, sort]);

  useEffect(() => {
    void loadLectures();
  }, [loadLectures]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setSubject('');
    setLecturerName('');
    setLectureDate(new Date().toISOString().slice(0, 10));
    setDescription('');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (lecture: Lecture) => {
    setEditing(lecture);
    setTitle(lecture.title);
    setSubject(lecture.subject ?? '');
    setLecturerName(lecture.lecturer_name ?? '');
    setLectureDate(lecture.lecture_date.slice(0, 10));
    setDescription(lecture.description ?? '');
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!title.trim()) {
      setFormError('Lecture title is required.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        title: title.trim(),
        subject: subject.trim(),
        lecturerName: lecturerName.trim(),
        lectureDate: new Date(lectureDate).toISOString(),
        description: description.trim(),
      };
      if (editing) {
        await api.updateLecture(editing.id, payload);
      } else {
        await api.createLecture(payload);
      }
      setFormOpen(false);
      await loadLectures();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save lecture.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      await api.deleteLecture(confirmDelete.id);
      setConfirmDelete(null);
      await loadLectures();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete lecture.');
      setConfirmDelete(null);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: palette.background }]}
    >
      <View style={styles.headerRow}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: palette.textPrimary, fontSize: 28 * fontScale }]}
        >
          Lectures
        </Text>
        <AccessibleButton label="+ New Lecture" onPress={openCreate} />
      </View>

      <Card>
        <InputField
          label="Search Lectures"
          placeholder="Title, subject, lecturer..."
          value={query}
          onChangeText={setQuery}
        />
        <InputField
          label="Filter by Subject"
          placeholder="Exact subject name (optional)"
          value={subjectFilter}
          onChangeText={setSubjectFilter}
        />
        <View style={styles.row}>
          {SORT_OPTIONS.map((opt) => (
            <AccessibleButton
              key={opt.key}
              label={opt.label}
              variant={sort === opt.key ? 'primary' : 'secondary'}
              onPress={() => setSort(opt.key)}
            />
          ))}
        </View>
      </Card>

      {error ? <StatusBadge label={error} tone="error" /> : null}
      {loading ? <ActivityIndicator size="large" color={palette.primary} /> : null}

      {!loading && lectures.length === 0 ? (
        <EmptyState
          title="No lectures found"
          description="Create a new lecture to start organizing your notes, audio, and board photos."
          actionLabel="Create Lecture"
          onAction={openCreate}
        />
      ) : (
        lectures.map((lecture) => (
          <Card key={lecture.id}>
            <View style={styles.headerRow}>
              <Text
                style={[styles.itemTitle, { color: palette.textPrimary, fontSize: 18 * fontScale }]}
              >
                {lecture.title}
              </Text>
              <StatusBadge label={lecture.status} tone="neutral" />
            </View>
            <Text style={[styles.meta, { color: palette.textSecondary, fontSize: 14 * fontScale }]}>
              {[
                lecture.subject || 'General',
                lecture.lecturer_name || 'Lecturer not set',
                new Date(lecture.lecture_date).toLocaleDateString(),
              ].join(' • ')}
            </Text>
            {lecture.description ? (
              <Text style={[styles.meta, { color: palette.textPrimary, fontSize: 14 * fontScale }]}>
                {lecture.description}
              </Text>
            ) : null}
            <View style={styles.row}>
              <AccessibleButton
                label="Edit"
                variant="secondary"
                onPress={() => openEdit(lecture)}
              />
              <AccessibleButton
                label="Delete"
                variant="danger"
                onPress={() => setConfirmDelete(lecture)}
              />
            </View>
          </Card>
        ))
      )}

      <Modal visible={formOpen} transparent animationType="fade" onRequestClose={() => setFormOpen(false)}>
        <View style={styles.backdrop}>
          <ScrollView contentContainerStyle={styles.modalScroll}>
            <View style={[styles.dialog, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[styles.itemTitle, { color: palette.textPrimary, fontSize: 20 * fontScale }]}>
                {editing ? 'Edit Lecture' : 'Create Lecture'}
              </Text>
              {formError ? <StatusBadge label={formError} tone="error" /> : null}
              <InputField label="Lecture Title *" value={title} onChangeText={setTitle} />
              <InputField label="Subject" value={subject} onChangeText={setSubject} />
              <InputField label="Lecturer Name" value={lecturerName} onChangeText={setLecturerName} />
              <InputField label="Date (YYYY-MM-DD)" value={lectureDate} onChangeText={setLectureDate} />
              <InputField
                label="Description (optional)"
                value={description}
                onChangeText={setDescription}
                multiline
              />
              <View style={styles.row}>
                <AccessibleButton label="Save" loading={saving} onPress={() => void handleSave()} />
                <AccessibleButton
                  label="Cancel"
                  variant="secondary"
                  onPress={() => setFormOpen(false)}
                />
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={confirmDelete !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmDelete(null)}
      >
        <View style={styles.backdrop}>
          <View style={[styles.dialog, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.itemTitle, { color: palette.textPrimary, fontSize: 20 * fontScale }]}>
              Delete Lecture?
            </Text>
            <Text style={[styles.meta, { color: palette.textSecondary, fontSize: 15 * fontScale }]}>
              This will permanently remove "{confirmDelete?.title}" and its notes.
            </Text>
            <View style={styles.row}>
              <AccessibleButton
                label="Delete"
                variant="danger"
                onPress={() => void handleDelete()}
              />
              <AccessibleButton
                label="Cancel"
                variant="secondary"
                onPress={() => setConfirmDelete(null)}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: spacing.lg, gap: spacing.md },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  title: { fontWeight: '700' },
  itemTitle: { fontWeight: '700', flex: 1 },
  meta: { lineHeight: 20 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: spacing.lg },
  modalScroll: { flexGrow: 1, justifyContent: 'center' },
  dialog: { borderRadius: radii.lg, borderWidth: 1, padding: spacing.lg, gap: spacing.md, maxWidth: 480, width: '100%', alignSelf: 'center' },
});
