const mongoose = require('mongoose');

const capsuleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    message: { type: String, required: true, maxlength: 1000, select: false },
    unlockDate: { type: Date, required: true },
  },
  { timestamps: true },
);

module.exports = mongoose.model('Capsule', capsuleSchema);
