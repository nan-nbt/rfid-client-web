import { randomBytes } from 'node:crypto';

export class AuthSessionStore {
  constructor(lifetimeSeconds) {
    this.lifetimeMs = lifetimeSeconds * 1000;
    this.sessions = new Map();
    this.transactions = new Map();
  }

  createTransaction(transaction) {
    this.prune();
    this.transactions.set(transaction.state, { ...transaction, expiresAt: Date.now() + 10 * 60 * 1000 });
  }

  consumeTransaction(state) {
    this.prune();
    const transaction = this.transactions.get(state);
    this.transactions.delete(state);
    return transaction && transaction.expiresAt > Date.now() ? transaction : null;
  }

  createSession(user, idToken, profile) {
    this.prune();
    const id = randomBytes(32).toString('base64url');
    this.sessions.set(id, { user, idToken, profile, expiresAt: Date.now() + this.lifetimeMs });
    return id;
  }

  getSession(id) {
    this.prune();
    if (!id) return null;
    const session = this.sessions.get(id);
    if (!session || session.expiresAt <= Date.now()) {
      this.sessions.delete(id);
      return null;
    }
    return session;
  }

  deleteSession(id) { this.sessions.delete(id); }

  prune() {
    const now = Date.now();
    for (const [id, session] of this.sessions) if (session.expiresAt <= now) this.sessions.delete(id);
    for (const [state, transaction] of this.transactions) if (transaction.expiresAt <= now) this.transactions.delete(state);
  }
}
