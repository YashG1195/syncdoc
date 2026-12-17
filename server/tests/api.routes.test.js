import { afterAll, afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { env } from '../utils/env.js';

const USER_ID = '64b000000000000000000001';
const mockUserFindById = jest.fn();
const mockUserFindOne = jest.fn();
const mockUserCreate = jest.fn();
const mockDocumentFind = jest.fn();
const mockDocumentCount = jest.fn();
const mockDocumentFindById = jest.fn();
const mockDocumentCreate = jest.fn();

jest.unstable_mockModule('../models/User.js', () => ({
  User: {
    findById: mockUserFindById,
    findOne: mockUserFindOne,
    create: mockUserCreate,
  },
}));

jest.unstable_mockModule('../models/Document.js', () => ({
  Document: {
    find: mockDocumentFind,
    countDocuments: mockDocumentCount,
    findById: mockDocumentFindById,
    create: mockDocumentCreate,
  },
}));

const { createApp } = await import('../app.js');
const app = createApp();
let consoleErrorSpy;

beforeAll(() => {
  consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterAll(() => consoleErrorSpy.mockRestore());

function mockQuery(rows) {
  const query = {
    sort: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    then: (resolve, reject) => Promise.resolve(rows).then(resolve, reject),
  };
  return query;
}

function authenticated(method, path) {
  const token = jwt.sign({ sub: USER_ID }, env.jwtSecret);
  return request(app)[method](path).set('Authorization', `Bearer ${token}`);
}

function makeUser() {
  return {
    _id: { toString: () => USER_ID },
    name: 'Test User',
    email: 'test@example.com',
    passwordHash: 'not-used-by-these-tests',
    toJSON() {
      return { id: USER_ID, name: this.name, email: this.email };
    },
  };
}

function mockFindDocument(document) {
  const query = {
    select: jest.fn().mockReturnThis(),
    then: (resolve, reject) => Promise.resolve(document).then(resolve, reject),
  };
  mockDocumentFindById.mockReturnValue(query);
  return query;
}

describe('authentication routes', () => {
  afterEach(() => jest.clearAllMocks());

  test('rejects registration without required fields', async () => {
    const response = await request(app).post('/api/auth/register').send({ email: 'test@example.com' });
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/required/);
  });

  test('rejects login with invalid credentials', async () => {
    mockUserFindOne.mockResolvedValue(null);
    const response = await request(app).post('/api/auth/login').send({
      email: 'unknown@example.com',
      password: 'not-the-password',
    });
    expect(response.status).toBe(401);
    expect(response.body.error).toBe('Invalid credentials');
  });

  test('requires a valid token for the current-user route', async () => {
    const response = await request(app).get('/api/auth/me');
    expect(response.status).toBe(401);
    expect(response.body.error).toBe('Authentication required');
  });

  test('returns the authenticated user from /me', async () => {
    mockUserFindById.mockResolvedValue(makeUser());
    const response = await authenticated('get', '/api/auth/me');
    expect(response.status).toBe(200);
    expect(response.body.data.user).toMatchObject({ id: USER_ID, name: 'Test User' });
  });
});

describe('document routes', () => {
  afterEach(() => jest.clearAllMocks());

  test('rejects document requests without authentication', async () => {
    const response = await request(app).get('/api/documents');
    expect(response.status).toBe(401);
    expect(mockDocumentFind).not.toHaveBeenCalled();
  });

  test('searches the caller’s documents and returns a page sorted by updatedAt', async () => {
    const rows = [{
      toJSON: () => ({ id: 'doc-1', title: 'Project plan', updatedAt: '2026-12-17T00:00:00.000Z' }),
    }];
    const query = mockQuery(rows);
    mockUserFindById.mockResolvedValue(makeUser());
    mockDocumentFind.mockReturnValue(query);
    mockDocumentCount.mockResolvedValue(5);

    const response = await authenticated('get', '/api/documents')
      .query({ search: 'Plan', page: 2, limit: 2 });

    expect(response.status).toBe(200);
    expect(mockDocumentFind).toHaveBeenCalledWith({
      $or: [{ owner: expect.anything() }, { collaborators: expect.anything() }],
      title: { $regex: 'Plan', $options: 'i' },
    });
    expect(query.sort).toHaveBeenCalledWith({ updatedAt: -1, _id: -1 });
    expect(query.skip).toHaveBeenCalledWith(2);
    expect(query.limit).toHaveBeenCalledWith(2);
    expect(query.select).toHaveBeenCalledWith('-yjsState');
    expect(response.body.data.documents).toEqual([{ id: 'doc-1', title: 'Project plan', updatedAt: '2026-12-17T00:00:00.000Z' }]);
    expect(response.body.data.pagination).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 });
  });

  test('rejects invalid pagination values', async () => {
    mockUserFindById.mockResolvedValue(makeUser());
    const response = await authenticated('get', '/api/documents').query({ page: 'zero' });
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/page must be a positive integer/);
    expect(mockDocumentFind).not.toHaveBeenCalled();
  });

  test('creates a document for an authenticated user', async () => {
    mockUserFindById.mockResolvedValue(makeUser());
    mockDocumentCreate.mockResolvedValue({
      toJSON: () => ({ id: 'doc-new', title: 'Draft', owner: USER_ID }),
    });

    const response = await authenticated('post', '/api/documents')
      .send({ title: 'Draft' });

    expect(response.status).toBe(201);
    expect(response.body.data.document).toMatchObject({ id: 'doc-new', title: 'Draft' });
    expect(mockDocumentCreate).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Draft',
      owner: expect.objectContaining({ toString: expect.any(Function) }),
    }));
  });

  test('returns an accessible document by ID', async () => {
    const document = {
      owner: USER_ID,
      collaborators: [],
      toJSON: () => ({ id: 'doc-1', title: 'Accessible' }),
    };
    mockUserFindById.mockResolvedValue(makeUser());
    const query = mockFindDocument(document);

    const response = await authenticated('get', '/api/documents/doc-1');

    expect(response.status).toBe(200);
    expect(response.body.data.document.title).toBe('Accessible');
    expect(query.select).toHaveBeenCalledWith('-yjsState');
  });

  test('forbids reading a document the caller cannot access', async () => {
    mockUserFindById.mockResolvedValue(makeUser());
    mockFindDocument({ owner: '64b000000000000000000099', collaborators: [] });
    const response = await authenticated('get', '/api/documents/doc-private');
    expect(response.status).toBe(403);
  });

  test('renames a document owned by the caller', async () => {
    const document = {
      owner: USER_ID,
      collaborators: [],
      title: 'Old title',
      save: jest.fn().mockResolvedValue(undefined),
      toJSON() { return { id: 'doc-1', title: this.title }; },
    };
    mockUserFindById.mockResolvedValue(makeUser());
    mockFindDocument(document);

    const response = await authenticated('patch', '/api/documents/doc-1')
      .send({ title: '  New title  ' });

    expect(response.status).toBe(200);
    expect(document.title).toBe('New title');
    expect(document.save).toHaveBeenCalled();
  });

  test('deletes a document owned by the caller', async () => {
    const document = {
      owner: USER_ID,
      deleteOne: jest.fn().mockResolvedValue(undefined),
    };
    mockUserFindById.mockResolvedValue(makeUser());
    mockFindDocument(document);

    const response = await authenticated('delete', '/api/documents/doc-1');

    expect(response.status).toBe(200);
    expect(response.body.data.ok).toBe(true);
    expect(document.deleteOne).toHaveBeenCalled();
  });
});
