import { useEffect, useState } from 'react';
import axios from 'axios';
import jsPDF from 'jspdf';
import './App.css';

const API = 'https://grievance-portal-evat.onrender.com/api';

const DEPTS = ['Water Supply', 'Roads', 'Health', 'Education', 'Revenue', 'Electricity'];
const PRIORITIES = ['Urgent', 'High', 'Medium', 'Low'];
const STATUSES = ['Pending', 'In Progress', 'Resolved', 'Escalated'];

function App() {
  const [page, setPage] = useState('home');
  const [user, setUser] = useState(null);

  if (page === 'citizen') return <Citizen user={user} setPage={setPage} />;
  if (page === 'officer') return <Officer user={user} setPage={setPage} />;

  return (
    <>
      <Nav setPage={setPage} />
      {page === 'home' && <Home setPage={setPage} />}
      {page === 'citizenLogin' && <Auth type="citizen" setUser={setUser} setPage={setPage} />}
      {page === 'officerLogin' && <Auth type="officer" setUser={setUser} setPage={setPage} />}
    </>
  );
}

function Nav({ setPage }) {
  return (
    <div className="nav">
      <div className="logo" onClick={() => setPage('home')}>GovResolve</div>
      <div>
        <button className="btn light" onClick={() => setPage('citizenLogin')}>Citizen Portal</button>
        <button className="btn dark" onClick={() => setPage('officerLogin')}>Officer Portal</button>
      </div>
    </div>
  );
}

function Home({ setPage }) {
  const [stats, setStats] = useState({});

  useEffect(() => {
    axios.get(`${API}/grievances/public-stats`)
      .then(res => setStats(res.data))
      .catch(() => {});
  }, []);

  return (
    <div className="home">
      <section className="hero">
        <div>
          <div className="badge">Official Public Grievance Management System</div>
          <h1>Professional complaint resolution with accountability.</h1>
          <p>
            Submit complaints, track progress, receive alerts, monitor deadlines,
            and review the final resolution through one secure portal.
          </p>
          <button className="btn primary big" onClick={() => setPage('citizenLogin')}>Submit Complaint</button>
        </div>

        <div className="glass">
          <div className="topLine">
            <h2>Public Dashboard</h2>
            <span>LIVE</span>
          </div>

          <div className="stats dashboardStats">
            <Card title="Total Complaints" value={stats.total || 0} />
            <Card title="Resolved" value={stats.resolved || 0} />
            <Card title="Pending" value={stats.pending || 0} />
            <Card title="Escalated" value={stats.escalated || 0} />
            <Card title="In Progress" value={stats.progress || 0} />
            <Card title="Resolution Rate" value={`${stats.resolutionRate || 0}%`} />
          </div>
        </div>
      </section>

      <section className="features">
        <Feature n="01" title="Status Tracking" text="Track complaints as Pending, In Progress, Resolved or Escalated." />
        <Feature n="02" title="Time-bound Resolution" text="Each complaint gets an SLA deadline based on its priority." />
        <Feature n="03" title="Audit Trail" text="Every action is logged for transparency and accountability." />
        <Feature n="04" title="Feedback System" text="Citizens can rate and review completed resolutions." />
        <Feature n="05" title="SMS Notifications" text="Notification events are recorded and can be connected to SMS gateway services." />
        <Feature n="06" title="Public Reports" text="Public dashboard displays complaint count and resolution performance." />
      </section>
    </div>
  );
}

