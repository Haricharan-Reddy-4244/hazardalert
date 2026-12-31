'use strict';

require('./setupEnv');

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { UPLOAD_DIR } = require('../src/middleware/upload');
const User = require('../src/models/User');
const Hazard = require('../src/models/Hazard');
const Vote = require('../src/models/Vote');
const RepairCheck = require('../src/models/RepairCheck');
const Notification = require('../src/models/Notification');

let mongoServer;

async function registerUser(overrides = {}) {
  const payload = {
    name: overrides.name || 'Test Citizen',
    email: overrides.email || `user_${Math.random().toString(36).slice(2)}@example.com`,
    password: overrides.password || 'SafePass123',
    ...(overrides.role ? { role: overrides.role } : {})
  };
  const res = await request(app).post('/api/auth/register').send(payload);
  return { res, payload };
}

async function createAdminAndToken() {
  const admin = await User.create({
    name: 'Admin Officer',
    email: 'admin@test.local',
    password: 'AdminPass123',
    role: 'admin'
  });
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@test.local', password: 'AdminPass123' });
  return { admin, token: loginRes.body.token };
}

const sampleHazardPayload = (overrides = {}) => ({
  title: 'Open manhole near Gandhi Hospital gate',
  description: 'Dangerous uncovered stormwater drain right on the main lane.',
  category: 'open_manhole',
  severity: 'critical',
  latitude: 17.4374,
  longitude: 78.4995,
  address: 'Musheerabad, Hyderabad',
  ...overrides
});

