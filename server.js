const express = require('express');
const path = require('path');
const cors = require('cors');
const nodemailer = require('nodemailer');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

const INVOLVEMENT_LABELS = {
  volunteer: 'Volunteer',
  pray: 'Prayer Network',
  partner: 'Partnership',
  advocate: 'Advocacy'
};

function createMailer() {
  const {
    SMTP_HOST,
    SMTP_PORT,
    SMTP_USER,
    SMTP_PASS,
    SMTP_SECURE
  } = process.env;

  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    return null;
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: SMTP_SECURE === 'true' || Number(SMTP_PORT) === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS
    }
  });
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidEmail(email = '') {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from the root directory
// This allows index.html to load its css, images, etc.
app.use(express.static(path.join(__dirname)));

// Basic API route for potential future use (e.g., handling forms)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Alabaster Jar Backend is running' });
});

// For any other route, serve the index.html (useful if we add frontend routing later, 
// but for now we just let the static server handle standard .html files)
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Example route for a contact/donation form submission
app.post('/api/submit-form', (req, res) => {
  const data = req.body;
  console.log('Received form submission:', data);
  // Here you would typically add logic to send an email, save to a database, etc.
  
  res.status(200).json({ 
    success: true, 
    message: 'Thank you for your submission!' 
  });
});

app.post('/api/involvement-form', async (req, res) => {
  const {
    firstName = '',
    lastName = '',
    email = '',
    phone = '',
    location = '',
    organization = '',
    interest = '',
    availability = '',
    skills = '',
    message = '',
    updates,
    remote
  } = req.body;

  const trimmedData = {
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    email: email.trim(),
    phone: phone.trim(),
    location: location.trim(),
    organization: organization.trim(),
    interest: interest.trim(),
    availability: availability.trim(),
    skills: skills.trim(),
    message: message.trim()
  };

  const selectedInterest = INVOLVEMENT_LABELS[trimmedData.interest];

  if (
    !trimmedData.firstName ||
    !trimmedData.lastName ||
    !trimmedData.email ||
    !trimmedData.location ||
    !trimmedData.availability ||
    !trimmedData.message ||
    !selectedInterest
  ) {
    return res.status(400).json({
      success: false,
      message: 'Please complete all required fields.'
    });
  }

  if (!isValidEmail(trimmedData.email)) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a valid email address.'
    });
  }

  const transporter = createMailer();

  if (!transporter) {
    return res.status(503).json({
      success: false,
      message: 'Email delivery is not configured yet on the server.'
    });
  }

  const recipient = process.env.MAIL_TO || 'samkurien@cees3.com';
  const submitterName = `${trimmedData.firstName} ${trimmedData.lastName}`.trim();
  const updatesValue = updates ? 'Yes' : 'No';
  const remoteValue = remote ? 'Yes' : 'No';

  const text = [
    'New Get Involved form submission',
    '',
    `Pathway: ${selectedInterest}`,
    `Name: ${submitterName}`,
    `Email: ${trimmedData.email}`,
    `Phone: ${trimmedData.phone || 'Not provided'}`,
    `Location: ${trimmedData.location}`,
    `Church / Organization: ${trimmedData.organization || 'Not provided'}`,
    `Availability: ${trimmedData.availability}`,
    `Open to updates: ${updatesValue}`,
    `Open to local and remote opportunities: ${remoteValue}`,
    '',
    'Skills / experience / resources:',
    trimmedData.skills || 'Not provided',
    '',
    'Message:',
    trimmedData.message
  ].join('\n');

  const html = `
    <div style="font-family: Georgia, serif; color: #2c2c2c; line-height: 1.7;">
      <h2 style="margin-bottom: 0.5rem; color: #1e4a4d;">New Get Involved Form Submission</h2>
      <p style="margin-top: 0; color: #6b6b6b;">A new interest form was submitted from the website.</p>
      <table style="width: 100%; border-collapse: collapse; margin: 1.25rem 0;">
        <tbody>
          <tr><td style="padding: 0.45rem 0; font-weight: bold; width: 220px;">Pathway</td><td>${escapeHtml(selectedInterest)}</td></tr>
          <tr><td style="padding: 0.45rem 0; font-weight: bold;">Name</td><td>${escapeHtml(submitterName)}</td></tr>
          <tr><td style="padding: 0.45rem 0; font-weight: bold;">Email</td><td>${escapeHtml(trimmedData.email)}</td></tr>
          <tr><td style="padding: 0.45rem 0; font-weight: bold;">Phone</td><td>${escapeHtml(trimmedData.phone || 'Not provided')}</td></tr>
          <tr><td style="padding: 0.45rem 0; font-weight: bold;">Location</td><td>${escapeHtml(trimmedData.location)}</td></tr>
          <tr><td style="padding: 0.45rem 0; font-weight: bold;">Church / Organization</td><td>${escapeHtml(trimmedData.organization || 'Not provided')}</td></tr>
          <tr><td style="padding: 0.45rem 0; font-weight: bold;">Availability</td><td>${escapeHtml(trimmedData.availability)}</td></tr>
          <tr><td style="padding: 0.45rem 0; font-weight: bold;">Wants updates</td><td>${escapeHtml(updatesValue)}</td></tr>
          <tr><td style="padding: 0.45rem 0; font-weight: bold;">Open to remote</td><td>${escapeHtml(remoteValue)}</td></tr>
        </tbody>
      </table>
      <div style="margin: 1rem 0; padding: 1rem 1.1rem; background: #f5ede4; border-radius: 14px;">
        <h3 style="margin-top: 0; color: #1e4a4d;">Skills / experience / resources</h3>
        <p style="margin-bottom: 0;">${escapeHtml(trimmedData.skills || 'Not provided').replace(/\n/g, '<br>')}</p>
      </div>
      <div style="margin: 1rem 0; padding: 1rem 1.1rem; background: #fff8ef; border-radius: 14px; border: 1px solid rgba(212, 165, 116, 0.4);">
        <h3 style="margin-top: 0; color: #1e4a4d;">Message</h3>
        <p style="margin-bottom: 0;">${escapeHtml(trimmedData.message).replace(/\n/g, '<br>')}</p>
      </div>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"The Alabaster Jar Website" <${process.env.SMTP_USER}>`,
      to: recipient,
      replyTo: trimmedData.email,
      subject: `[Get Involved] ${selectedInterest} - ${submitterName}`,
      text,
      html
    });

    return res.status(200).json({
      success: true,
      message: 'Your interest form has been received.'
    });
  } catch (error) {
    console.error('Email delivery failed:', error);

    return res.status(500).json({
      success: false,
      message: 'We could not send your form right now. Please try again shortly.'
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
