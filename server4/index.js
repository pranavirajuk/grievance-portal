const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();

process.env.JWT_SECRET = 'server4_secret_key';

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

mongoose.connect(
  'mongodb+srv://grievance_portal:newpass0618@cluster0.nfxingl.mongodb.net/grievance_portal4?retryWrites=true&w=majority'
)
.then(() => console.log('MongoDB working'))
.catch((err) => console.log('MongoDB failed', err));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/grievances', require('./routes/grievance'));

app.listen(8000, () => {
  console.log('Server running');
});