function Auth({ type, setUser, setPage }) {
  const officer = type === 'officer';
  const [mode, setMode] = useState('login');
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState({ name: '', email: '', password: '', department: 'Water Supply' });

  const submit = async e => {
    e.preventDefault();
    setMsg('');

    try {
      if (mode === 'register') {
        await axios.post(`${API}/auth/register`, {
          name: form.name,
          email: form.email,
          password: form.password,
          role: officer ? 'officer' : 'citizen',
          department: officer ? form.department : 'none'
        });

        setMsg('Account created successfully. Please login.');
        setMode('login');
      } else {
        const res = await axios.post(`${API}/auth/login`, {
          email: form.email,
          password: form.password
        });

        if (!officer && res.data.role !== 'citizen') {
          setMsg('Please use Citizen Portal for this account.');
          return;
        }

        if (officer && res.data.role === 'citizen') {
          setMsg('Please use Officer Portal for this account.');
          return;
        }

        setUser(res.data);
        setPage(officer ? 'officer' : 'citizen');
      }
    } catch (err) {
      setMsg(err.response?.data?.error || 'Something went wrong');
    }
  };

  return (
    <div className="authPage">
      <div className="authBox">
        <button className="back" onClick={() => setPage('home')}>Back</button>
        <h2>{officer ? 'Officer Portal' : 'Citizen Portal'}</h2>
        <p className="muted">Secure login and registration</p>

        <div className="tabs">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Login</button>
          <button className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>Register</button>
        </div>

        {msg && <div className="msg">{msg}</div>}

        <form onSubmit={submit}>
          {mode === 'register' && <input placeholder="Full Name" required onChange={e => setForm({ ...form, name: e.target.value })} />}
          <input type="email" placeholder="Email Address" required onChange={e => setForm({ ...form, email: e.target.value })} />
          <input type="password" placeholder="Password" required onChange={e => setForm({ ...form, password: e.target.value })} />

          {officer && mode === 'register' && (
            <select onChange={e => setForm({ ...form, department: e.target.value })}>
              {DEPTS.map(d => <option key={d}>{d}</option>)}
            </select>
          )}

          <button className="btn primary full">{mode === 'login' ? 'Login' : 'Create Account'}</button>
        </form>
      </div>
    </div>
  );
}

function Citizen({ user, setPage }) {
  const [form, setForm] = useState({
    department: 'Water Supply',
    priority: 'Medium',
    phone: '',
    subject: '',
    description: ''
  });

  const [mine, setMine] = useState([]);
  const [tracking, setTracking] = useState('');
  const [tracked, setTracked] = useState(null);
  const [submitted, setSubmitted] = useState(null);
  const [feedbackItem, setFeedbackItem] = useState(null);

  const load = () => {
    if (!user?.email) return;
    axios.get(`${API}/grievances/citizen/${encodeURIComponent(user.email)}`)
      .then(res => setMine(sortItems(res.data)))
      .catch(() => {});
  };

  useEffect(load, []);

  const submitComplaint = async e => {
    e.preventDefault();

    const data = new FormData();
    data.append('citizenName', user.name);
    data.append('citizenEmail', user.email);
    data.append('citizenPhone', form.phone);
    data.append('department', form.department);
    data.append('priority', form.priority);
    data.append('subject', form.subject);
    data.append('description', form.description);

    const res = await axios.post(`${API}/grievances`, data);
    setSubmitted(res.data.grievance);

    setForm({
      department: 'Water Supply',
      priority: 'Medium',
      phone: '',
      subject: '',
      description: ''
    });

    load();
  };

  const trackComplaint = async () => {
    try {
      const res = await axios.get(`${API}/grievances/track/${tracking}`);
      setTracked(res.data);
    } catch {
      alert('Tracking ID not found');
    }
  };

  const submitFeedback = async (id, rating, review) => {
    await axios.post(`${API}/grievances/${id}/feedback`, {
      rating,
      review,
      citizenEmail: user.email
    });

    setFeedbackItem(null);
    load();
  };

  return (
    <div className="dash">
      <Top title="Citizen Dashboard" setPage={setPage} />

      {submitted && <SuccessModal complaint={submitted} close={() => setSubmitted(null)} />}
      {feedbackItem && <FeedbackModal complaint={feedbackItem} close={() => setFeedbackItem(null)} submitFeedback={submitFeedback} />}

      <div className="header">
        <h1>Welcome, {user?.name || 'Citizen'}</h1>
        <p>Submit complaints, track status, and provide feedback after resolution.</p>
      </div>

      <div className="grid">
        <div className="panel">
          <div className="panelHead">
            <h2>Submit New Complaint</h2>
            <span>Urgent to Low</span>
          </div>

          <form onSubmit={submitComplaint}>
            <label>Department</label>
            <select value={form.department} onChange={e => setForm({ ...form, department: e.target.value })}>
              {DEPTS.map(d => <option key={d}>{d}</option>)}
            </select>

            <label>Priority</label>
            <select value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
              {PRIORITIES.map(p => <option key={p}>{p}</option>)}
            </select>

            <input value={form.phone} placeholder="Phone number for SMS updates" required onChange={e => setForm({ ...form, phone: e.target.value })} />
            <input value={form.subject} placeholder="Complaint subject" required onChange={e => setForm({ ...form, subject: e.target.value })} />
            <textarea value={form.description} placeholder="Describe the issue clearly" required onChange={e => setForm({ ...form, description: e.target.value })} />

            <button className="btn primary full">Submit Complaint</button>
          </form>
        </div>

        <div className="panel">
          <h2>Status Tracking</h2>
          <p className="muted">Enter your tracking ID to check the current complaint status.</p>

          <div className="track">
            <input placeholder="GRV-XXXXXXXX" onChange={e => setTracking(e.target.value)} />
            <button className="btn dark" onClick={trackComplaint}>Track</button>
          </div>

          {tracked && <Complaint item={tracked} feedback={setFeedbackItem} />}
        </div>
      </div>

      <div className="panel wide">
        <h2>My Complaints</h2>
        <p className="muted">Sorted by priority and latest submission.</p>

        {mine.length === 0 && <p className="muted">No complaints submitted yet.</p>}
        {mine.map(g => <Complaint key={g._id} item={g} feedback={setFeedbackItem} />)}
      </div>
    </div>
  );
}

