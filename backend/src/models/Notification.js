const { all, run } = require('../config/db');

const schema = `
CREATE TABLE IF NOT EXISTS notifications (
  _id INTEGER PRIMARY KEY AUTOINCREMENT,
  userId INTEGER NOT NULL REFERENCES users(_id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  isRead INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(userId);`;

module.exports = {
  schema,
  create: (userId, message) =>
    run('INSERT INTO notifications (userId, message, createdAt) VALUES (?,?,?)', userId, message, new Date().toISOString()),
  listFor: (userId) =>
    all('SELECT _id, message, isRead, createdAt FROM notifications WHERE userId = ? ORDER BY _id DESC LIMIT 100', userId)
      .map((n) => ({ ...n, isRead: !!n.isRead })),
  markAllRead: (userId) => run('UPDATE notifications SET isRead = 1 WHERE userId = ?', userId),
};
