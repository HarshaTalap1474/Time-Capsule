const express = require('express');
const mongoose = require('mongoose');
const Capsule = require('../models/Capsule');
const validateCapsule = require('../middleware/validateCapsule');
const { HttpError } = require('../middleware/errors');

const router = express.Router();
const metadata = (capsule, now = Date.now()) => ({
  _id: capsule._id,
  title: capsule.title,
  unlockDate: capsule.unlockDate,
  isLocked: capsule.unlockDate.getTime() > now,
});

router.param('id', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) return next(new HttpError(404, 'Capsule not found.'));
  next();
});

router.post('/', validateCapsule, async (req, res) => {
  const capsule = await Capsule.create(req.capsuleInput);
  res.status(201).json(metadata(capsule));
});

router.get('/', async (req, res) => {
  const capsules = await Capsule.find().select('title unlockDate').sort({ createdAt: -1, _id: -1 });
  const now = Date.now();
  res.json(capsules.map((capsule) => metadata(capsule, now)));
});

router.get('/:id', async (req, res) => {
  const capsule = await Capsule.findById(req.params.id).select('+message');
  if (!capsule) throw new HttpError(404, 'Capsule not found.');
  const result = metadata(capsule);
  if (result.isLocked) {
    throw new HttpError(
      403,
      `This capsule is still locked. It opens on ${capsule.unlockDate.toISOString()}.`,
    );
  }
  res.json({ ...result, message: capsule.message });
});

router.delete('/:id', async (req, res) => {
  const capsule = await Capsule.findByIdAndDelete(req.params.id);
  if (!capsule) throw new HttpError(404, 'Capsule not found.');
  res.status(204).end();
});

module.exports = router;
