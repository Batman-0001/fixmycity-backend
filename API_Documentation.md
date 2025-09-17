# SIH Backend API Documentation

## Overview

This is the backend API for the SIH Issue Reporting and Rewards System. It provides endpoints for user authentication, issue management, and a rewards system.

## Getting Started

### Prerequisites

- Node.js (v16 or higher)
- MongoDB
- Cloudinary account (for image uploads)

### Environment Variables

Create a `.env` file in the backend root:

```env
PORT=4000
MONGODB_URI=mongodb://localhost:27017/sih-backend
JWT_SECRET=your-super-secret-jwt-key
JWT_EXPIRES_IN=7d
CLOUDINARY_URL=cloudinary://api_key:api_secret@cloud_name
```

### Installation

```bash
npm install
npm run dev
```

## API Endpoints

### Health Check

- **GET** `/api/health` - Check API status and Cloudinary connectivity

### Authentication

- **POST** `/api/auth/signup` - Register new user
- **POST** `/api/auth/login` - Login user

### Issues

- **GET** `/api/issues` - List issues (with pagination and filters)
- **POST** `/api/issues` - Create new issue (requires auth, awards +10 points)
- **GET** `/api/issues/:id` - Get issue by ID
- **PATCH** `/api/issues/:id` - Update issue
- **POST** `/api/issues/:id/resolve` - Quick resolve issue (awards +5 points to reporter)
- **DELETE** `/api/issues/:id` - Delete issue
- **GET** `/api/issues/meta/stats` - Get issue statistics

### Rewards

- **GET** `/api/rewards/me` - Get current user's rewards data (requires auth)
- **GET** `/api/rewards/me/transactions` - Get user's reward transaction history (requires auth)

### Profile

- **GET** `/api/profile/me` - Get current user profile (requires auth)
- **PATCH** `/api/profile/me` - Update user profile (requires auth)

## Postman Collection

### Setup Instructions

1. **Import Collection**: Import `SIH_Backend_API.postman_collection.json` into Postman
2. **Import Environment**: Import `SIH_Backend_Environment.postman_environment.json`
3. **Set Environment**: Select "SIH Backend Environment" in Postman
4. **Update BASE_URL**: Change the `BASE_URL` variable if your server runs on a different port

### Testing Flow

#### 1. Health Check

- Run "Health Check" to verify the API is running
- Should return `{ "status": "ok", "cloudinary": true/false }`

#### 2. User Registration & Login

- Run "Signup" to create a test user
  - Auto-saves `USER_ID` to environment
- Run "Login" with the same credentials
  - Auto-saves `ACCESS_TOKEN` to environment for authenticated requests

#### 3. Issue Management

- Run "Create Issue" to test issue creation
  - Requires authentication (uses saved token)
  - Awards +10 points to the user
  - Auto-saves `ISSUE_ID` for subsequent operations
- Run "List Issues" to see all issues
- Run "Get Issue by ID" to see the created issue
- Run "Update Issue" to modify the issue
- Run "Resolve Issue (Quick)" to resolve the issue
  - Awards +5 points to the reporter

#### 4. Rewards System

- Run "Get My Rewards" to see:
  - Current points total
  - User rank
  - Top 5 leaderboard
  - Achievements earned
- Run "Get My Reward Transactions" to see point history

#### 5. Profile Management

- Run "Get My Profile" to see user details
- Run "Update Profile" to modify user information

## Rewards System

### Point Awards

- **+10 points** - Creating an issue
- **+5 points** - When your reported issue gets resolved
- **+20 points** - Weekly streak bonus (5+ reports in 7 days)

### Achievements

- **First Report** - Submit your first issue
- **Problem Solver** - Report 10+ issues
- **Community Hero** - Reach top 5 on leaderboard
- **City Champion** - Have 25+ resolved issues
- **Weekly Warrior** - 5+ reports this week

### Leaderboard

- Shows top 5 users by points
- Excludes admin accounts
- Updates in real-time

## Authentication

### Bearer Token

All protected endpoints require a Bearer token in the Authorization header:

```
Authorization: Bearer YOUR_ACCESS_TOKEN
```

The Postman collection automatically handles this using the `ACCESS_TOKEN` environment variable.

## File Uploads

### Issue Attachments

- Endpoint: `POST /api/issues`
- Field name: `files` (supports multiple files)
- Max files: 5 per issue
- Supported formats: Images (JPEG, PNG, WebP, etc.)
- Storage: Cloudinary (with automatic cleanup on deletion)

### Profile Avatar

- Endpoint: `PATCH /api/profile/me`
- Field name: `avatar`
- Single file upload
- Storage: Cloudinary

## Error Handling

### Standard Error Response

```json
{
  "error": "Error message",
  "code": "ERROR_CODE",
  "details": {}
}
```

### Common HTTP Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request (validation errors)
- `401` - Unauthorized (missing/invalid token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `500` - Internal Server Error

## Rate Limiting & Best Practices

1. **File Size**: Keep image uploads under 5MB for best performance
2. **Pagination**: Use `page` and `limit` parameters for large datasets
3. **Filtering**: Use query parameters to filter issues by status, urgency, or search text
4. **Authentication**: Always include Bearer token for protected endpoints
5. **Error Handling**: Check response status codes and handle errors gracefully

## Database Collections

### Users

- Stores user accounts, points, and authentication data
- Fields: fullName, phone, email, password, role, points, address, etc.

### Issues

- Stores reported issues with attachments and status
- Fields: title, description, status, urgency, location, coordinates, attachments, reporterUser

### RewardTransactions

- Immutable log of all point awards and deductions
- Fields: user, points, reason, meta, createdAt

## Development Notes

### Testing with Postman

1. Environment variables are automatically managed by the collection
2. Run requests in the suggested order for best results
3. The collection includes test scripts that save important IDs for chaining requests
4. File upload examples are included but disabled by default (enable and select files as needed)

### Troubleshooting

- **500 errors on file upload**: Check Cloudinary configuration
- **401 errors**: Ensure you've run login and the token is saved
- **400 validation errors**: Check request body format and required fields
- **Database errors**: Verify MongoDB connection

For additional support or questions, refer to the backend source code or contact the development team.
