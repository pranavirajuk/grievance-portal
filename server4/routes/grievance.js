const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const Grievance = require('../models/Grievance');
const { sendNotification } = require('../utils/mailer');

const router = express.Router();
const upload = multer({ dest: 'uploads/' });

function getDeadline(priority) {
  let days = 7;
  if (priority === 'Urgent') days = 2;
  else if (priority === 'High') days = 3;
  else if (priority === 'Low') days = 10;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

router.get('/public-stats', async (req, res) => {
  try {
    const total = await Grievance.countDocuments();
    const resolved = await Grievance.countDocuments({ status: 'Resolved' });
    const pending = await Grievance.countDocuments({ status: 'Pending' });
    const progress = await Grievance.countDocuments({ status: 'In Progress' });
    const escalated = await Grievance.countDocuments({ status: 'Escalated' });
    const resolutionRate = total ? Math.round((resolved / total) * 100) : 0;

    res.json({ total, resolved, pending, progress, escalated, resolutionRate });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', upload.array('documents', 5), async (req, res) => {
  try {
    
    const {
      citizenName,
      citizenEmail,
      department,
      subject,
      description,
      priority
    } = req.body;

    if (!citizenEmail || !department || !subject || !description) {
      return res.status(400).json({ error: 'Missing required complaint fields' });
    }

    const trackingId = 'GRV-' + crypto.randomBytes(4).toString('hex').toUpperCase();

    const grievance = await Grievance.create({
      trackingId,
      citizenName: citizenName || 'Citizen',
      citizenEmail,
      department,
      subject,
      description,
      priority: priority || 'Medium',
      slaDeadline: getDeadline(priority),
      documents: (req.files || []).map(f => f.path),
      auditLog: [{
        action: 'Complaint Submitted',
        by: citizenEmail,
        note: 'Citizen submitted a new complaint'
      }],
      notificationLog: [{
        type: 'Email/SMS',
        sentTo: citizenEmail,
        message: `Complaint submitted successfully. Tracking ID: ${trackingId}`
      }]
    });

    await sendNotification(citizenEmail, 'Complaint Submitted', `Tracking ID: ${trackingId}`);

    res.json({
      message: 'Complaint submitted successfully',
      trackingId,
      grievance
    });
  } catch (err) {
    console.log('POST COMPLAINT ERROR:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.get('/track/:trackingId', async (req, res) => {
  try {
    const grievance = await Grievance.findOne({ trackingId: req.params.trackingId });
    if (!grievance) return res.status(404).json({ error: 'Tracking ID not found' });
    res.json(grievance);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/citizen/:email', async (req, res) => {
  try {
    const list = await Grievance.find({
      citizenEmail: decodeURIComponent(req.params.email)
    }).sort({ createdAt: -1 });

    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/department/:dept', async (req, res) => {
  try {
    const list = await Grievance.find({
      department: req.params.dept
    }).sort({ createdAt: -1 });

    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/status', async (req, res) => {
  try {
    const { status, by, note } = req.body;

    const update = {
      status,
      $push: {
        auditLog: {
          action: `Status changed to ${status}`,
          by: by || 'officer',
          note: note || 'Status updated',
          at: new Date()
        },
        notificationLog: {
          type: 'Email/SMS',
          sentTo: 'citizen',
          message: `Complaint status changed to ${status}`,
          at: new Date()
        }
      }
    };

    if (status === 'Resolved') update.resolvedAt = new Date();
    if (status === 'Escalated') update.escalatedAt = new Date();

    const grievance = await Grievance.findByIdAndUpdate(req.params.id, update, { new: true });

    res.json(grievance);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/feedback', async (req, res) => {
  try {
    const { rating, review, citizenEmail } = req.body;

    const grievance = await Grievance.findByIdAndUpdate(req.params.id, {
      feedback: {
        rating,
        review,
        submittedAt: new Date()
      },
      $push: {
        auditLog: {
          action: 'Feedback Submitted',
          by: citizenEmail || 'citizen',
          note: `Citizen gave ${rating}/5 rating`
        }
      }
    }, { new: true });

    res.json({ message: 'Feedback submitted successfully', grievance });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
