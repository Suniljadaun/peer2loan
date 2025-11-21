# Peer2Loan Manual Testing Guide

This guide provides step-by-step instructions to manually run and test the Peer2Loan application.

## Prerequisites
- Node.js (v14+)
- MongoDB (running locally on default port 27017)

## Step 1: Start the Backend Server
1. Open a terminal.
2. Navigate to the backend directory:
   ```bash
   cd peer2loan/backend
   ```
3. Install dependencies (if not already done):
   ```bash
   npm install
   ```
4. Start the server:
   ```bash
   npm start
   ```
   *You should see "Server running on port 5000" and "MongoDB Connected".*

## Step 2: Access the Application
1. Open your browser.
2. Go to: `http://localhost:5000`
   *The backend server automatically serves the frontend application.*

## Step 3: Manual Test Walkthrough

### 1. User Registration
- Click **"Sign Up"**.
- Enter Name (e.g., "Admin User"), Email (e.g., "admin@test.com"), and Password.
- Click **"Register"**.
- You should be redirected to the Dashboard.

### 2. Create a Group
- On the Dashboard, click **"Create New Group"**.
- Enter Group Name (e.g., "Test Group").
- Set Contribution Amount (e.g., 1000).
- Set Total Cycles (e.g., 3).
- Click **"Create Group"**.
- You will be redirected to the Group Details page.

### 3. Invite Members
- In the Group Details page, find the **"Invite Link"** section.
- Click **"Generate Invite Link"**.
- Copy the link.
- **Test Tip**: Open a new Incognito/Private window to simulate a second user.
- Paste the invite link in the Incognito window.
- Sign Up/Login as a new user (e.g., "Member 1").
- Confirm joining the group.

### 4. Start the Group
- Go back to the **Admin's window** (first window).
- Refresh the Group Details page. You should see "Member 1" in the list.
- Once you have enough members (or just 1 for testing), click **"Start Group"**.
- The status should change to **"ACTIVE"** and Cycle 1 will begin.

### 5. Make a Payment
- As a member (Admin or Member 1), go to the **"Cycle 1"** tab or section.
- Click **"Make Payment"**.
- Enter Amount (e.g., 1000).
- Upload a dummy image for proof (or any small file).
- Click **"Submit Payment"**.
- The status should show **"PENDING VERIFICATION"**.

### 6. Verify Payment (Admin Only)
- As the Admin, go to the Cycle details.
- You should see the pending payment.
- Click **"Verify"**.
- The payment status changes to **"VERIFIED"**.
- The "Pot Amount" increases.

### 7. Cycle Completion & Payout
- Once all members have paid and verified:
  - The Cycle status becomes **"READY FOR PAYOUT"**.
  - A "Payout" button or status should appear for the recipient.
- Click **"Execute Payout"** (if manual) or verify the status update.

### 8. Reports & Dashboard
- Navigate to the **"Reports"** tab.
- Try downloading the **CSV** or **PDF** report to verify exports work.
- Check the **"Dashboard"** view for charts/stats.

## Troubleshooting
- **"Payment window not open"**: We have updated the logic to allow payments as soon as the cycle starts. If you still see this, ensure your computer's date is correct.
- **"Server Error"**: Check the backend terminal for error logs.
- **"Network Error"**: Ensure backend is running on port 5000.
