const mongoose = require('mongoose');

const grievanceSchema = new mongoose.Schema({
  trackingId: { type: String, unique: true },
  citizenName: String,
  citizenEmail: String,
  department: String,
  subject: String,
  description: String,
  documents: [String],
  priority: { type: String, enum: ['Low', 'Medium', 'High', 'Urgent'], default: 'Medium' },
  status: { type: String, enum: ['Pending', 'In Progress', 'Resolved', 'Escalated', 'Reopened'], default: 'Pending' },
  slaDeadline: Date,
  resolvedAt: Date,
  escalatedAt: Date,
  feedback: {
    rating: Number,
    review: String,
    submittedAt: Date
  },
  auditLog: {
    type: Array,
    default: []
  },
  notificationLog: {
    type: Array,
    default: []
  }
}, { timestamps: true });

module.exports = mongoose.model('Grievance', grievanceSchema);
