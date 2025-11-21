# 🏦 Peer2Loan - Community Lending Platform

A community-based lending platform where groups pool funds through structured cycles. Members contribute monthly, and each cycle one member receives the full pot.

---

## 📋 What You'll Need

Before starting, make sure you have these installed:

- ✅ **Node.js** (version 14 or higher) - [Download here](https://nodejs.org/)
- ✅ **MongoDB** (version 4.4 or higher) - [Download here](https://www.mongodb.com/try/download/community)
- ✅ **Git** - [Download here](https://git-scm.com/)

To check if you have them:
```bash
node --version    # Should show v14.x.x or higher
npm --version     # Should show 6.x.x or higher
mongo --version   # Should show 4.4.x or higher
```

---

## 🚀 Quick Start Guide

### Step 1: Get the Code

```bash
# Clone the repository
git clone https://github.com/yourusername/peer2loan.git

# Go into the project folder
cd peer2loan
```

**✓ What you should see:** A folder structure with `backend/`, `frontend/`, `tests/`, etc.

---

### Step 2: Install Dependencies

```bash
# Install backend packages
cd backend
npm install

# Go back to root
cd ..
```

**✓ What you should see:** 
- Lots of packages being downloaded
- A `node_modules/` folder created in `backend/`
- No error messages (warnings are OK)

⏱️ **This takes 1-2 minutes**

---

### Step 3: Set Up MongoDB

#### Option A: Install MongoDB Locally (Recommended for Beginners)

**On macOS:**
```bash
# Install using Homebrew
brew tap mongodb/brew
brew install mongodb-community@7.0

# Start MongoDB
brew services start mongodb-community@7.0
```

**On Ubuntu/Linux:**
```bash
# Import the public key
wget -qO - https://www.mongodb.org/static/pgp/server-7.0.asc | sudo apt-key add -

# Add MongoDB repository
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list

# Install MongoDB
sudo apt-get update
sudo apt-get install -y mongodb-org

# Start MongoDB
sudo systemctl start mongod
sudo systemctl enable mongod
```

**On Windows:**
1. Download MongoDB installer from [mongodb.com](https://www.mongodb.com/try/download/community)
2. Run the installer (choose "Complete" installation)
3. MongoDB will start automatically as a service

**✓ Check if MongoDB is running:**
```bash
# This command should connect without errors
mongo --eval "db.version()"
# Or for MongoDB 6+
mongosh --eval "db.version()"
```

#### Option B: Use MongoDB Atlas (Cloud - Free Tier Available)

1. Sign up at [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas)
2. Create a free cluster
3. Get your connection string (looks like: `mongodb+srv://username:password@cluster.mongodb.net/peer2loan`)
4. Use this in your `.env` file (Step 4)

---

### Step 4: Configure Environment Variables

```bash
# Go to backend folder
cd backend

# Copy the example file to create your .env file
cp .env.example .env
```

**Now edit the `.env` file:**

```bash
# Open with your favorite editor
nano .env
# or
code .env
# or
vim .env
```

**IMPORTANT: Change these values:**

```env
# Keep these as-is for local development
PORT=5000
NODE_ENV=development

# For local MongoDB (default)
MONGODB_URI=mongodb://localhost:27017/peer2loan

# For MongoDB Atlas (if using cloud):
# MONGODB_URI=mongodb+srv://your-username:your-password@cluster.mongodb.net/peer2loan

# MUST CHANGE: Generate a random secret
# Run this command to generate a secure secret:
# node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
JWT_SECRET=PASTE-YOUR-GENERATED-SECRET-HERE

# Keep these as-is
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=5242880
```

**💡 Pro Tip:** To generate a secure JWT secret, run:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Copy the output and paste it as your `JWT_SECRET`.

---

### Step 5: Create Upload Directory

```bash
# Still in backend/ folder
mkdir -p uploads
chmod 755 uploads
```

**✓ What you should see:** An `uploads/` folder created inside `backend/`

---

### Step 6: Start the Application

```bash
# Make sure you're in the backend folder
cd backend

# Start the server
npm start
```

**✓ What you should see:**
```
🚀 Server running on port 5000
✅ MongoDB connected
```

**❌ If you see errors, check the [Troubleshooting](#-troubleshooting) section below**

---

### Step 7: Open the Application

Open your web browser and go to:
```
http://localhost:5000
```

**✓ What you should see:** The Peer2Loan landing page with login/register options

---

## 🎯 First-Time Setup

### Create Your First Group

1. **Register a new account**
   - Click "Get Started" or "Register"
   - Enter your name, email, and password

2. **Login** with your new credentials

3. **Create a Group**
   - Click "Create Group"
   - Fill in:
     - **Group Name**: e.g., "Office Savings Group"
     - **Description**: What the group is for
     - **Monthly Contribution**: e.g., ₹10,000
     - **Number of Cycles**: Usually = number of members (e.g., 5 members = 5 cycles)
     - **Penalty Rate**: e.g., 0.5% (applied daily after grace period)
     - **Grace Period**: e.g., 3 days after cycle ends

4. **Invite Members**
   - Copy the invite link
   - Share with your group members

5. **Start the Group**
   - Once all members join, click "Start Group"

---

## 📁 Project Structure

```
peer2loan/
├── backend/              # Server-side code
│   ├── controllers/      # Handle HTTP requests
│   ├── models/           # Database schemas
│   ├── routes/           # API endpoints
│   ├── services/         # Business logic
│   ├── middleware/       # Auth, validation, etc.
│   ├── uploads/          # Uploaded files (created on first run)
│   ├── .env.example      # Environment variables template
│   ├── .env              # Your actual config (NOT in git)
│   └── server.js         # Application entry point
│
├── frontend/             # Client-side code
│   ├── components/       # Reusable UI components
│   ├── app.js            # Main application
│   ├── styles.css        # Styling
│   └── index.html        # Entry page
│
├── tests/                # Test files
└── README.md             # This file
```

---

## 🧪 Running Tests

```bash
# Run all tests
npm test

# Run a specific test file
npm test tests/feature_daily_penalty.test.js

# Run with coverage report
npm test -- --coverage
```

---

## 🔧 Troubleshooting

### Issue: `Error: connect ECONNREFUSED 127.0.0.1:27017`

**Problem:** MongoDB is not running

**Solution:**
```bash
# macOS
brew services start mongodb-community

# Linux
sudo systemctl start mongod

# Windows - MongoDB should auto-start, but you can:
# Open Services and start "MongoDB Server"
```

---

### Issue: `Error: listen EADDRINUSE :::5000`

**Problem:** Port 5000 is already in use

**Solutions:**

**Option 1 - Use a different port:**
```bash
# Edit .env file and change PORT to 5001
PORT=5001
```

**Option 2 - Kill the process using port 5000:**
```bash
# On macOS/Linux
lsof -ti:5000 | xargs kill -9

# On Windows (PowerShell)
Get-Process -Id (Get-NetTCPConnection -LocalPort 5000).OwningProcess | Stop-Process
```

---

### Issue: `MongooseError: The uri parameter to openUri() must be a string`

**Problem:** MongoDB URI is not set correctly in `.env`

**Solution:**
1. Check that `.env` file exists in `backend/` folder
2. Verify `MONGODB_URI` is set:
   ```env
   MONGODB_URI=mongodb://localhost:27017/peer2loan
   ```
3. No spaces around the `=` sign
4. Restart the server

---

### Issue: `JWT must be provided`

**Problem:** JWT secret is not set

**Solution:**
1. Generate a secret:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. Add to `.env`:
   ```env
   JWT_SECRET=your-generated-secret-here
   ```

---

### Issue: `Cannot find module 'express'` or similar

**Problem:** Dependencies not installed

**Solution:**
```bash
cd backend
rm -rf node_modules
npm install
```

---

### Issue: File uploads fail

**Problem:** Upload directory doesn't exist or no permissions

**Solution:**
```bash
cd backend
mkdir -p uploads
chmod 755 uploads
```

---

## 🌟 Features Overview

### For All Members
- ✅ Join groups via invite link
- ✅ Make monthly payments
- ✅ View group activity and ledger
- ✅ Raise disputes
- ✅ Get notifications

### For Admins
- ✅ Create and configure groups
- ✅ Invite members
- ✅ Verify payments
- ✅ Execute payouts
- ✅ Apply/waive penalties
- ✅ Resolve disputes
- ✅ Export reports and audit packs

### Automated Features
- ✅ Daily penalty calculation (0.5% of contribution, configurable)
- ✅ Automatic cycle progression
- ✅ Pot readiness detection
- ✅ Ledger updates
- ✅ Notification system

---

## 📚 How It Works

### Group Lifecycle

1. **Planning Phase**
   - Admin creates group
   - Members join via invite link
   - Admin configures rules

2. **Active Phase**
   - Admin starts the first cycle
   - Members make monthly payments
   - Admin verifies payments
   - Once pot is ready, admin executes payout
   - Cycle closes, next cycle opens automatically

3. **Completion**
   - After all cycles complete
   - Admin closes the group
   - Final audit pack generated

### Penalty System

- **Grace Period**: Days after cycle end before penalties start (default: 5 days)
- **Daily Penalty**: Calculated as a percentage of monthly contribution (default: 0.5%)
- **Example**: 
  - Monthly contribution: ₹10,000
  - Penalty rate: 0.5%
  - Daily penalty: ₹50
  - If member is 5 days late: ₹250 total penalty

---

## 🔐 Security Notes

- ✅ Never commit `.env` file to git
- ✅ Use strong JWT secrets in production
- ✅ Use HTTPS in production
- ✅ Regularly update dependencies
- ✅ Use MongoDB Atlas with IP whitelisting for production

---

## 📞 Support

- **Issues**: Open an issue on GitHub
- **Questions**: Check existing issues or create a new one
- **Contributions**: Pull requests welcome!

---

## 📄 License

MIT License - See LICENSE file for details

---

## 🙏 Acknowledgments

Built for community lending groups to manage their finances transparently and efficiently.

---

**Ready to go?** Start at [Step 1](#step-1-get-the-code) 🚀
