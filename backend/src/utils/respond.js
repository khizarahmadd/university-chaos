// Every successful response has the same shape.
module.exports = (res, data, message = 'OK', status = 200) =>
  res.status(status).json({ success: true, data, message });
