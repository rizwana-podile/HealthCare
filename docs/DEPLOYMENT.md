# Deployment Guide — CarePulse HMS

## 1. Docker Compose Deployment (Recommended)
Ensure Docker Desktop / Docker Engine is running and `.env` is configured:
```powershell
docker compose up --build -d
```
- Frontend (Nginx): `http://localhost:8080`
- Backend API: `http://localhost:5000/api/health`
- MongoDB: `mongodb://localhost:27017/healthcare_hms`

To seed the containerized database:
```powershell
docker compose exec server node dist/scripts/seed.js
```

## 2. Production Checklist
- Replace `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` with 64-char cryptographically random secrets.
- Set `COOKIE_SECURE=true` behind HTTPS/TLS termination.
- Configure `CORS_ORIGIN` and `CLIENT_URL` to your exact production domain(s).
- Configure `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` for real email notifications.
- Configure `TELEMEDICINE_API_KEY` and `PAYMENT_GATEWAY_SECRET` if integrating managed external providers.