function Officer({ user, setPage }) {
  const [list, setList] = useState([]);
  const [stats, setStats] = useState({});
  const [filter, setFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [search, setSearch] = useState('');

  const load = async () => {
    const res = await axios.get(`${API}/grievances/department/${user.department}`);
    setList(sortItems(res.data));

    const st = await axios.get(`${API}/grievances/public-stats`);
    setStats(st.data);
  };

  useEffect(() => { load(); }, []);

  const updateStatus = async (id, status) => {
    await axios.patch(`${API}/grievances/${id}/status`, {
      status,
      by: user.email,
      note: 'Updated by department officer'
    });

    load();
  };

  const visible = list.filter(x => {
    const matchesStatus = filter === 'All' || x.status === filter;
    const matchesPriority = priorityFilter === 'All' || x.priority === priorityFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      x.trackingId?.toLowerCase().includes(q) ||
      x.subject?.toLowerCase().includes(q) ||
      x.citizenEmail?.toLowerCase().includes(q);
    return matchesStatus && matchesPriority && matchesSearch;
  });

  return (
    <div className="dash">
      <Top title="Officer Dashboard" setPage={setPage} />

      <div className="header">
        <h1>Department Complaint Management</h1>
        <p>Review, update, audit and resolve complaints assigned to your department.</p>

        <div className="departmentBanner">
          <span>Active Department</span>
          <strong>{user?.department || 'Not assigned'}</strong>
        </div>
      </div>

      <div className="stats wideStats">
        <Card title="Total Complaints" value={stats.total || 0} />
        <Card title="Pending" value={stats.pending || 0} />
        <Card title="Resolved" value={stats.resolved || 0} />
        <Card title="Escalated" value={stats.escalated || 0} />
      </div>

      <div className="panel wide">
        <div className="toolbar">
          <div>
            <h2>Department Complaints</h2>
            <p className="muted">Search, filter and update complaints assigned to this department.</p>
          </div>
        </div>

        <div className="searchBox">
          <input placeholder="Search by tracking ID, subject or citizen email" value={search} onChange={e => setSearch(e.target.value)} />

          <select value={filter} onChange={e => setFilter(e.target.value)}>
            <option>All</option>
            {STATUSES.map(s => <option key={s}>{s}</option>)}
          </select>

          <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)}>
            <option>All</option>
            {PRIORITIES.map(p => <option key={p}>{p}</option>)}
          </select>
        </div>

        {visible.length === 0 && <p className="muted">No complaints found.</p>}

        {visible.map(g => (
          <div className="complaint" key={g._id}>
            <div className="complaintTop">
              <strong>{g.trackingId}</strong>
              <div>
                <span className={`priority ${g.priority}`}>{g.priority}</span>
                <span className={`status ${g.status.replaceAll(' ', '')}`}>{g.status}</span>
              </div>
            </div>

            <h3>{g.subject}</h3>
            <p>{g.description}</p>
            <p className="muted">Citizen: {g.citizenName} | {g.citizenEmail}</p>
            <p className="muted">Deadline: {g.slaDeadline ? new Date(g.slaDeadline).toLocaleString() : 'Not recorded'}</p>

            <div className="actions">
              <button className="btn light" onClick={() => updateStatus(g._id, 'Pending')}>Pending</button>
              <button className="btn light" onClick={() => updateStatus(g._id, 'In Progress')}>In Progress</button>
              <button className="btn green" onClick={() => updateStatus(g._id, 'Resolved')}>Resolved</button>
              <button className="btn red" onClick={() => updateStatus(g._id, 'Escalated')}>Escalated</button>
            </div>

            <details>
              <summary>Complaint Timeline</summary>
              <div className="timeline">
                {g.auditLog?.map((a, i) => (
                  <div className="timelineItem" key={i}>
                    <strong>{a.action}</strong>
                    <span>{a.by} — {validDate(a.at)}</span>
                  </div>
                ))}
              </div>
            </details>

            <details>
              <summary>Notifications and Alerts</summary>
              {g.notificationLog?.map((n, i) => (
                <p className="audit" key={i}>{n.type}: {n.message} — {validDate(n.at)}</p>
              ))}
            </details>

            {g.feedback?.rating && (
              <p className="feedback">Citizen Feedback: {g.feedback.rating}/5 — {g.feedback.review || 'No written review'}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function SuccessModal({ complaint, close }) {
  const downloadPDF = () => {
    const doc = new jsPDF();

    doc.setFillColor(21, 94, 239);
    doc.rect(0, 0, 210, 30, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont(undefined, 'bold');
    doc.text('GovResolve', 14, 13);

    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.text('Official Complaint Acknowledgement Report', 14, 22);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(16);
    doc.setFont(undefined, 'bold');
    doc.text('Complaint Submission Receipt', 14, 44);

    doc.setDrawColor(226, 232, 240);
    doc.line(14, 50, 196, 50);

    const rows = [
      ['Tracking ID', complaint.trackingId],
      ['Citizen Name', complaint.citizenName],
      ['Citizen Email', complaint.citizenEmail],
      ['Phone Number', complaint.citizenPhone || '-'],
      ['Department', complaint.department],
      ['Priority', complaint.priority],
      ['Status', complaint.status],
      ['Subject', complaint.subject],
      ['Submitted On', validDate(complaint.createdAt)],
      ['Resolution Deadline', validDate(complaint.slaDeadline)]
    ];

    let y = 63;

    rows.forEach(([label, value]) => {
      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      doc.setFont(undefined, 'bold');
      doc.text(label + ':', 14, y);

      doc.setTextColor(15, 23, 42);
      doc.setFont(undefined, 'normal');
      doc.text(String(value || '-'), 65, y);
      y += 9;
    });

    doc.setFont(undefined, 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text('Description:', 14, y + 5);

    doc.setFont(undefined, 'normal');
    doc.setTextColor(15, 23, 42);
    const desc = doc.splitTextToSize(complaint.description || '-', 170);
    doc.text(desc, 14, y + 14);

    y += 40;

    doc.setFillColor(248, 251, 255);
    doc.roundedRect(14, y, 182, 28, 3, 3, 'F');

    doc.setTextColor(21, 94, 239);
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text('Keep this Tracking ID for future status tracking.', 20, y + 11);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.text('This receipt confirms that the complaint has been registered successfully.', 20, y + 20);

    doc.setTextColor(100, 116, 139);
    doc.setFontSize(9);
    doc.text('Generated by GovResolve Public Grievance Management System', 14, 285);

    doc.save(`${complaint.trackingId}_Acknowledgement_Report.pdf`);
  };

  const copyTracking = () => {
    navigator.clipboard.writeText(complaint.trackingId);
    alert('Tracking ID copied.');
  };

  return (
    <div className="modal">
      <div className="modalBox">
        <div className="tick">✓</div>
        <h2>Complaint Submitted Successfully</h2>
        <p className="muted">Your complaint has been securely stored in the system.</p>

        <div className="trackingBox">
          <span>Tracking ID</span>
          <strong>{complaint.trackingId}</strong>
        </div>

        <button className="btn light" onClick={copyTracking}>Copy Tracking ID</button>
        <button className="btn light" onClick={downloadPDF}>Download PDF Report</button>
        <button className="btn primary" onClick={close}>Done</button>
      </div>
    </div>
  );
}

function FeedbackModal({ complaint, close, submitFeedback }) {
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState('');

  return (
    <div className="modal">
      <div className="feedbackModal">
        <button className="modalClose" onClick={close}>×</button>
        <div className="feedbackIcon">★</div>
        <h2>Rate Your Resolution</h2>
        <p className="muted">Your feedback helps improve department performance and service quality.</p>

        <div className="feedbackInfo">
          <strong>{complaint.trackingId}</strong>
          <span>{complaint.subject}</span>
        </div>

        <div className="starRow">
          {[1, 2, 3, 4, 5].map(num => (
            <button key={num} className={num <= rating ? 'star activeStar' : 'star'} onClick={() => setRating(num)}>
              ★
            </button>
          ))}
        </div>

        <textarea className="feedbackText" placeholder="Write your review..." value={review} onChange={e => setReview(e.target.value)} />

        <button className="btn primary full" onClick={() => submitFeedback(complaint._id, rating, review)}>
          Submit Feedback
        </button>
      </div>
    </div>
  );
}

function Top({ title, setPage }) {
  return (
    <div className="nav">
      <div className="logo">{title}</div>
      <button className="btn dark" onClick={() => setPage('home')}>Logout</button>
    </div>
  );
}

function Card({ title, value }) {
  return <div className="card"><h2>{value}</h2><p>{title}</p></div>;
}

function Feature({ n, title, text }) {
  return <div className="feature"><span>{n}</span><h3>{title}</h3><p>{text}</p></div>;
}

function Complaint({ item, feedback }) {
  return (
    <div className="complaint">
      <div className="complaintTop">
        <strong>{item.trackingId}</strong>
        <div>
          <span className={`priority ${item.priority}`}>{item.priority}</span>
          <span className={`status ${item.status.replaceAll(' ', '')}`}>{item.status}</span>
        </div>
      </div>

      <h3>{item.subject}</h3>
      <p>{item.description}</p>
      <p className="muted">Department: {item.department}</p>
      <p className="muted">Deadline: {validDate(item.slaDeadline)}</p>

      {item.status === 'Resolved' && !item.feedback?.rating && (
        <button className="btn primary" onClick={() => feedback(item)}>Give Feedback</button>
      )}

      {item.feedback?.rating && (
        <p className="feedback">Feedback: {item.feedback.rating}/5 — {item.feedback.review || 'No written review'}</p>
      )}
    </div>
  );
}

function validDate(value) {
  if (!value) return 'Not recorded';
  const d = new Date(value);
  if (isNaN(d.getTime())) return 'Not recorded';
  return d.toLocaleString();
}

function sortItems(items) {
  const order = { Urgent: 1, High: 2, Medium: 3, Low: 4 };
  return [...items].sort((a, b) => {
    const p = order[a.priority] - order[b.priority];
    if (p !== 0) return p;
    return new Date(b.createdAt) - new Date(a.createdAt);
  });
}

export default App;
