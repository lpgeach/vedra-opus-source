# SSL Certificates for Development HTTPS

This directory should contain SSL certificates for local development with HTTPS.

## Quick Setup

Run this command from the project root to generate self-signed certificates:

```bash
npm run generate:certs
```

Or manually create them using OpenSSL:

```bash
# Create the certs directory
mkdir certs

# Generate private key
openssl genrsa -out localhost-key.pem 2048

# Generate certificate
openssl req -new -x509 -key localhost-key.pem -out localhost.pem -days 365 -subj "/CN=localhost"
```

## Files Needed

- `localhost-key.pem` - Private key
- `localhost.pem` - Certificate

## Why HTTPS?

Some browser features require HTTPS:
- Service Workers
- Web Bluetooth API
- Web USB API
- Clipboard API (in some browsers)
- Camera/Microphone access

## Security Note

These certificates are self-signed and will show a browser warning. This is expected for development only.

For production, use proper certificates from a Certificate Authority (Let's Encrypt, etc.).
