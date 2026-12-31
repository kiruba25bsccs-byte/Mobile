import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { closeDatabase, getDatabase } from '../src/database/sqlite';

const app = createApp();

describe('LectureLens Backend API', () => {
  beforeAll(() => {
    getDatabase(':memory:');
  });

  afterAll(() => {
    closeDatabase();
  });

  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('lecturelens-backend');
  });

  it('rejects unauthenticated access to /api/lectures', async () => {
    const res = await request(app).get('/api/lectures');
    expect(res.status).toBe(401);
  });

  it('registers a user and allows creating a lecture', async () => {
    const registerRes = await request(app).post('/api/auth/register').send({
      email: 'student@example.com',
      password: 'StrongPassword123!',
      displayName: 'Test Student',
    });

    expect(registerRes.status).toBe(201);
    expect(registerRes.body.token).toBeTruthy();

    const createRes = await request(app)
      .post('/api/lectures')
      .set('Authorization', `Bearer ${registerRes.body.token}`)
      .send({
        title: 'Accessibility in Computing',
        tags: ['HCI', 'Lecture 1'],
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.lecture.title).toBe('Accessibility in Computing');
  });
});
