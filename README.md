# SIH25031 Backend

Simple Express + TypeScript + MongoDB backend for Issue reporting, used by both Admin and Frontend apps.

## Quick start

1. Create a `.env` file in this directory:

```
PORT=4000
MONGODB_URI=<your mongodb uri>
UPLOAD_DIR=uploads
```

2. Install and run in dev mode.

3. Endpoints:

- GET /api/health
- GET /api/issues?q=&status=&urgency=&page=&limit=
- GET /api/issues/:id
- POST /api/issues (multipart/form-data)
  - fields: `title` (string, required), `description`, `urgency`, `location`, `coordinates` (JSON), `reporter` (JSON)
  - files: `files` (up to 5)
- PATCH /api/issues/:id (multipart/form-data) – same fields as POST, all optional; files append to attachments

Uploads are served from `/uploads/<filename>`.

## Notes

- Add auth later (JWT, roles) if needed.
- Validation uses `zod`.
- Mongoose model stored in collection `issues`.
