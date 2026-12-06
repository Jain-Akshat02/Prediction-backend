# Prediction Backend — API Documentation

> Base URL: `http://localhost:5000/api`  
> **Database:** MongoDB (connected via `MONGODB_URI` in `.env`)


## Authentication

Most endpoints require a **Bearer token** obtained via a login endpoint.

| Header           | Value                      |
|------------------|----------------------------|
| `Authorization`  | `Bearer <jwt_token>`       |

**Token Roles:**

| Role    | Description                                      |
|---------|--------------------------------------------------|
| `user`  | Regular end-user; can run predictions            |
| `team`  | Team member; can view all users and activity     |
| `admin` | Super admin; full access, can approve/reject users |

Tokens expire in 1 hour.

---

## 1. Auth Routes — `/api/auth`

1.1 Register a User
`POST /api/auth/register`  
`POST /api/auth/register/user`

Submits a **user** registration request for admin approval. Account starts with `pending` status; no login is possible until approved.

**Request Body (JSON):**

| Field            | Type   | Required | Description                          |
|------------------|--------|----------|--------------------------------------|
| `name`           | string | ✅       | Full name                            |
| `email`          | string | ✅       | Email address                        |
| `password`       | string | ✅       | Min 6 characters                     |
| `contactNumber`  | string | ❌       | Phone number                         |
| `sector`         | string | ❌       | `"Govt"` or `"Private"`              |
| `departmentName` | string | ❌       | Department name                      |
| `institutionName`| string | ❌       | Institution or organization name     |

**Success Response `201`:**
```json
{
  "message": "Registration submitted. An administrator must approve your account before you can sign in.",
  "accountStatus": "pending",
  "role": "user",
  "emailSentToAdmin": true
}
```

**Error Responses:**
- `400` — Missing fields, weak password, or invalid sector
- `409` — A pending registration for this email already exists
- `500` — Server error

---

### 1.2 Register a Team Member
`POST /api/auth/register/team`

Same as user registration but creates a `team`-role account. An admin approval email is sent.
---

### 1.3 Approve Registration (Email Link)
`GET /api/auth/approve-registration/:token`

Admin-only link sent in the registration review email. Approves the pending account. Returns an HTML confirmation page.

**URL Params:**

| Param   | Description                          |
|---------|--------------------------------------|
| `token` | One-time plaintext token (48h TTL)   |
### IMPORTANT

### HOW TO SET SMTP PASSWORD
1) SO LOGIN WITH THE GMAIL ACCOUNT YOU WANT TO SET 
2) AND THEN GO TO GOOGLE ACCOUNT SECURITY PAGE
3) ENABLE 2 STEP VERIFICATION
4) SELECT APP PASSWORDS
5) MENTION APP NAME
6) GOOGLE WILL GENERATE A 16 WORDS PASSWORD PUT IT IN .env file

**Responses:**
- `200` — HTML page confirming approval
- `400` — Invalid/expired token or account already processed

---

### 1.4 Reject Registration (Email Link)
`GET /api/auth/reject-registration/:token`

Admin-only link sent in the registration review email. Rejects the pending account. Returns an HTML confirmation page.

