const express = require('express');
const dotenv = require('dotenv');
const morgan = require('morgan');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const connectDB = require('./config/db');
const errorHandler = require('./middleware/error');

// Load environment variables
dotenv.config();

// Connect to MongoDB Database
connectDB();

const app = express();

// --- SECURITY MIDDLEWARES ---
// Set security HTTP headers (adjust content security policy to allow Chart.js and CDNs)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        imgSrc: ["'self'", "data:", "https://images.unsplash.com"],
        connectSrc: ["'self'"]
      }
    }
  })
);

// Enable Cross-Origin Resource Sharing (CORS)
app.use(cors());

// Parse incoming JSON body payloads
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// --- REQUEST LOGGING ---
if (process.env.NODE_ENV === 'development' || !process.env.NODE_ENV) {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// --- RATE LIMITING ---
// Restrict requests to protect backend resources from brute force / DOS
const limiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes window
  max: 200, // Limit each IP to 200 requests per windowMs
  message: {
    success: false,
    error: 'Too many requests from this IP. Please try again after 10 minutes.'
  },
  standardHeaders: true,
  legacyHeaders: false
});
app.use('/api/', limiter);

// --- MOUNT API ROUTES ---
app.use('/api/auth', require('./routes/auth'));
app.use('/api/feedback', require('./routes/feedback'));

// --- SERVE PREMIUM SPA FRONTEND ---
// Serve raw assets from public folder
app.use(express.static(path.join(__dirname, 'public')));

// Server health-check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'FeedBackFlow API Gateway is operational',
    timestamp: new Date()
  });
});

// Catch-all route to serve the Single Page Application (SPA) index file
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// --- GLOBAL ERROR MIDDLEWARE ---
// Intercept all routes and database exceptions
app.use(errorHandler);

// --- SERVER PORT LAUNCH ---
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(`\n\x1b[36m==================================================\x1b[0m`);
  console.log(`\x1b[35m       FeedBackFlow - Feedback Tracker Server      \x1b[0m`);
  console.log(`\x1b[36m==================================================\x1b[0m`);
  console.log(`\x1b[32m[Server Ready] Running in \x1b[1m${process.env.NODE_ENV || 'development'}\x1b[22m mode on port \x1b[1m${PORT}\x1b[22m\x1b[0m`);
  console.log(`\x1b[34m[Local URL]    http://localhost:${PORT}\x1b[0m`);
  console.log(`\x1b[36m==================================================\x1b[0m\n`);
});

// Handle unhandled promise rejections (e.g. database connect failures outside catch blocks)
process.on('unhandledRejection', (err, promise) => {
  console.error(`\x1b[31m[Unhandled Rejection Failure] Error:\x1b[0m ${err.message}`);
  // Let the developer see details before exiting in production
  if (process.env.NODE_ENV === 'production') {
    server.close(() => process.exit(1));
  }
});
