# Mazdoor Connect — Connecting Workers Directly with Customers

**A Full-Stack Worker–Customer Marketplace**

Mazdoor Connect is a web-based platform designed to connect local skilled and unskilled workers directly with customers, reducing dependency on middlemen and promoting fairer wages and better employment opportunities.

---

> **Current setup:** The application uses PostgreSQL/Prisma, not MongoDB. The actual app folders are `mazdoor-connect-f` and `mazdoor-backend`. Follow the [maintained setup, tests, and deployment guide](./mazdoor-connect-f/README.md); the original overview below includes older illustrative setup examples.

## About the Project

Finding reliable workers such as electricians, plumbers, and construction workers can be difficult. Customers often depend on local labour markets or middlemen to find workers, which can make the process time-consuming and expensive.

At the same time, many workers travel from villages to cities in search of employment but struggle to find consistent work. Middlemen may also take a significant share of the payment, reducing workers' actual earnings.

**Mazdoor Connect aims to address both problems by creating a direct connection between workers and customers through a single digital platform.**

The platform allows workers to showcase their skills and availability while enabling customers to discover and contact suitable workers based on their requirements.

## Key Features

### For Workers
- **Worker Registration:** Create an account and join the platform.
- **Profile Management:** Add personal details, skills, work categories, and location.
- **Negotiable Pricing:** Display expected service rates.
- **Availability Management:** Update availability status in real time.
- **Direct Customer Connection:** Connect with potential customers without depending on middlemen.

### For Customers
- **Worker Discovery:** Find workers based on service categories.
- **Search and Filtering:** Filter workers by location, availability, and ratings.
- **Worker Profiles:** View worker details, skills, and expected rates.
- **Direct Communication:** Contact workers directly.
- **Convenient Access:** Discover local workers without visiting traditional labour markets.

### General Features
- Separate worker and customer interfaces.
- JWT-based authentication and role-based authorization.
- Responsive user interface.
- RESTful API communication.
- Database-backed user and worker information.

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB |
| Authentication | JSON Web Tokens (JWT) |
| API Communication | REST APIs |
| Version Control | Git, GitHub |

## System Architecture

Mazdoor Connect follows a three-tier client-server architecture.

```text
                 USERS
                   |
          +--------+--------+
          |                 |
     Customer Panel     Worker Panel
          |                 |
          +--------+--------+
                   |
                   v
           REACT FRONTEND
          + TAILWIND CSS
                   |
                   | HTTP Requests / REST APIs
                   | JSON Responses
                   v
          NODE.JS + EXPRESS
                   |
          +--------+---------+
          |                  |
    Authentication      Business Logic
    & Authorization     Search & Filtering
          |                  |
          +--------+---------+
                   |
                   v
                MONGODB
                   |
          User & Worker Data
```

### How It Works

1. Workers and customers register and access their respective interfaces.
2. Workers create profiles containing their skills, location, rates, and availability.
3. Customers search for workers using relevant filters.
4. The React frontend sends requests to the backend through REST APIs.
5. The Express backend processes requests and interacts with MongoDB.
6. Matching worker information is returned to the frontend and displayed to customers.
7. Customers can directly contact suitable workers.

## Project Workflow

```text
Worker Registration
        |
        v
Create Worker Profile
        |
        v
Add Skills, Location,
Rates and Availability
        |
        v
Worker Profile Available
        |
        v
Customer Searches for Workers
        |
        v
Apply Search Filters
        |
        v
View Matching Profiles
        |
        v
Direct Worker–Customer Connection
```

## Installation and Setup

Follow these steps to run the project locally.

### 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd Mazdoor-Connect
```

### 2. Install Dependencies

Install frontend and backend dependencies separately, using the actual folder names in your repository.

**Frontend:**

```bash
cd frontend
npm install
```

**Backend:**

```bash
cd backend
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the backend directory and configure the required environment variables.

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key
```

Use the variable names expected by your actual backend configuration. Never commit real credentials or secret keys to GitHub.

### 4. Start the Backend

```bash
cd backend
npm run dev
```

### 5. Start the Frontend

Open another terminal:

```bash
cd frontend
npm run dev
```

Open the local URL displayed by the frontend development server in your browser.

**Note:** The commands and directory names above are a standard setup example. Adjust them according to your repository's actual folder structure and `package.json` scripts.

## Project Structure

A possible high-level organization is:

```text
Mazdoor-Connect/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── assets/
│   │   └── App.jsx
│   └── package.json
│
├── backend/
│   ├── routes/
│   ├── controllers/
│   ├── models/
│   ├── middleware/
│   ├── config/
│   ├── server.js
│   └── package.json
│
├── .gitignore
└── README.md
```

This is an illustrative structure; update it to match the actual repository.

## Future Enhancements

- Integrated online payment system.
- Worker identity and skill verification.
- Real-time chat and notifications.
- Location-based worker recommendations.
- Advanced worker matching and ranking.
- Customer reviews and feedback improvements.
- Multilingual support for better accessibility.
- Improved scalability and performance.

## Challenges and Learnings

Working on Mazdoor Connect helped us understand how to develop a practical full-stack application around a real-world problem.

Key learnings include:

- Designing user-friendly interfaces for different user roles.
- Building reusable frontend components using React.
- Understanding frontend–backend communication through REST APIs.
- Working with MongoDB for application data management.
- Understanding JWT-based authentication and role-based authorization.
- Coordinating development tasks and integrating different application components.


## Author

**Priyesh Raj**

B.Tech — Computer Science and Design Engineering  
Rajiv Gandhi Institute of Petroleum Technology (RGIPT)

- [GitHub](https://github.com/Priyesh-31)
- [LinkedIn](https://www.linkedin.com/in/priyesh-raj-15047a289/)

---

*Mazdoor Connect — Bridging the gap between workers and customers through technology.*