describe('HazardAlert REST API Integration Tests (Real MongoDB)', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Hazard.deleteMany({}),
      Vote.deleteMany({}),
      Notification.deleteMany({})
    ]);
  });

  afterAll(async () => {
    await disconnectDB();
    if (mongoServer) await mongoServer.stop();
  });

  it('reports health check connected to MongoDB', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.database).toBe('connected');
  });

  it('registers citizen securely, prevents privilege escalation, and hides password', async () => {
    const { res } = await registerUser({
      email: 'asha@example.com',
      role: 'admin' // Attempted privilege escalation!
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe('citizen'); // Must NEVER become admin
    expect(res.body.user.password).toBeUndefined();

    // Duplicate email rejected
    const dup = await registerUser({ email: 'asha@example.com' });
    expect(dup.res.status).toBe(409);
    expect(dup.res.body.code).toBe('EMAIL_EXISTS');
  });

  it('rejects weak passwords, invalid login, missing token, and expired JWT', async () => {
    const weak = await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'weak'
    });
    expect(weak.status).toBe(400);

    await registerUser({ email: 'real@example.com', password: 'ValidPass123' });
    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'real@example.com', password: 'WrongPassword' });
    expect(badLogin.status).toBe(401);

    const noToken = await request(app).get('/api/auth/me');
    expect(noToken.status).toBe(401);
    expect(noToken.body.code).toBe('AUTH_REQUIRED');

    const expiredToken = jwt.sign(
      { sub: new mongoose.Types.ObjectId().toString(), role: 'citizen' },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: -10 }
    );
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.code).toBe('TOKEN_EXPIRED');
  });

  it('creates, persists, updates, filters, paginates, and deletes hazards with ownership checks', async () => {
    const { res: ownerRes } = await registerUser({ email: 'owner@example.com' });
    const { res: otherRes } = await registerUser({ email: 'other@example.com' });
    const ownerToken = ownerRes.body.token;
    const otherToken = otherRes.body.token;

    // Invalid coordinates rejected
    const badCoords = await request(app)
      .post('/api/hazards')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(sampleHazardPayload({ latitude: 145, longitude: 78.4 }));
    expect(badCoords.status).toBe(400);

    // Valid creation persists in MongoDB with priority breakdown
    const createRes = await request(app)
      .post('/api/hazards')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(sampleHazardPayload());
    expect(createRes.status).toBe(201);
    const hazardId = createRes.body.hazard.id;
    expect(createRes.body.hazard.priorityScore).toBe(55); // 40 critical + 15 Gandhi Hospital
    expect(createRes.body.hazard.priorityBreakdown.vulnerability.isLiveVerified).toBe(false);

    // Non-owner cannot edit or delete
    const unauthEdit = await request(app)
      .patch(`/api/hazards/${hazardId}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ title: 'Unauthorized title change' });
    expect(unauthEdit.status).toBe(403);

    const unauthDel = await request(app)
      .delete(`/api/hazards/${hazardId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(unauthDel.status).toBe(403);

    // Owner can edit
    const editRes = await request(app)
      .patch(`/api/hazards/${hazardId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ severity: 'medium', title: 'Updated pothole description title' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.hazard.severity).toBe('medium');

    // Create second hazard to test search, filter, sorting & pagination
    await request(app)
      .post('/api/hazards')
      .set('Authorization', `Bearer ${otherToken}`)
      .send(
        sampleHazardPayload({
          title: 'Fallen banyan tree on Banjara Hills',
          category: 'fallen_tree',
          severity: 'high',
          latitude: 17.4126,
          longitude: 78.4378
        })
      );

    const filtered = await request(app).get('/api/hazards?category=fallen_tree&page=1&limit=1');
    expect(filtered.status).toBe(200);
    expect(filtered.body.hazards).toHaveLength(1);
    expect(filtered.body.pagination.total).toBe(1);

    const searched = await request(app).get('/api/hazards?search=banyan');
    expect(searched.status).toBe(200);
    expect(searched.body.hazards[0].category).toBe('fallen_tree');

    // Geospatial nearby check
    const nearby = await request(app).get('/api/hazards/nearby?lat=17.4374&lng=78.4995&radiusKm=1');
    expect(nearby.status).toBe(200);
    expect(nearby.body.count).toBe(1);

    // Owner can delete and record is gone from MongoDB
    const delRes = await request(app)
      .delete(`/api/hazards/${hazardId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(delRes.status).toBe(200);
    expect(await Hazard.findById(hazardId)).toBeNull();
  });

  it('prevents self-votes, duplicate votes, and auto-verifies at community threshold', async () => {
    const { res: reporter } = await registerUser({ email: 'rep@example.com' });
    const { res: v1 } = await registerUser({ email: 'v1@example.com' });
    const { res: v2 } = await registerUser({ email: 'v2@example.com' });
    const { res: v3 } = await registerUser({ email: 'v3@example.com' });

    const created = await request(app)
      .post('/api/hazards')
      .set('Authorization', `Bearer ${reporter.body.token}`)
      .send(sampleHazardPayload());
    const hazardId = created.body.hazard.id;

    // Self-vote blocked
    const selfVote = await request(app)
      .post(`/api/hazards/${hazardId}/vote`)
      .set('Authorization', `Bearer ${reporter.body.token}`)
      .send({ voteType: 'confirm' });
    expect(selfVote.status).toBe(403);
    expect(selfVote.body.code).toBe('SELF_VOTE_FORBIDDEN');

    // First vote moves reported -> pending_verification
    const vote1 = await request(app)
      .post(`/api/hazards/${hazardId}/vote`)
      .set('Authorization', `Bearer ${v1.body.token}`)
      .send({ voteType: 'confirm' });
    expect(vote1.status).toBe(201);
    expect(vote1.body.hazard.status).toBe('pending_verification');

    // Duplicate vote strictly rejected with 409
    const dupVote = await request(app)
      .post(`/api/hazards/${hazardId}/vote`)
      .set('Authorization', `Bearer ${v1.body.token}`)
      .send({ voteType: 'dispute' });
    expect(dupVote.status).toBe(409);
    expect(dupVote.body.code).toBe('DUPLICATE_VOTE');

    // Three confirm votes auto-verify & boost priority score to Critical
    await request(app)
      .post(`/api/hazards/${hazardId}/vote`)
      .set('Authorization', `Bearer ${v2.body.token}`)
      .send({ voteType: 'confirm' });
    const vote3 = await request(app)
      .post(`/api/hazards/${hazardId}/vote`)
      .set('Authorization', `Bearer ${v3.body.token}`)
      .send({ voteType: 'confirm' });
    expect(vote3.status).toBe(201);
    expect(vote3.body.hazard.status).toBe('verified');
    expect(vote3.body.hazard.confirmCount).toBe(3);
    expect(vote3.body.hazard.priorityScore).toBeGreaterThanOrEqual(75);
  });

  it('enforces admin-only routes, valid lifecycle transitions, rejection reason, and audit history', async () => {
    const { res: citizen } = await registerUser({ email: 'citizen@example.com' });
    const { token: adminToken } = await createAdminAndToken();

    const created = await request(app)
      .post('/api/hazards')
      .set('Authorization', `Bearer ${citizen.body.token}`)
      .send(sampleHazardPayload());
    const hazardId = created.body.hazard.id;

    // Citizen blocked from admin endpoints
    const forbiddenDash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${citizen.body.token}`);
    expect(forbiddenDash.status).toBe(403);

    const forbiddenStatus = await request(app)
      .patch(`/api/admin/hazards/${hazardId}/status`)
      .set('Authorization', `Bearer ${citizen.body.token}`)
      .send({ status: 'verified' });
    expect(forbiddenStatus.status).toBe(403);

    // Invalid transition reported -> resolved blocked
    const invalidJump = await request(app)
      .patch(`/api/admin/hazards/${hazardId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'resolved' });
    expect(invalidJump.status).toBe(400);
    expect(invalidJump.body.code).toBe('INVALID_STATUS_TRANSITION');

    // Rejection without reason rejected
    const missingReason = await request(app)
      .patch(`/api/admin/hazards/${hazardId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'rejected' });
    expect(missingReason.status).toBe(400);

    // Valid full lifecycle: reported -> verified -> in_progress -> resolved
    const step1 = await request(app)
      .patch(`/api/admin/hazards/${hazardId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'verified', reason: 'Verified by ward inspector' });
    expect(step1.status).toBe(200);

    const step2 = await request(app)
      .patch(`/api/admin/hazards/${hazardId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'in_progress', reason: 'Repair crew assigned' });
    expect(step2.status).toBe(200);

    const step3 = await request(app)
      .patch(`/api/admin/hazards/${hazardId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'resolved', reason: 'Cover replaced and sealed' });
    expect(step3.status).toBe(200);
    expect(step3.body.hazard.statusHistory).toHaveLength(4);
    expect(step3.body.hazard.resolvedAt).toBeTruthy();

    // Admin dashboard aggregates accurately and user list hides passwords
    const dash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.summary.resolvedHazards).toBe(1);

    const users = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(users.status).toBe(200);
    expect(users.body.users[0].password).toBeUndefined();

    // Citizen receives notifications about status changes
    const notifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${citizen.body.token}`);
    expect(notifs.status).toBe(200);
    expect(notifs.body.unreadCount).toBeGreaterThanOrEqual(3);
  });

  it('rejects malformed ObjectIds and fake image uploads safely', async () => {
    const { res: citizen } = await registerUser({ email: 'sec@example.com' });

    const badId = await request(app).get('/api/hazards/not-a-valid-id');
    expect(badId.status).toBe(400);

    // Fake file pretending to be image/png with HTML script payload
    const fakeUpload = await request(app)
      .post('/api/hazards')
      .set('Authorization', `Bearer ${citizen.body.token}`)
      .field('title', 'Upload spoofing attempt')
      .field('description', 'Trying to upload HTML disguised as PNG file')
      .field('category', 'pothole')
      .field('severity', 'low')
      .field('latitude', '17.43')
      .field('longitude', '78.44')
      .attach('image', Buffer.from('<html><script>alert(1)</script></html>'), {
        filename: 'evil.png',
        contentType: 'image/png'
      });
    expect(fakeUpload.status).toBe(400);
    expect(fakeUpload.body.code).toBe('INVALID_IMAGE_CONTENT');

    // NoSQL injection key stripped from body cleanly
    const nosqlLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: { $ne: '' }, password: { $ne: '' } });
    expect(nosqlLogin.status).toBe(400);

    // Malformed JSON returns clean 400 INVALID_JSON
    const badJson = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{bad json');
    expect(badJson.status).toBe(400);
    expect(badJson.body.code).toBe('INVALID_JSON');
  });

  it('handles PNG uploads, orphan cleanup on validation failure, and disk cleanup on delete', async () => {
    const { res: citizen } = await registerUser({ email: 'upload@example.com' });
    const pngBuf = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
      0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde
    ]);

    const beforeFiles = fs.readdirSync(UPLOAD_DIR);

    // Valid PNG but invalid title -> validate() must clean up orphaned upload file
    const badCreate = await request(app)
      .post('/api/hazards')
      .set('Authorization', `Bearer ${citizen.body.token}`)
      .field('title', 'No')
      .field('description', 'Valid description text long enough for schema')
      .field('category', 'pothole')
      .field('severity', 'low')
      .field('latitude', '17.4375')
      .field('longitude', '78.4483')
      .attach('image', pngBuf, { filename: 'orphan.png', contentType: 'image/png' });
    expect(badCreate.status).toBe(400);
    await new Promise((r) => setTimeout(r, 50));
    expect(fs.readdirSync(UPLOAD_DIR)).toEqual(beforeFiles);

    // Valid PNG + valid payload -> saved and served with nosniff
    const goodCreate = await request(app)
      .post('/api/hazards')
      .set('Authorization', `Bearer ${citizen.body.token}`)
      .field('title', 'Verified PNG road hazard upload')
      .field('description', 'Testing real multipart PNG upload and static file serving')
      .field('category', 'pothole')
      .field('severity', 'high')
      .field('latitude', '17.4375')
      .field('longitude', '78.4483')
      .attach('image', pngBuf, { filename: 'road.png', contentType: 'image/png' });
    expect(goodCreate.status).toBe(201);
    const { id, imageUrl } = goodCreate.body.hazard;
    expect(imageUrl).toMatch(/^\/uploads\/.+\.png$/);

    const staticRes = await request(app).get(imageUrl);
    expect(staticRes.status).toBe(200);
    expect(staticRes.headers['x-content-type-options']).toBe('nosniff');

    const fileOnDisk = path.join(UPLOAD_DIR, path.basename(imageUrl));
    expect(fs.existsSync(fileOnDisk)).toBe(true);

    const delRes = await request(app)
      .delete(`/api/hazards/${id}`)
      .set('Authorization', `Bearer ${citizen.body.token}`);
    expect(delRes.status).toBe(200);
    await new Promise((r) => setTimeout(r, 100));
    expect(fs.existsSync(fileOnDisk)).toBe(false);
  });

  it('supports vote update/withdraw, blocks edits/deletes/vote-withdraw after resolution, and counts >10 critical hazards accurately', async () => {
    const { res: owner } = await registerUser({ email: 'lockowner@example.com' });
    const { res: voter } = await registerUser({ email: 'lockvoter@example.com' });
    const { token: adminToken } = await createAdminAndToken();

    const created = await request(app)
      .post('/api/hazards')
      .set('Authorization', `Bearer ${owner.body.token}`)
      .send(sampleHazardPayload());
    const hazardId = created.body.hazard.id;

    // Vote POST -> PUT -> DELETE -> re-POST
    const vPost = await request(app)
      .post(`/api/hazards/${hazardId}/vote`)
      .set('Authorization', `Bearer ${voter.body.token}`)
      .send({ voteType: 'confirm', note: 'Seen this morning' });
    expect(vPost.status).toBe(201);

    const vPut = await request(app)
      .put(`/api/hazards/${hazardId}/vote`)
      .set('Authorization', `Bearer ${voter.body.token}`)
      .send({ voteType: 'dispute', note: 'Actually cleared' });
    expect(vPut.status).toBe(200);
    expect(vPut.body.hazard.confirmCount).toBe(0);
    expect(vPut.body.hazard.disputeCount).toBe(1);

    const vDel = await request(app)
      .delete(`/api/hazards/${hazardId}/vote`)
      .set('Authorization', `Bearer ${voter.body.token}`);
    expect(vDel.status).toBe(200);
    expect(vDel.body.hazard.disputeCount).toBe(0);

    await request(app)
      .post(`/api/hazards/${hazardId}/vote`)
      .set('Authorization', `Bearer ${voter.body.token}`)
      .send({ voteType: 'confirm' });

    // Admin verifies then resolves
    await request(app)
      .patch(`/api/admin/hazards/${hazardId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'verified' });
    await request(app)
      .patch(`/api/admin/hazards/${hazardId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'resolved' });

    // Resolved hazard blocks citizen edit, delete, and vote withdrawal
    const lockedEdit = await request(app)
      .patch(`/api/hazards/${hazardId}`)
      .set('Authorization', `Bearer ${owner.body.token}`)
      .send({ title: 'Attempted late edit' });
    expect(lockedEdit.status).toBe(409);

    const lockedDel = await request(app)
      .delete(`/api/hazards/${hazardId}`)
      .set('Authorization', `Bearer ${owner.body.token}`);
    expect(lockedDel.status).toBe(409);

    const lockedVoteDel = await request(app)
      .delete(`/api/hazards/${hazardId}/vote`)
      .set('Authorization', `Bearer ${voter.body.token}`);
    expect(lockedVoteDel.status).toBe(409);
    expect(lockedVoteDel.body.code).toBe('VOTING_CLOSED');

    // Notifications read-all clears unread count
    const readAll = await request(app)
      .patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${owner.body.token}`);
    expect(readAll.status).toBe(200);
    const notifsAfter = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${owner.body.token}`);
    expect(notifsAfter.body.unreadCount).toBe(0);

    // Seed 12 Critical active hazards directly to confirm dashboard counts > 10 (no .limit(10) bug)
    const docs = Array.from({ length: 12 }, (_, idx) => ({
      title: `Critical active hazard #${idx + 1}`,
      description: 'Verification hazard for exact criticalActive KPI aggregation count.',
      category: 'open_manhole',
      severity: 'critical',
      status: 'reported',
      location: { type: 'Point', coordinates: [78.4483, 17.4375] },
      reportedBy: owner.body.user.id,
      priorityScore: 85,
      priorityBand: 'Critical'
    }));
    await Hazard.insertMany(docs);

    const dash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.summary.criticalActive).toBe(12);
  });

  it('enforces pagination bounds, concurrent vote deduplication, partial coord checks, 413 payload limit, deleted-user JWT invalidation, and CORS headers', async () => {
    const { res: owner } = await registerUser({ email: 'edgeowner@example.com' });
    const { res: voter } = await registerUser({ email: 'edgevoter@example.com' });

    // Pagination boundary validation
    const badPages = await Promise.all([
      request(app).get('/api/hazards?page=0'),
      request(app).get('/api/hazards?page=1001'),
      request(app).get('/api/hazards?limit=0'),
      request(app).get('/api/hazards?limit=101'),
      request(app).get('/api/hazards?page=1.5')
    ]);
    badPages.forEach((r) => expect(r.status).toBe(400));

    const outOfRange = await request(app).get('/api/hazards?page=99&limit=10');
    expect(outOfRange.status).toBe(200);
    expect(outOfRange.body.hazards).toEqual([]);
    expect(outOfRange.body.pagination.hasNextPage).toBe(false);

    // Allowed CORS preflight
    const preflight = await request(app)
      .options('/api/hazards')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'PATCH');
    expect(preflight.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(preflight.headers['access-control-allow-methods']).toContain('PATCH');

    // Create hazard for PATCH + concurrency checks
    const created = await request(app)
      .post('/api/hazards')
      .set('Authorization', `Bearer ${owner.body.token}`)
      .send(sampleHazardPayload());
    const hazardId = created.body.hazard.id;

    // PATCH latitude without longitude rejected
    const partialCoords = await request(app)
      .patch(`/api/hazards/${hazardId}`)
      .set('Authorization', `Bearer ${owner.body.token}`)
      .send({ latitude: 17.44 });
    expect(partialCoords.status).toBe(400);

    // Concurrent duplicate votes -> unique index allows only 1 vote record
    const [r1, r2] = await Promise.all([
      request(app)
        .post(`/api/hazards/${hazardId}/vote`)
        .set('Authorization', `Bearer ${voter.body.token}`)
        .send({ voteType: 'confirm' }),
      request(app)
        .post(`/api/hazards/${hazardId}/vote`)
        .set('Authorization', `Bearer ${voter.body.token}`)
        .send({ voteType: 'confirm' })
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);
    expect(await Vote.countDocuments({ hazard: hazardId, user: voter.body.user.id })).toBe(1);

    // JSON payload > 1MB returns clean 413 PAYLOAD_TOO_LARGE
    const huge = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send({ email: 'a@b.com', password: 'x'.repeat(1_200_000) });
    expect(huge.status).toBe(413);
    expect(huge.body.code).toBe('PAYLOAD_TOO_LARGE');

    // Deleting user immediately invalidates their existing JWT
    await User.findByIdAndDelete(voter.body.user.id);
    const staleTokenRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${voter.body.token}`);
    expect(staleTokenRes.status).toBe(401);
    expect(staleTokenRes.body.code).toBe('USER_NOT_FOUND');
  });

  it('supports image-only PATCH replacement, removeImage cleanup, and rejects empty PATCH', async () => {
    const { res: owner } = await registerUser({ email: 'imgpatch@example.com' });
    const png1 = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
      0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde
    ]);

    const created = await request(app)
      .post('/api/hazards')
      .set('Authorization', `Bearer ${owner.body.token}`)
      .field('title', 'Initial image hazard report')
      .field('description', 'Testing image-only PATCH replacement and removal flow')
      .field('category', 'pothole')
      .field('severity', 'medium')
      .field('latitude', '17.4375')
      .field('longitude', '78.4483')
      .attach('image', png1, { filename: 'first.png', contentType: 'image/png' });
    expect(created.status).toBe(201);
    const { id, imageUrl: firstUrl } = created.body.hazard;
    const firstPath = path.join(UPLOAD_DIR, path.basename(firstUrl));
    expect(fs.existsSync(firstPath)).toBe(true);

    // Empty PATCH without file or fields returns 400
    const emptyPatch = await request(app)
      .patch(`/api/hazards/${id}`)
      .set('Authorization', `Bearer ${owner.body.token}`)
      .send({});
    expect(emptyPatch.status).toBe(400);

    // Image-only PATCH replaces image and removes old file
    const replaced = await request(app)
      .patch(`/api/hazards/${id}`)
      .set('Authorization', `Bearer ${owner.body.token}`)
      .attach('image', png1, { filename: 'second.png', contentType: 'image/png' });
    expect(replaced.status).toBe(200);
    const secondUrl = replaced.body.hazard.imageUrl;
    expect(secondUrl).not.toBe(firstUrl);
    await new Promise((r) => setTimeout(r, 80));
    expect(fs.existsSync(firstPath)).toBe(false);
    const secondPath = path.join(UPLOAD_DIR, path.basename(secondUrl));
    expect(fs.existsSync(secondPath)).toBe(true);

    // removeImage=true clears imageUrl and deletes file
    const removed = await request(app)
      .patch(`/api/hazards/${id}`)
      .set('Authorization', `Bearer ${owner.body.token}`)
      .send({ removeImage: true });
    expect(removed.status).toBe(200);
    expect(removed.body.hazard.imageUrl).toBeNull();
    await new Promise((r) => setTimeout(r, 80));
    expect(fs.existsSync(secondPath)).toBe(false);
  });

  it('validates rejection reason bounds and invalid ObjectIds on vote/notification routes', async () => {
    const { res: citizen } = await registerUser({ email: 'notifedge@example.com' });
    const { token: adminToken } = await createAdminAndToken();

    const created = await request(app)
      .post('/api/hazards')
      .set('Authorization', `Bearer ${citizen.body.token}`)
      .send(sampleHazardPayload());
    const hazardId = created.body.hazard.id;

    const tooShort = await request(app)
      .patch(`/api/admin/hazards/${hazardId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'rejected', reason: 'bad' });
    expect(tooShort.status).toBe(400);

    const tooLong = await request(app)
      .patch(`/api/admin/hazards/${hazardId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'rejected', reason: 'r'.repeat(401) });
    expect(tooLong.status).toBe(400);

    const badVoteId = await request(app)
      .post('/api/hazards/not-an-id/vote')
      .set('Authorization', `Bearer ${citizen.body.token}`)
      .send({ voteType: 'confirm' });
    expect(badVoteId.status).toBe(400);

    const badNotifId = await request(app)
      .patch('/api/notifications/not-an-id/read')
      .set('Authorization', `Bearer ${citizen.body.token}`);
    expect(badNotifId.status).toBe(400);
  });

  it('returns DP optimal dispatch plan (admin-only) and corridor safety score from real MongoDB hazards', async () => {
    const { res: citizen } = await registerUser({ email: 'dp_cit@example.com' });
    const { token: adminToken } = await createAdminAndToken();

    // Seed two hazards along a vertical line (17.43 -> 17.45 at lng 78.4483) and one far off
    await request(app)
      .post('/api/hazards')
      .set('Authorization', `Bearer ${citizen.body.token}`)
      .send(sampleHazardPayload({ title: 'On-corridor open manhole', category: 'open_manhole', severity: 'critical', latitude: 17.4375, longitude: 78.4483 }));
    await request(app)
      .post('/api/hazards')
      .set('Authorization', `Bearer ${citizen.body.token}`)
      .send(sampleHazardPayload({ title: 'Off-corridor fallen tree', category: 'fallen_tree', severity: 'high', latitude: 17.44, longitude: 78.55 }));

    // Citizen blocked from admin dispatch optimizer
    const forbidden = await request(app)
      .get('/api/admin/dispatch-plan?crewUnits=2')
      .set('Authorization', `Bearer ${citizen.body.token}`);
    expect(forbidden.status).toBe(403);

    // Admin gets optimal DP plan
    const dpRes = await request(app)
      .get('/api/admin/dispatch-plan?crewUnits=2')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dpRes.status).toBe(200);
    expect(dpRes.body.algorithm).toContain('Knapsack');
    expect(dpRes.body.optimal.usedCrews).toBeLessThanOrEqual(2);
    expect(dpRes.body.optimal.totalRiskReduced).toBeGreaterThanOrEqual(dpRes.body.comparisons.fifoRiskReduced);

    // Corridor safety picks up ONLY the on-corridor hazard
    const corRes = await request(app).get(
      '/api/hazards/corridor-safety?startLat=17.43&startLng=78.4483&endLat=17.45&endLng=78.4483&corridorMeters=350'
    );
    expect(corRes.status).toBe(200);
    expect(corRes.body.hazardCount).toBe(1);
    expect(corRes.body.hazards[0].title).toBe('On-corridor open manhole');
    expect(corRes.body.safetyScore).toBeLessThan(100);
  });

  it('supports closed-loop post-repair verification, auto-reopen, round isolation, and delete cleanup', async () => {
    const { res: reporter } = await registerUser({ email: 'rc_reporter@example.com' });
    const { res: neighbor } = await registerUser({ email: 'rc_neighbor@example.com' });
    const { token: adminToken } = await createAdminAndToken();

    // Create hazard (starts as reported)
    const created = await request(app)
      .post('/api/hazards')
      .set('Authorization', `Bearer ${reporter.body.token}`)
      .send(sampleHazardPayload({ title: 'Sinkhole repair verification test' }));
    expect(created.status).toBe(201);
    const hazardId = created.body.hazard.id;

    // Cannot post-repair check before hazard is resolved
    const earlyCheck = await request(app)
      .post(`/api/hazards/${hazardId}/repair-check`)
      .set('Authorization', `Bearer ${neighbor.body.token}`)
      .send({ verdict: 'still_broken', note: 'Checking too early' });
    expect(earlyCheck.status).toBe(409);
    expect(earlyCheck.body.code).toBe('NOT_RESOLVED');

    // Admin transitions reported -> verified -> resolved (resolutionRound becomes 1)
    await request(app)
      .patch(`/api/admin/hazards/${hazardId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'verified', reason: 'Confirmed by inspector' });
    const resolvedRes = await request(app)
      .patch(`/api/admin/hazards/${hazardId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'resolved', reason: 'Cold patch completed' });
    expect(resolvedRes.status).toBe(200);
    expect(resolvedRes.body.hazard.resolutionRound).toBe(1);

    // Original reporter IS allowed to verify their own fix
    const firstBroken = await request(app)
      .post(`/api/hazards/${hazardId}/repair-check`)
      .set('Authorization', `Bearer ${reporter.body.token}`)
      .send({ verdict: 'still_broken', note: 'Edge still crumbling' });
    expect(firstBroken.status).toBe(201);
    expect(firstBroken.body.reopened).toBe(false);
    expect(firstBroken.body.outcome).toBe('awaiting_checks');

    // Duplicate check in the same round returns 409
    const dupCheck = await request(app)
      .post(`/api/hazards/${hazardId}/repair-check`)
      .set('Authorization', `Bearer ${reporter.body.token}`)
      .send({ verdict: 'confirmed_fixed' });
    expect(dupCheck.status).toBe(409);
    expect(dupCheck.body.code).toBe('DUPLICATE_REPAIR_CHECK');

    // 2nd distinct citizen reports still_broken -> auto-reopens to pending_verification
    const secondBroken = await request(app)
      .post(`/api/hazards/${hazardId}/repair-check`)
      .set('Authorization', `Bearer ${neighbor.body.token}`)
      .send({ verdict: 'still_broken', note: 'Re-opened after first rain' });
    expect(secondBroken.status).toBe(201);
    expect(secondBroken.body.reopened).toBe(true);
    expect(secondBroken.body.hazard.status).toBe('pending_verification');
    expect(secondBroken.body.hazard.reopenCount).toBe(1);
    expect(secondBroken.body.hazard.resolvedAt).toBeNull();
    expect(secondBroken.body.hazard.priorityBreakdown.age.isTerminal).toBe(false);
    expect(
      secondBroken.body.hazard.statusHistory.some(
        (h) => h.changedByName === 'Post-Repair Verification Engine'
      )
    ).toBe(true);

    // Reporter AND admin received auto-reopen notifications
    const reopenNotifs = await Notification.find({
      hazard: hazardId,
      message: /auto-reopened/i
    });
    expect(reopenNotifs.length).toBeGreaterThanOrEqual(2);

    // GET /repair-checks preserves round 1 history after reopen
    const checksAfterReopen = await request(app)
      .get(`/api/hazards/${hazardId}/repair-checks`)
      .set('Authorization', `Bearer ${reporter.body.token}`);
    expect(checksAfterReopen.status).toBe(200);
    expect(checksAfterReopen.body.summary.resolutionRound).toBe(1);
    expect(checksAfterReopen.body.summary.brokenCount).toBe(2);
    expect(checksAfterReopen.body.summary.reopenCount).toBe(1);
    expect(checksAfterReopen.body.myCheck.verdict).toBe('still_broken');

    // Admin re-resolves -> resolutionRound increments to 2 with clean counts
    await request(app)
      .patch(`/api/admin/hazards/${hazardId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'verified', reason: 'Crew dispatched again' });
    const reResolved = await request(app)
      .patch(`/api/admin/hazards/${hazardId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'resolved', reason: 'Full hot-mix resurfacing done' });
    expect(reResolved.status).toBe(200);
    expect(reResolved.body.hazard.resolutionRound).toBe(2);
    expect(reResolved.body.hazard.repairBrokenCount).toBe(0);
    expect(reResolved.body.hazard.repairConfirmedCount).toBe(0);

    // Old round-1 checks do NOT reopen round 2; reporter can verify round 2 cleanly
    const round2Confirm = await request(app)
      .post(`/api/hazards/${hazardId}/repair-check`)
      .set('Authorization', `Bearer ${reporter.body.token}`)
      .send({ verdict: 'confirmed_fixed', note: 'Smooth asphalt now' });
    expect(round2Confirm.status).toBe(201);
    expect(round2Confirm.body.reopened).toBe(false);
    expect(round2Confirm.body.hazard.status).toBe('resolved');

    // Deleting the hazard removes all RepairCheck docs across rounds
    expect(await RepairCheck.countDocuments({ hazard: hazardId })).toBe(3);
    const delRes = await request(app)
      .delete(`/api/hazards/${hazardId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(await RepairCheck.countDocuments({ hazard: hazardId })).toBe(0);
  });
});
