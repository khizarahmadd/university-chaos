// Creates all tables and indexes (safe to run on every start).
const { db } = require('../config/db');

const models = {
  User: require('./User'),
  Course: require('./Course'),
  Challan: require('./Challan'),
  Registration: require('./Registration'),
  Exam: require('./Exam'),
  ExamAttempt: require('./ExamAttempt'),
  Result: require('./Result'),
  RegistrationWindow: require('./RegistrationWindow'),
  Notification: require('./Notification'),
};

for (const model of Object.values(models)) db.exec(model.schema);

module.exports = models;
