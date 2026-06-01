# PRACTICAL LAB ASSIGNMENT FILE
## Course Name: Web Application Development (Practical-IV)
## Project Title: FeedBackFlow - Interactive Feedback Tracker System

---

### 1. Objective
The primary objective of this project is to develop and deploy **FeedBackFlow**, a production-grade, secure, and highly interactive **Feedback Tracker Web Application** using the **Node.js, Express, and MongoDB** technology stack. 

The application facilitates a robust communication channel between product engineering teams and customers by:
- Allowing users to securely register, authenticate, and submit product suggestions or reports.
- Equipping administrators with a dedicated panel to review tickets, modify status categories in real-time, and post official responses.
- Providing visual analytical statistics via clean dashboard tracking graphs (Chart.js) showing ratings breakdowns and workflow statuses.
- Ensuring enterprise security through custom rate limiters, HTTP security headers, and strict authentication middlewares.

---

### 2. Tools & Technologies
- **Backend API Gateway**: Node.js, Express.js framework
- **Database Engine**: MongoDB (Mongoose Object Relational Mapper)
- **Authentication Standard**: JSON Web Token (JWT) with bcryptjs password encryption
- **Frontend Layer**: Vanilla HTML5, CSS3 Custom Variables (Design System), FontAwesome Icon Libraries
- **Visual Analytics**: Chart.js v4 (Canvas charting engine)
- **Security Middlewares**: Express Rate Limit (DOS mitigation), Helmet (HTTP headers securement), Cors (Cross-Origin controls)
- **API Testing Workspace**: Postman
- **Production Host Platform**: Render / Heroku

---

### 3. System Architecture
FeedBackFlow follows the classic **Model-View-Controller (MVC)** structural pattern tailored for modern Single Page Applications (SPAs):

```
       +-------------------------------------------------------------+
       |                  CLIENT - Premium SPA Frontend              |
       |  (HTML5 Shell, Custom CSS Variables & Chart.js Analytics)   |
       +------------------------------+------------------------------+
                                      |
                                      | HTTP requests (AJAX Fetch)
                                      | Authorization Bearer Token
                                      v
       +-------------------------------------------------------------+
       |                 EXPRESS.JS API ROUTERS & GATEWAY            |
       |  (Cross-Origin CORS, Helmet Security, Morgan Logger, Rates) |
       +------------------------------+------------------------------+
                                      |
                                      | Custom Interceptor Pipeline
                                      v
       +-------------------------------------------------------------+
       |                    MIDDLEWARE LAYERS                        |
       |  (1. JWT Auth Guard | 2. Input Validator | 3. Error Handler)|
       +------------------------------+------------------------------+
                                      |
                                      | DB Queries & Model Binds
                                      v
       +-------------------------------+-----------------------------+
       |                    MONGOOSE DATABASE MODELS                 |
       |  (A. User Auth Model (bcrypt) | B. Feedback CRUD Model)     |
       +-------------------------------+-----------------------------+
```

---

### 4. Project Folder Structure
The workspace is organized into a modular, clean architectural tree keeping concerns isolated:

```
feedback-tracker/
├── config/
│   └── db.js                        # Mongoose MongoDB connection initializer
├── middleware/
│   ├── auth.js                      # JWT Verification & Role Authorization gates
│   ├── error.js                     # Global centralized JSON error interceptor
│   └── validator.js                 # Registration, login, & feedback input schemas
├── models/
│   ├── User.js                      # User Schema model (including pre-save bcrypt)
│   └── Feedback.js                  # Feedback Schema model (timestamps and user refs)
├── public/                          # SPA Frontend Static Assets (Served by Express)
│   ├── css/
│   │   └── styles.css               # Cohesive dark-theme CSS & animations
│   ├── js/
│   │   ├── app.js                   # Client controller state & dynamic fetch logic
│   │   └── charts.js                # Chart.js visualization renderer
│   └── index.html                   # Premium Single Page HTML5 workspace layout
├── routes/
│   ├── auth.js                      # User Login, Register, & profile endpoints
│   └── feedback.js                  # Feedback CRUD, Filters, & analytics aggregates
├── .env                             # Local configuration file (ignored in Git)
├── .env.example                     # Environment setup template
├── Feedback_Tracker.postman_collection.json  # Importable Postman workspace APIs
├── package.json                     # Dependency manifests & NPM scripts
├── PRACTICAL_FILE.md                # Completed college laboratory manual
└── server.js                        # Primary server entrypoint and route setups
```

