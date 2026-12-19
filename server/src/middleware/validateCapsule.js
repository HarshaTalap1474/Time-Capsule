const { HttpError } = require('./errors');

function validateCapsule(req, res, next) {
  const { title, message, unlockDate } = req.body || {};
  const fields = {};
  if (typeof title !== 'string' || !title.trim()) fields.title = 'Give your capsule a title.';
  else if (title.trim().length > 100) fields.title = 'Keep the title to 100 characters or fewer.';

  if (typeof message !== 'string' || !message.trim())
    fields.message = 'Write a message for your future self.';
  else if (message.length > 1000) fields.message = 'Keep the message to 1,000 characters or fewer.';

  // An explicit timezone avoids interpreting a caller's local time as server time.
  const isoTimestamp =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;
  const date =
    typeof unlockDate === 'string' && isoTimestamp.test(unlockDate)
      ? new Date(unlockDate)
      : new Date(NaN);
  const parts =
    typeof unlockDate === 'string'
      ? unlockDate.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
      : null;
  // Date.parse normalizes dates such as February 31; reject those instead of moving the unlock date.
  const validCalendar =
    parts &&
    Number(parts[2]) >= 1 &&
    Number(parts[2]) <= 12 &&
    Number(parts[3]) >= 1 &&
    Number(parts[3]) <= new Date(Date.UTC(Number(parts[1]), Number(parts[2]), 0)).getUTCDate() &&
    Number(parts[4]) < 24 &&
    Number(parts[5]) < 60;
  if (!Number.isFinite(date.getTime()) || !validCalendar)
    fields.unlockDate = 'Choose a valid unlock date and time.';
  else if (date.getTime() <= Date.now())
    fields.unlockDate = 'The unlock date must be in the future.';

  if (Object.keys(fields).length)
    return next(new HttpError(400, 'Please check the highlighted fields.', fields));
  req.capsuleInput = { title: title.trim(), message, unlockDate: date };
  next();
}

module.exports = validateCapsule;