**URL Params:** Same as [1.3](#13-approve-registration-email-link)

---

### 1.5 Login
`POST /api/auth/login`

Logs in any valid user regardless of role (user, team, or admin).

**Request Body (JSON):**

| Field      | Type   | Required |
|------------|--------|----------|
| `email`    | string | ✅       |
| `password` | string | ✅       |

**Success Response `200`:**
```json
{
  "token": "<jwt_token>",
  "role": "user",
  "isAdmin": false,
  "name": "John Doe",
  "message": "Login successful"
}
```

**Error Responses:**
- `400` — Invalid credentials or missing fields
- `403` — Account is pending or rejected

---

### 1.6 Login — Role-Specific Portals

| Endpoint                  | Allowed Role |
|---------------------------|--------------|
| `POST /api/auth/login/user`  | `user`    |
| `POST /api/auth/login/team`  | `team`    |
| `POST /api/auth/login/admin` | `admin`   |

Returns a `403` if the account's role doesn't match the portal endpoint. Request/response format identical to [1.5](#15-login).

---

## 2. Users Routes — `/api/users`

> All endpoints below require a valid Bearer token. Admin-only routes require the `admin` role; Team routes accept both `team` and `admin`.

### 2.1 List All Users
`GET /api/users`  
🔒 **Requires:** `team` or `admin`

Returns all registered users (excluding sensitive fields like password and approval tokens).

**Success Response `200`:** Array of user objects with a computed `role` field.

---

### 2.2 List Pending Registrations
`GET /api/users/registrations/pending`  
🔒 **Requires:** `admin`

Returns all accounts waiting for admin approval, sorted newest-first.

**Success Response `200`:** Array of pending user objects.

---

### 2.3 Approve a Pending Registration (by ID)
`PUT /api/users/registrations/:id/approve`  
🔒 **Requires:** `admin`

Approves a specific user's registration by their MongoDB `_id`.

**URL Params:**

| Param | Description       |
|-------|-------------------|
| `id`  | MongoDB user `_id`|

**Success Response `200`:**
```json
{
  "message": "User approved successfully",
  "user": { "_id": "...", "name": "...", "email": "...", "role": "user", "accountStatus": "approved" }
}
```

**Error Responses:**
- `400` — Registration already processed
- `404` — User not found

---

### 2.4 Reject a Pending Registration (by ID)
`PUT /api/users/registrations/:id/reject`  
🔒 **Requires:** `admin`

Rejects a specific user's registration by their MongoDB `_id`.

**URL Params:** Same as [2.3](#23-approve-a-pending-registration-by-id)

**Success Response `200`:**
```json
{
  "message": "User rejected",
  "user": { "_id": "...", "name": "...", "email": "...", "role": "user", "accountStatus": "rejected" }
}
```

---

### 2.5 Get All User Activity (Search History)
`GET /api/users/activity`  
🔒 **Requires:** `team` or `admin`

Returns recent prediction/search activity across all users. Can be filtered by user.

**Query Params:**

| Param    | Type   | Description                                                |
|----------|--------|------------------------------------------------------------|
| `limit`  | number | Max records to return (1–100, default `50`)                |
| `userId` | string | Filter activity to a specific user's MongoDB `_id`         |

**Success Response `200`:** Array of search history entries with populated `user` details.

---

### 2.6 Get Activity for a Specific User
`GET /api/users/:id/activity`  
🔒 **Requires:** `team` or `admin`

Returns the search/prediction history of a specific user with their profile details.

**URL Params:**

| Param | Description        |
|-------|--------------------|
| `id`  | MongoDB user `_id` |

**Query Params:**

| Param   | Type   | Description                               |
|---------|--------|-------------------------------------------|
| `limit` | number | Max records to return (1–100, default `50`)|

**Success Response `200`:**
```json
{
  "user": { "_id": "...", "name": "...", "email": "...", "role": "user" },
  "activity": [ ... ]
}
```

---

### 2.7 Delete a Team Member
`DELETE /api/users/teams/:id`  
`DELETE /api/users/admins/:id` *(compatibility alias)*  
🔒 **Requires:** `admin`

Deletes a `team`-role account and removes all their associated search history.

**URL Params:**

| Param | Description             |
|-------|-------------------------|
| `id`  | MongoDB `_id` of team   |

**Success Response `200`:**
```json
{ "message": "Team removed" }
```

**Error Responses:**
- `404` — Team member not found

---

### 2.8 Delete a Regular User
`DELETE /api/users/:id`  
🔒 **Requires:** `admin`

Deletes a `user`-role account and removes their associated search history.

**URL Params:**

| Param | Description             |
|-------|-------------------------|
| `id`  | MongoDB `_id` of user   |

**Success Response `200`:**
```json
{ "message": "User removed" }
```

**Error Responses:**
- `404` — User not found

---

## 3. Prediction Routes — `/api/predict`

> All endpoints require a valid Bearer token (`authenticate` middleware).

### 3.1 Point Prediction
`POST /api/predict`  
🔒 **Requires:** Authenticated user (any role)

Fetches live weather data for a geographic point, runs the wildfire risk ML model, records the query in the user's search history (upserted), and returns the full prediction.

**Request Body (JSON):**

| Field       | Type   | Required | Description                       |
|-------------|--------|----------|-----------------------------------|
| `latitude`  | number | ✅       | Latitude (-90 to 90)              |
| `longitude` | number | ✅       | Longitude (-180 to 180)           |

**Success Response `200`:**
```json
{
  "success": true,
  "data": {
    "latitude": 21.5,
    "longitude": 79.0,
    "weather": { ... },
    "modelInput": { ... },
    "prediction": { ... }
  }
}
```

**Error Responses:**
- `400` — Missing or invalid coordinates
- `500` — Internal error (weather fetch or ML model failure)

---

### 3.2 Polygon Prediction
`POST /api/predict/polygon`  
🔒 **Requires:** Authenticated user (any role)

Accepts a polygon (≥ 3 vertices), divides it into a grid of points, fetches live weather at the polygon centroid, and runs the wildfire risk model at each grid point. Saves the query to search history.

**Request Body (JSON):**

| Field           | Type          | Required | Description                                                  |
|-----------------|---------------|----------|--------------------------------------------------------------|
| `coordinates`   | `[[lat, lon], ...]` | ✅ | Array of `[latitude, longitude]` pairs (min 3)         |
| `grid_spacing`  | number        | ❌       | Grid spacing in degrees (default `0.5`)                      |

**Success Response `200`:**
```json
{
  "success": true,
  "data": {
    "centroid": { "lat": 21.5, "lon": 79.0 },
    "weather_used": { "temp": 30, "humidity": 0.6, "wind": 15, "rainfall": 0 },
    "grid_results": [ ... ],
    "summary": { "overall_classification": "High Risk", ... }
  }
}
```

**Error Responses:**
- `400` — Missing/invalid coordinates array or individual coordinate pair
- `500` — Internal error

---

## 4. Saved Areas Routes — `/api/saved-areas`

> All endpoints require a valid Bearer token. Users only access their own saved areas.

### 4.1 List All Saved Areas
`GET /api/saved-areas`  
🔒 **Requires:** Authenticated user

Returns all prediction areas saved by the currently authenticated user, sorted by save date (newest first).

**Success Response `200`:**
```json
{
  "success": true,
  "data": [ { "_id": "...", "title": "...", "type": "polygon", "summary": { ... }, ... } ]
}
```

---

### 4.2 Get a Specific Saved Area
`GET /api/saved-areas/:id`  
🔒 **Requires:** Authenticated user

Returns a single saved area by its ID, scoped to the current user.

**URL Params:**

| Param | Description              |
|-------|--------------------------|
| `id`  | MongoDB `_id` of the saved area |

**Error Responses:**
- `404` — Saved area not found (or belonging to another user)

---

### 4.3 Save a New Prediction Area
`POST /api/saved-areas`  
🔒 **Requires:** Authenticated user

Saves a point or polygon prediction result for future reference. Auto-generates a title if one is not provided.

**Request Body (JSON):**

| Field                | Type     | Required | Description                                 |
|----------------------|----------|----------|---------------------------------------------|
| `title`              | string   | ❌       | Custom label (auto-generated if omitted)    |
| `type`               | string   | ❌       | `"point"` or `"polygon"` (inferred from `predictionData` if omitted) |
| `latitude`           | number   | ❌       | Point latitude (or polygon centroid)        |
| `longitude`          | number   | ❌       | Point longitude (or polygon centroid)       |
| `polygonCoordinates` | array    | ❌       | Array of `[lat, lon]` pairs for polygon     |
| `label`              | string   | ❌       | Human-readable place name                  |
| `summary`            | object   | ❌       | Prediction summary object                  |
| `predictionData`     | object   | ❌       | Full prediction response object (auto-detected) |
| `notes`              | string   | ❌       | Additional notes                            |

**Success Response `201`:**
```json
{
  "success": true,
  "message": "Prediction area saved successfully",
  "data": { "_id": "...", "title": "Saved Polygon Area (High Risk)", ... }
}
```

---

### 4.4 Update a Saved Area
`PATCH /api/saved-areas/:id`  
🔒 **Requires:** Authenticated user

Updates only the `title` and/or `notes` of an existing saved area owned by the current user.

**URL Params:**

| Param | Description                      |
|-------|----------------------------------|
| `id`  | MongoDB `_id` of the saved area  |

**Request Body (JSON):**

| Field   | Type   | Description               |
|---------|--------|---------------------------|
| `title` | string | New title for the area    |
| `notes` | string | Updated notes             |

**Success Response `200`:**
```json
{
  "success": true,
  "message": "Saved area updated successfully",
  "data": { ... }
}
```

**Error Responses:**
- `404` — Saved area not found

---

### 4.5 Delete a Saved Area
`DELETE /api/saved-areas/:id`  
🔒 **Requires:** Authenticated user

Permanently deletes a saved area owned by the current user.

**URL Params:**

| Param | Description                     |
|-------|---------------------------------|
| `id`  | MongoDB `_id` of the saved area |

**Success Response `200`:**
```json
{
  "success": true,
  "message": "Saved area deleted successfully"
}
```

**Error Responses:**
- `404` — Saved area not found

---

## 5. Search History Routes — `/api/search-history`

> All endpoints require a valid Bearer token. History is always scoped to the authenticated user.

### 5.1 Get Search History
`GET /api/search-history`  
🔒 **Requires:** Authenticated user

Returns the authenticated user's prediction search history, sorted by most recent first.

**Query Params:**

| Param   | Type   | Description                             |
|---------|--------|-----------------------------------------|
| `limit` | number | Max records to return (1–100, default `20`) |

**Success Response `200`:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "...",
      "type": "point",
      "latitude": 21.5,
      "longitude": 79.0,
      "label": "Nagpur",
      "summary": { ... },
      "searchedAt": "2024-10-16T10:00:00Z"
    }
  ]
}
```

---

### 5.2 Clear All Search History
`DELETE /api/search-history`  
🔒 **Requires:** Authenticated user

Deletes **all** search history entries for the current user.

**Success Response `200`:**
```json
{
  "success": true,
  "message": "Search history cleared"
}
```

---

### 5.3 Delete a Single Search History Entry
`DELETE /api/search-history/:id`  
🔒 **Requires:** Authenticated user

Deletes one specific search history record owned by the current user.

**URL Params:**

| Param | Description                           |
|-------|---------------------------------------|
| `id`  | MongoDB `_id` of the history entry    |

**Success Response `200`:**
```json
{
  "success": true,
  "message": "Search history entry deleted"
}
```

**Error Responses:**
- `404` — History entry not found (or belonging to another user)

---

## Quick Reference — All API Endpoints

| Method   | Endpoint                                       | Auth Required     | Description                                  |
|----------|------------------------------------------------|-------------------|----------------------------------------------|
| `POST`   | `/api/auth/register`                           | None              | Register as a regular user                   |
| `POST`   | `/api/auth/register/user`                      | None              | Register as a regular user (explicit)        |
| `POST`   | `/api/auth/register/team`                      | None              | Register as a team member                    |
| `GET`    | `/api/auth/approve-registration/:token`        | None (email link) | Approve a pending registration               |
| `GET`    | `/api/auth/reject-registration/:token`         | None (email link) | Reject a pending registration                |
| `POST`   | `/api/auth/login`                              | None              | Login (any role)                             |
| `POST`   | `/api/auth/login/user`                         | None              | Login for users only                         |
| `POST`   | `/api/auth/login/team`                         | None              | Login for team members only                  |
| `POST`   | `/api/auth/login/admin`                        | None              | Login for admins only                        |
| `GET`    | `/api/users`                                   | Team / Admin      | List all users                               |
| `GET`    | `/api/users/registrations/pending`             | Admin             | List pending registrations                   |
| `PUT`    | `/api/users/registrations/:id/approve`         | Admin             | Approve a registration by ID                 |
| `PUT`    | `/api/users/registrations/:id/reject`          | Admin             | Reject a registration by ID                  |
| `GET`    | `/api/users/activity`                          | Team / Admin      | Get all user activity (search history)       |
| `GET`    | `/api/users/:id/activity`                      | Team / Admin      | Get a specific user's activity               |
| `DELETE` | `/api/users/teams/:id`                         | Admin             | Delete a team member                         |
| `DELETE` | `/api/users/admins/:id`                        | Admin             | Delete a team member (compatibility alias)   |
| `DELETE` | `/api/users/:id`                               | Admin             | Delete a regular user                        |
| `POST`   | `/api/predict`                                 | Authenticated     | Point-based wildfire prediction              |
| `POST`   | `/api/predict/polygon`                         | Authenticated     | Polygon-based wildfire prediction (grid)     |
| `GET`    | `/api/saved-areas`                             | Authenticated     | List all saved areas for current user        |
| `GET`    | `/api/saved-areas/:id`                         | Authenticated     | Get a specific saved area                    |
| `POST`   | `/api/saved-areas`                             | Authenticated     | Save a new prediction area                   |
| `PATCH`  | `/api/saved-areas/:id`                         | Authenticated     | Update title/notes of a saved area           |
| `DELETE` | `/api/saved-areas/:id`                         | Authenticated     | Delete a saved area                          |
| `GET`    | `/api/search-history`                          | Authenticated     | Get current user's search history            |
| `DELETE` | `/api/search-history`                          | Authenticated     | Clear all current user's search history      |
| `DELETE` | `/api/search-history/:id`                      | Authenticated     | Delete a single search history entry         |