---

### 5. Database Schema
FeedBackFlow leverages Mongoose Schemas to map structured objects to MongoDB Atlas Collections:

#### A. User Collection Schema
```javascript
const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true },
  email:    { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true, select: false },
  role:     { type: String, enum: ['user', 'admin'], default: 'user' },
  createdAt:{ type: Date,   default: Date.now }
});
```

#### B. Feedback Collection Schema
```javascript
const FeedbackSchema = new mongoose.Schema({
  user:          { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title:         { type: String, required: true, trim: true, maxlength: 100 },
  description:   { type: String, required: true, maxlength: 1000 },
  category:      { type: String, required: true, enum: ['bug', 'feature_request', 'improvement', 'other'] },
  rating:        { type: Number, required: true, min: 1, max: 5 },
  status:        { type: String, enum: ['pending', 'under_review', 'planned', 'in_progress', 'resolved'], default: 'pending' },
  adminResponse: { type: String, trim: true, maxlength: 500 }
}, { timestamps: true });
```

---

### 6. API Endpoints
The following RESTful endpoints manage the backend communications:

#### Authentication Gateway
- `POST /api/auth/register` : Public registration to create new user accounts.
- `POST /api/auth/login`    : Public login verification returning JWT session keys.
- `GET  /api/auth/me`       : Private profile details fetch (Protected).

#### Feedback CRUD Board
- `POST   /api/feedback`       : Submit a new feedback ticket (Protected).
- `GET    /api/feedback`       : Get all feedbacks. Admin gets all; standard users get their own. Supports category/status filtering, search, and sorting (Protected).
- `GET    /api/feedback/stats` : Returns mathematical analytics (averages, statuses, categories counts) for charts (Protected).
- `GET    /api/feedback/:id`   : Read a single feedback detail card (Protected).
- `PUT    /api/feedback/:id`   : Edit feedback details. Standard users can edit if pending; admins edit status & response comments (Protected).
- `DELETE /api/feedback/:id`   : Deletes a feedback entry from the database (Protected).

---

### 7. Authentication Method
The project utilizes **JSON Web Tokens (JWT)** for session control:
1. **Password Hashing**: User passwords are encrypted using `bcryptjs` with a cost factor of `10` rounds before writing to MongoDB. Plain-text passwords are never stored.
2. **Token Generation**: Upon successful register or login, the server builds a JWT signed with a private secret (`JWT_SECRET`) containing the User's ID and sets a 30-day expiration.
3. **Guard Validation**: Protected API routes call the custom `protect` middleware. The handler parses the HTTP `Authorization` request header (`Bearer <token>`), decodes the JWT signature, pulls the matching user from MongoDB, and attaches it to the routing parameter `req.user`.

---

### 8. Error Handling Approach
FeedBackFlow implements centralized, structured error handlers:
- **Express Try-Catch Wrappers**: Endpoint routes wrap all logic in standard `try-catch` structures, calling `next(error)` in case of failures.
- **Unified Global Handler Middleware**: Intercepts operational errors and outputs consistent structured JSON.
  - *Mongoose Validation*: Returns list of failing fields with status code `400`.
  - *Duplicate Keys (Code 11000)*: Catches conflicts on unique fields (email/username) and notifies user.
  - *JWT Exceptions*: Formats expired signatures and incorrect tokens to `401 Unauthorized`.
  - *Resource Casts*: Formats incorrect MongoDB ObjectIds (CastError) to `404 Not Found`.

---

