import {
  AudioModule,
  RecordingPresets,
  useAudioPlayer,
  useAudioRecorder,
} from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AccessibleButton } from '../components/AccessibleButton';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { InputField } from '../components/InputField';
import { StatusBadge } from '../components/StatusBadge';
import { useAccessibility } from '../context/AccessibilityContext';
import { api } from '../services/api';
import { radii, spacing } from '../theme/designSystem';
import { Capture, Lecture } from '../types';

interface StagedImage {
  uri: string;
  name: string;
  type: string;
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function CaptureScreen() {
  const { palette, fontScale } = useAccessibility();

  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [selectedLectureId, setSelectedLectureId] = useState<string>('');
  const [newTitle, setNewTitle] = useState('');
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [stagedImages, setStagedImages] = useState<StagedImage[]>([]);

  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [transcribingId, setTranscribingId] = useState<string | null>(null);
  const [ocrRunningId, setOcrRunningId] = useState<string | null>(null);
  const [ocrEdits, setOcrEdits] = useState<Record<string, string>>({});
  const [transcriptText, setTranscriptText] = useState('');
  const [savingTranscript, setSavingTranscript] = useState(false);
  const [noteMarkdown, setNoteMarkdown] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [generatingNotes, setGeneratingNotes] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);

  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [recordState, setRecordState] = useState<'idle' | 'recording' | 'paused' | 'stopped'>(
    'idle',
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const player = useAudioPlayer(recordedUri ?? undefined);

  const loadLectures = useCallback(async () => {
    try {
      const res = await api.getLectures({ sort: 'date_desc' });
      setLectures(res.lectures);
      if (!selectedLectureId && res.lectures.length > 0) {
        setSelectedLectureId(res.lectures[0].id);
      }
    } catch {
      // Unauthenticated or offline
    }
  }, [selectedLectureId]);

  const loadCaptures = useCallback(async (lectureId: string) => {
    if (!lectureId) return;
    try {
      const [capRes, trRes, noteRes] = await Promise.all([
        api.getCaptures(lectureId),
        api.getTranscript(lectureId),
        api.getNotes(lectureId),
      ]);
      setCaptures(capRes.captures);
      const nextOcr: Record<string, string> = {};
      for (const cap of capRes.captures) {
        if (cap.type === 'board_photo') {
          nextOcr[cap.id] = cap.ocr_text ?? '';
        }
      }
      setOcrEdits(nextOcr);
      setTranscriptText(trRes.fullText ?? '');
      setNoteTitle(noteRes.note?.title ?? '');
      setNoteMarkdown(noteRes.note?.content_markdown ?? '');
    } catch {
      setCaptures([]);
      setOcrEdits({});
      setTranscriptText('');
      setNoteMarkdown('');
    }
  }, []);

  useEffect(() => {
    void loadLectures();
  }, [loadLectures]);

  useEffect(() => {
    if (selectedLectureId) {
      void loadCaptures(selectedLectureId);
    }
  }, [selectedLectureId, loadCaptures]);

  useEffect(() => {
    if (recordState === 'recording') {
      timerRef.current = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [recordState]);

  const handleQuickCreateLecture = async () => {
    if (!newTitle.trim()) {
      setErrorMsg('Enter a lecture title first.');
      return;
    }
    setErrorMsg('');
    try {
      const { lecture } = await api.createLecture({ title: newTitle.trim() });
      setLectures((prev) => [lecture, ...prev]);
      setSelectedLectureId(lecture.id);
      setNewTitle('');
      setStatusMsg(`Created lecture "${lecture.title}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create lecture.');
    }
  };

  const handleTakePhoto = async () => {
    setErrorMsg('');
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setErrorMsg('Camera permission is required to capture classroom board photos.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!result.canceled && result.assets.length > 0) {
      const asset = result.assets[0];
      setStagedImages((prev) => [
        ...prev,
        {
          uri: asset.uri,
          name: asset.fileName ?? `board-${Date.now()}.jpg`,
          type: asset.mimeType ?? 'image/jpeg',
        },
      ]);
    }
  };

  const handlePickGallery = async () => {
    setErrorMsg('');
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setErrorMsg('Gallery permission is required to select board images.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.85,
    });
    if (!result.canceled && result.assets.length > 0) {
      setStagedImages((prev) => [
        ...prev,
        ...result.assets.map((asset, i) => ({
          uri: asset.uri,
          name: asset.fileName ?? `board-${Date.now()}-${i}.jpg`,
          type: asset.mimeType ?? 'image/jpeg',
        })),
      ]);
    }
  };

  const handleUploadImages = async () => {
    if (!selectedLectureId) {
      setErrorMsg('Select or create a lecture before uploading images.');
      return;
    }
    if (stagedImages.length === 0) return;

    setUploadingImages(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await api.uploadBoardImages(selectedLectureId, stagedImages, elapsedSeconds);
      setStagedImages([]);
      setStatusMsg('Board images uploaded and attached to the lecture.');
      await loadCaptures(selectedLectureId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImages(false);
    }
  };

  const handleStartRecording = async () => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setErrorMsg('Microphone permission is required to record lecturer speech.');
        return;
      }
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setRecordedUri(null);
      setElapsedSeconds(0);
      setRecordState('recording');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to start recording.');
    }
  };

  const handlePauseRecording = () => {
    try {
      audioRecorder.pause();
      setRecordState('paused');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to pause recording.');
    }
  };

  const handleResumeRecording = () => {
    try {
      audioRecorder.record();
      setRecordState('recording');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to resume recording.');
    }
  };

  const handleStopRecording = async () => {
    try {
      await audioRecorder.stop();
      setRecordedUri(audioRecorder.uri ?? null);
      setRecordState('stopped');
      setStatusMsg('Recording stopped. You can play it back or upload it.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to stop recording.');
    }
  };

  const handleUploadAudio = async () => {
    if (!selectedLectureId) {
      setErrorMsg('Select or create a lecture before uploading audio.');
      return;
    }
    if (!recordedUri) return;

    setUploadingAudio(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await api.uploadAudioCapture(selectedLectureId, {
        uri: recordedUri,
        durationSeconds: elapsedSeconds,
      });
      setRecordedUri(null);
      setRecordState('idle');
      setElapsedSeconds(0);
      setStatusMsg('Audio recording uploaded and saved to the lecture.');
      await loadCaptures(selectedLectureId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Audio upload failed.');
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleDeleteCapture = async (id: string) => {
    try {
      await api.deleteCapture(id);
      setCaptures((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete capture.');
    }
  };

  const handleTranscribeCapture = async (captureId: string) => {
    if (!selectedLectureId) return;
    setTranscribingId(captureId);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await api.transcribeAudioCapture(selectedLectureId, captureId);
      setTranscriptText(res.fullText);
      setStatusMsg('Audio transcribed successfully.');
      await loadCaptures(selectedLectureId);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Transcription failed. Please check server configuration.',
      );
      await loadCaptures(selectedLectureId);
    } finally {
      setTranscribingId(null);
    }
  };

  const handleSaveTranscript = async () => {
    if (!selectedLectureId) {
      setErrorMsg('Select a lecture before saving the transcript.');
      return;
    }
    setSavingTranscript(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await api.saveTranscript(selectedLectureId, transcriptText);
      setTranscriptText(res.fullText);
      setStatusMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save transcript.');
    } finally {
      setSavingTranscript(false);
    }
  };

  const handleRunOcr = async (captureId: string) => {
    if (!selectedLectureId) return;
    setOcrRunningId(captureId);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await api.runOcrCapture(selectedLectureId, captureId);
      setOcrEdits((prev) => ({ ...prev, [captureId]: res.ocrText }));
      setStatusMsg('Board text extracted successfully.');
      await loadCaptures(selectedLectureId);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'OCR failed. Please check server configuration.',
      );
      await loadCaptures(selectedLectureId);
    } finally {
      setOcrRunningId(null);
    }
  };

  const handleSaveOcr = async (captureId: string) => {
    if (!selectedLectureId) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await api.saveOcrText(selectedLectureId, captureId, ocrEdits[captureId] ?? '');
      setStatusMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save OCR text.');
    }
  };

  const handleGenerateNotes = async () => {
    if (!selectedLectureId) {
      setErrorMsg('Select a lecture before generating notes.');
      return;
    }
    setGeneratingNotes(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await api.generateNotes(selectedLectureId);
      setNoteTitle(res.note.title);
      setNoteMarkdown(res.note.content_markdown);
      setStatusMsg(
        res.aiUsed
          ? 'Structured notes generated with AI.'
          : 'Notes merged without AI (OPENAI_API_KEY is not configured).',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not generate notes.');
    } finally {
      setGeneratingNotes(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedLectureId) return;
    setSavingNotes(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const fallbackTitle =
        lectures.find((l) => l.id === selectedLectureId)?.title ?? 'Lecture Notes';
      const res = await api.saveNotes(selectedLectureId, {
        title: noteTitle.trim() || fallbackTitle,
        contentMarkdown: noteMarkdown,
      });
      setStatusMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save notes.');
    } finally {
      setSavingNotes(false);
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
        Capture Lecture
      </Text>

      {errorMsg ? <StatusBadge label={errorMsg} tone="error" /> : null}
      {statusMsg ? <StatusBadge label={statusMsg} tone="success" /> : null}

      <Card>
        <Text style={[styles.sectionTitle, { color: palette.textPrimary, fontSize: 18 * fontScale }]}>
          1. Select Lecture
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
        <InputField
          label="Or Create a New Lecture"
          placeholder="e.g., Data Structures - Lecture 4"
          value={newTitle}
          onChangeText={setNewTitle}
        />
        <AccessibleButton
          label="Create & Select"
          variant="secondary"
          onPress={() => void handleQuickCreateLecture()}
        />
      </Card>

      <Card>
        <Text style={[styles.sectionTitle, { color: palette.textPrimary, fontSize: 18 * fontScale }]}>
          2. Board Image Capture
        </Text>
        <View style={styles.row}>
          <AccessibleButton label="Open Camera" onPress={() => void handleTakePhoto()} />
          <AccessibleButton
            label="Select from Gallery"
            variant="secondary"
            onPress={() => void handlePickGallery()}
          />
        </View>

        {stagedImages.length > 0 ? (
          <View style={styles.gallery}>
            {stagedImages.map((img, idx) => (
              <View key={`${img.uri}-${idx}`} style={styles.previewCard}>
                <Image source={{ uri: img.uri }} style={styles.previewImage} />
                <View style={styles.row}>
                  <AccessibleButton
                    label="Remove"
                    variant="danger"
                    onPress={() =>
                      setStagedImages((prev) => prev.filter((_, i) => i !== idx))
                    }
                  />
                </View>
              </View>
            ))}
            <AccessibleButton
              label={`Upload ${stagedImages.length} Image${stagedImages.length > 1 ? 's' : ''}`}
              loading={uploadingImages}
              onPress={() => void handleUploadImages()}
            />
          </View>
        ) : null}
      </Card>

      <Card>
        <Text style={[styles.sectionTitle, { color: palette.textPrimary, fontSize: 18 * fontScale }]}>
          3. Lecture Audio Recording
        </Text>
        <View style={styles.row}>
          <StatusBadge
            label={
              recordState === 'recording'
                ? 'Recording'
                : recordState === 'paused'
                  ? 'Paused'
                  : recordState === 'stopped'
                    ? 'Ready to Upload'
                    : 'Idle'
            }
            tone={
              recordState === 'recording'
                ? 'warning'
                : recordState === 'stopped'
                  ? 'success'
                  : 'neutral'
            }
          />
          <Text style={[styles.timer, { color: palette.textPrimary, fontSize: 22 * fontScale }]}>
            {formatTimer(elapsedSeconds)}
          </Text>
        </View>

        <View style={styles.row}>
          {recordState === 'idle' || recordState === 'stopped' ? (
            <AccessibleButton
              label={recordState === 'stopped' ? 'Record Again' : 'Start Recording'}
              onPress={() => void handleStartRecording()}
            />
          ) : null}
          {recordState === 'recording' ? (
            <AccessibleButton
              label="Pause"
              variant="secondary"
              onPress={handlePauseRecording}
            />
          ) : null}
          {recordState === 'paused' ? (
            <AccessibleButton
              label="Resume"
              variant="secondary"
              onPress={handleResumeRecording}
            />
          ) : null}
          {(recordState === 'recording' || recordState === 'paused') ? (
            <AccessibleButton
              label="Stop"
              variant="danger"
              onPress={() => void handleStopRecording()}
            />
          ) : null}
        </View>

        {recordedUri ? (
          <View style={styles.row}>
            <AccessibleButton
              label="Play Recording"
              variant="secondary"
              onPress={() => player.play()}
            />
            <AccessibleButton
              label="Pause Playback"
              variant="secondary"
              onPress={() => player.pause()}
            />
            <AccessibleButton
              label="Discard"
              variant="danger"
              onPress={() => {
                setRecordedUri(null);
                setRecordState('idle');
                setElapsedSeconds(0);
              }}
            />
            <AccessibleButton
              label="Upload Audio"
              loading={uploadingAudio}
              onPress={() => void handleUploadAudio()}
            />
          </View>
        ) : null}
      </Card>

      <Text style={[styles.sectionTitle, { color: palette.textPrimary, fontSize: 20 * fontScale }]}>
        Uploaded Captures ({captures.length})
      </Text>
      {captures.length === 0 ? (
        <EmptyState
          title="No captures uploaded for this lecture"
          description="Upload board photos or lecture audio above to store them persistently."
        />
      ) : (
        captures.map((cap) => (
          <Card key={cap.id}>
            <View style={styles.row}>
              <StatusBadge
                label={cap.type === 'board_photo' ? 'Board Photo' : 'Audio'}
                tone="neutral"
              />
              <StatusBadge
                label={cap.processing_status}
                tone={
                  cap.processing_status === 'completed'
                    ? 'success'
                    : cap.processing_status === 'failed'
                      ? 'error'
                      : 'warning'
                }
              />
            </View>
            <Text style={{ color: palette.textSecondary, fontSize: 13 * fontScale }}>
              {cap.mime_type} • {new Date(cap.created_at).toLocaleString()}
            </Text>
            {cap.error_message ? (
              <StatusBadge label={cap.error_message} tone="error" />
            ) : null}
            <View style={styles.row}>
              {cap.type === 'audio' ? (
                <AccessibleButton
                  label="Transcribe Audio"
                  variant="secondary"
                  loading={transcribingId === cap.id}
                  onPress={() => void handleTranscribeCapture(cap.id)}
                />
              ) : (
                <AccessibleButton
                  label="Extract OCR"
                  variant="secondary"
                  loading={ocrRunningId === cap.id}
                  onPress={() => void handleRunOcr(cap.id)}
                />
              )}
              <AccessibleButton
                label="Delete Capture"
                variant="danger"
                onPress={() => void handleDeleteCapture(cap.id)}
              />
            </View>
            {cap.type === 'board_photo' ? (
              <View style={{ gap: spacing.xs, marginTop: spacing.xs }}>
                <InputField
                  label="Extracted Board Text (OCR)"
                  placeholder="Run OCR or enter manual board text..."
                  value={ocrEdits[cap.id] ?? ''}
                  onChangeText={(text) =>
                    setOcrEdits((prev) => ({ ...prev, [cap.id]: text }))
                  }
                  multiline
                />
                <AccessibleButton
                  label="Save OCR Text"
                  variant="secondary"
                  onPress={() => void handleSaveOcr(cap.id)}
                />
              </View>
            ) : null}
          </Card>
        ))
      )}

      <Card>
        <Text style={[styles.sectionTitle, { color: palette.textPrimary, fontSize: 18 * fontScale }]}>
          4. Lecture Transcript
        </Text>
        <InputField
          label="Editable Transcript Text"
          placeholder="Transcribe an audio recording or type/edit transcript notes here..."
          value={transcriptText}
          onChangeText={setTranscriptText}
          multiline
        />
        <AccessibleButton
          label="Save Transcript"
          loading={savingTranscript}
          onPress={() => void handleSaveTranscript()}
        />
      </Card>

      <Card>
        <Text style={[styles.sectionTitle, { color: palette.textPrimary, fontSize: 18 * fontScale }]}>
          5. Merged Structured Notes
        </Text>
        <AccessibleButton
          label="Merge & Generate Notes"
          loading={generatingNotes}
          onPress={() => void handleGenerateNotes()}
        />
        <InputField
          label="Structured Notes (Markdown)"
          placeholder="Generate merged notes from transcripts and board OCR, or edit manually..."
          value={noteMarkdown}
          onChangeText={setNoteMarkdown}
          multiline
        />
        <AccessibleButton
          label="Save Structured Notes"
          variant="secondary"
          loading={savingNotes}
          onPress={() => void handleSaveNotes()}
        />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: spacing.lg, gap: spacing.lg },
  title: { fontWeight: '700' },
  sectionTitle: { fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  timer: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  gallery: { gap: spacing.md, marginTop: spacing.xs },
  previewCard: { gap: spacing.xs },
  previewImage: { width: '100%', maxWidth: 420, height: 220, borderRadius: radii.md, backgroundColor: '#DDE7E9' },
});
