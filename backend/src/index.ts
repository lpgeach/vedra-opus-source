import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import https from 'https';
import fs from 'fs';
import path from 'path';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;
const USE_HTTPS = process.env.HTTPS === 'true';

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
app.get('/api', (req, res) => {
  res.json({ message: 'Project Eloquent API' });
});

// Start server
if (USE_HTTPS) {
  // For development HTTPS, use self-signed certificates
  const certPath = path.join(process.cwd(), 'certs');
  const keyPath = path.join(certPath, 'localhost-key.pem');
  const certFilePath = path.join(certPath, 'localhost.pem');
  
  if (fs.existsSync(keyPath) && fs.existsSync(certFilePath)) {
    const privateKey = fs.readFileSync(keyPath, 'utf8');
    const certificate = fs.readFileSync(certFilePath, 'utf8');
    const credentials = { key: privateKey, cert: certificate };
    
    const httpsServer = https.createServer(credentials, app);
    httpsServer.listen(PORT, () => {
      console.log(`HTTPS Server running on https://localhost:${PORT}`);
    });
  } else {
    console.log('SSL certificates not found. Falling back to HTTP.');
    console.log(`To use HTTPS, create certs/ directory with localhost-key.pem and localhost.pem`);
    app.listen(PORT, () => {
      console.log(`HTTP Server running on http://localhost:${PORT}`);
    });
  }
} else {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

export default app;