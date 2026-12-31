import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { closeDatabase, getDatabase } from '../src/database/sqlite';

const app = createApp();

describe('LectureLens Complete Integration & Security Tests', () => {
  let tokenA = '';
  let tokenB = '';
  let lectureId = '';
  let definitionId = '';
  let shareId = '';
  let shareToken = '';

  beforeAll(() => {
    getDatabase(':memory:');
  });

  afterAll(() => {
    closeDatabase();
  });

  it('rejects weak passwords during registration', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'weak@example.com',
      password: 'password',
      displayName: 'Weak User',
    });
    expect(res.status).toBe(400);
  });

  it('registers two isolated users and rejects duplicate email', async () => {
    const regA = await request(app).post('/api/auth/register').send({
      email: 'alice@example.com',
      password: 'StrongPassword1!',
      displayName: 'Alice',
    });
    expect(regA.status).toBe(201);
    tokenA = regA.body.token;

    const dup = await request(app).post('/api/auth/register').send({
      email: 'alice@example.com',
      password: 'StrongPassword1!',
      displayName: 'Alice Dup',
    });
    expect(dup.status).toBe(409);

    const regB = await request(app).post('/api/auth/register').send({
      email: 'bob@example.com',
      password: 'StrongPassword2!',
      displayName: 'Bob',
    });
    expect(regB.status).toBe(201);
    tokenB = regB.body.token;
  });

  it('supports login, forgot-password, and reset-password', async () => {
    const login = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'StrongPassword1!',
    });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();

    const forgot = await request(app).post('/api/auth/forgot-password').send({
      email: 'alice@example.com',
    });
    expect(forgot.status).toBe(200);
    expect(forgot.body.devResetToken).toBeTruthy();

    const reset = await request(app).post('/api/auth/reset-password').send({
      token: forgot.body.devResetToken,
      newPassword: 'NewStrongPassword1!',
    });
    expect(reset.status).toBe(200);
  });

  it('performs lecture CRUD and enforces user isolation', async () => {
    const create = await request(app)
      .post('/api/lectures')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Accessible HCI',
        subject: 'Computer Science',
        lecturerName: 'Dr. Smith',
        description: 'WCAG principles and captions.',
      });
    expect(create.status).toBe(201);
    lectureId = create.body.lecture.id;

    // Bob cannot view Alice's lecture
    const bobRead = await request(app)
      .get(`/api/lectures/${lectureId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(bobRead.status).toBe(404);

    // Alice updates lecture
    const update = await request(app)
      .put(`/api/lectures/${lectureId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ subject: 'HCI' });
    expect(update.status).toBe(200);
    expect(update.body.lecture.subject).toBe('HCI');
  });

  it('supports definitions, bookmarks, and global search', async () => {
    const defRes = await request(app)
      .post(`/api/lectures/${lectureId}/definitions`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        term: 'WCAG',
        definition: 'Web Content Accessibility Guidelines',
        category: 'definition',
        isBookmarked: true,
      });
    expect(defRes.status).toBe(201);
    definitionId = defRes.body.definition.id;

    const bookmarked = await request(app)
      .get('/api/definitions?bookmarked=true')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(bookmarked.status).toBe(200);
    expect(bookmarked.body.definitions.length).toBe(1);

    const search = await request(app)
      .get('/api/search?q=WCAG')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(search.status).toBe(200);
    expect(search.body.results.length).toBeGreaterThanOrEqual(1);

    // Toggle bookmark off
    const unbookmark = await request(app)
      .put(`/api/definitions/${definitionId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ isBookmarked: false });
    expect(unbookmark.status).toBe(200);
    expect(unbookmark.body.definition.is_bookmarked).toBe(false);
  });

  it('creates public share links, prevents private info leak, and revokes access', async () => {
    const createShare = await request(app)
      .post(`/api/lectures/${lectureId}/shares`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ expiresInDays: 7 });
    expect(createShare.status).toBe(201);
    shareId = createShare.body.share.id;
    shareToken = createShare.body.share.token;

    const publicView = await request(app).get(`/api/shared/${shareToken}`);
    expect(publicView.status).toBe(200);
    expect(publicView.body.lecture.title).toBe('Accessible HCI');
    expect(publicView.body.lecture.user_id).toBeUndefined();

    const revoke = await request(app)
      .post(`/api/shares/${shareId}/revoke`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(revoke.status).toBe(200);

    const afterRevoke = await request(app).get(`/api/shared/${shareToken}`);
    expect(afterRevoke.status).toBe(404);
  });

  it('loads dashboard and updates profile & accessibility preferences', async () => {
    const dash = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(dash.status).toBe(200);
    expect(dash.body.stats.totalLectures).toBe(1);

    const profile = await request(app)
      .put('/api/profile')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        displayName: 'Alice Updated',
        preferredLanguage: 'en',
        accessibilityPrefs: { highContrast: true, fontScale: 1.15 },
      });
    expect(profile.status).toBe(200);
    expect(profile.body.user.displayName).toBe('Alice Updated');
  });

  it('rejects unauthenticated access to protected routes', async () => {
    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(401);
  });
});
