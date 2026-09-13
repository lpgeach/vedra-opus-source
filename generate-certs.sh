#!/bin/bash

# Generate self-signed SSL certificates for development HTTPS

CERT_DIR="backend/certs"

# Create certs directory if it doesn't exist
mkdir -p "$CERT_DIR"

# Generate private key
echo "Generating private key..."
openssl genrsa -out "$CERT_DIR/localhost-key.pem" 2048

# Generate certificate
echo "Generating certificate..."
openssl req -new -x509 -key "$CERT_DIR/localhost-key.pem" -out "$CERT_DIR/localhost.pem" -days 365 -subj "/CN=localhost"

echo "SSL certificates generated in $CERT_DIR/"
echo "Files created:"
echo "  - $CERT_DIR/localhost-key.pem (private key)"
echo "  - $CERT_DIR/localhost.pem (certificate)"
echo ""
echo "You can now run: npm run dev:https"
