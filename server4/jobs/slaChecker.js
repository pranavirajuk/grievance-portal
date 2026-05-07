const cron = require('node-cron');
const Grievance = require('../models/Grievance');

cron.schedule('*/10 * * * *', async () => {
  const now = new Date();

  const overdue = await Grievance.find({
    status: { $in: ['Pending', 'In Progress'] },
    slaDeadline: { $lt: now }
  });

  for (const g of overdue) {
    await Grievance.findByIdAndUpdate(g._id, {
      status: 'Escalated',
      escalatedAt: now,
      $push: {
        auditLog: { action: 'Auto Escalated', by: 'system', note: 'SLA deadline breached' },
        notificationLog: { type: 'System Alert', sentTo: g.citizenEmail, message: 'Complaint escalated due to SLA breach' }
      }
    });
  }

  if (overdue.length) console.log(`🚨 SLA auto-escalated: ${overdue.length}`);
});
