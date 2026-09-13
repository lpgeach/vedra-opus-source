# Generate self-signed SSL certificates for development HTTPS

$certDir = "backend\certs"

# Create certs directory if it doesn't exist
if (-not (Test-Path $certDir)) {
    New-Item -ItemType Directory -Path $certDir -Force
}

# Generate private key and certificate using PowerShell
Write-Host "Generating SSL certificate for localhost..."

$cert = New-SelfSignedCertificate `
    -DnsName "localhost" `
    -CertStoreLocation "Cert:\CurrentUser\My" `
    -NotAfter (Get-Date).AddYears(1) `
    -KeyAlgorithm RSA `
    -KeyLength 2048 `
    -HashAlgorithm SHA256

# Export certificate to PEM format
$certPath = "Cert:\CurrentUser\My\$($cert.Thumbprint)"
Export-Certificate -Cert $certPath -FilePath "$certDir\localhost.cer" -Type CERT

# Convert to PEM format using openssl if available
if (Get-Command openssl -ErrorAction SilentlyContinue) {
    & openssl x509 -inform DER -in "$certDir\localhost.cer" -out "$certDir\localhost.pem" -outform PEM
    
    # Export private key
    $rsa = [System.Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($cert)
    $keyBytes = $rsa.ExportRSAPrivateKey()
    $keyPem = "-----BEGIN RSA PRIVATE KEY-----`n"
    $keyPem += [Convert]::ToBase64String($keyBytes) -replace '(.{64})', "`$1`n"
    $keyPem += "-----END RSA PRIVATE KEY-----"
    Set-Content -Path "$certDir\localhost-key.pem" -Value $keyPem
    
    Write-Host "SSL certificates generated in $certDir\"
    Write-Host "Files created:"
    Write-Host "  - $certDir\localhost-key.pem (private key)"
    Write-Host "  - $certDir\localhost.pem (certificate)"
} else {
    Write-Host "OpenSSL not found. Certificate exported as .cer format."
    Write-Host "Please convert to PEM format manually or install OpenSSL."
}

Write-Host ""
Write-Host "You can now run: npm run dev:https"
