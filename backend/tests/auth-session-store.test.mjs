import test from 'node:test';
import assert from 'node:assert/strict';
import { AuthSessionStore } from '../services/auth-session-store.mjs';

test('transactions are single-use and sessions are retrievable and deletable', () => {
  const store = new AuthSessionStore(60);
  store.createTransaction({ state: 'state-1', verifier: 'verifier' });
  assert.equal(store.consumeTransaction('state-1').verifier, 'verifier');
  assert.equal(store.consumeTransaction('state-1'), null);
  const id = store.createSession({ id: 'u1' }, 'id-token', { email: 'user@example.test' });
  assert.deepEqual(store.getSession(id).user, { id: 'u1' });
  store.deleteSession(id);
  assert.equal(store.getSession(id), null);
});

test('expired sessions and transactions are removed', async () => {
  const store = new AuthSessionStore(0.001);
  store.createTransaction({ state: 'old' });
  const transaction = store.transactions.get('old');
  transaction.expiresAt = Date.now() - 1;
  const id = store.createSession({ id: 'u1' }, 'token', {});
  store.sessions.get(id).expiresAt = Date.now() - 1;
  assert.equal(store.consumeTransaction('old'), null);
  assert.equal(store.getSession(id), null);
});