### 9. Deployment Details
- **Platform**: Render (Web Service Hosting)
- **Deployment Strategy**:
  1. Initialize local Git repository, commit files, and push to a remote GitHub repository.
  2. Create a free Render Web Service linked directly to the GitHub repository.
  3. Specify **Build Command**: `npm install` and **Start Command**: `npm start`.
  4. Create environment variables in the Render configuration dashboard: `MONGO_URI`, `JWT_SECRET`, `NODE_ENV=production`.
  5. Deploy! Render automatically provisions secure SSL certs (`https://`) and publishes the backend.

---

### 10. Screenshots (Required Viva Deliverables)

> [!NOTE]
> *Instructions for Student:* Import `Feedback_Tracker.postman_collection.json` into Postman, boot the server locally (`npm run dev`), run the requests, and paste screenshots over the placeholders below:

#### A. API Testing in Postman
*Capture the Postman window after running a POST Registration request or a GET Feedbacks request showing the status code 200/201.*

```
+--------------------------------------------------------------------------+
|                                                                          |
|                     [PLACEHOLDER: POSTMAN API TESTING]                   |
|                                                                          |
|  * Guide: Snap screenshot showing the login request returning a success  |
|    JSON token payload, or the GET feedbacks API rendering listings.      |
|                                                                          |
+--------------------------------------------------------------------------+
```

#### B. Database Records in MongoDB Atlas
*Capture your MongoDB Atlas UI showing the collections populated with users and feedbacks.*

```
+--------------------------------------------------------------------------+
|                                                                          |
|                     [PLACEHOLDER: MONGODB ATLAS RECORDS]                 |
|                                                                          |
|  * Guide: Go to cloud.mongodb.com -> Browse Collections -> user/feedback  |
|    table, showing rows populated with bcrypt strings & rating stars.     |
|                                                                          |
+--------------------------------------------------------------------------+
```

#### C. Deployed API Response
*Capture your browser window pointing to your deployed Render URL (e.g. https://feedbackflow.onrender.com/api/health) displaying the JSON health status.*

```
+--------------------------------------------------------------------------+
|                                                                          |
|                     [PLACEHOLDER: DEPLOYED API RESPONSE]                 |
|                                                                          |
|  * Guide: Snap your browser rendering the live healthy server response:   |
|    { "success": true, "message": "FeedBackFlow API Gateway..." }         |
|                                                                          |
+--------------------------------------------------------------------------+
```

---

### 11. Challenges Faced & Mitigations
1. **JWT Expiry Glitches on Static Client**:
   * *Challenge*: The client SPA retained invalid or expired session tokens in `localStorage`, leading to repeated silent 401 error blocks.
   * *Mitigation*: Implemented an automatic token verification routine in the API request wrapper. Any caught `401 Unauthorized` response triggers the client's `logout()` action, clearing storage and redirecting smoothly back to guest screens.
2. **MongoDB Connection Failures during Local Lab Runs**:
   * *Challenge*: When running on lab computers without local MongoDB services, backend servers crashed immediately on launch, stopping students from showing frontends.
   * *Mitigation*: Rewrote database connect helpers (`config/db.js`) to catch initialization exceptions gracefully. The server prints diagnostic guidelines instead of calling `process.exit(1)` in development, enabling full dashboard views and mock offline fallback alerts.
3. **Dynamic Canvas Re-draw Overlay Collisions**:
   * *Challenge*: Re-drawing Chart.js elements on dashboard switches led to overlapping mouse canvas glitches.
   * *Mitigation*: Cached chart instances in global variables (`categoryChartInstance`, `statusChartInstance`) and added an explicit `.destroy()` check prior to creating new datasets, ensuring micro-animations draw cleanly.

---

### 12. Conclusion
The **FeedBackFlow** portal successfully achieves all project goals. By combining high-fidelity dark-mode CSS with glassmorphic cards and secure Node.js API routers, the system delivers an elegant, fast SPA layout. Connecting Mongoose controllers ensures data durability, and centralized error middlewares prevent database leaks. 

Ultimately, this project demonstrates technical competency in building and deploying responsive, database-backed web services, serving as a ready-to-use prototype for professional software validation workflows.
