# Peer2Loan Deployment Instructions

## Prerequisites
- Node.js v14+
- MongoDB v4+
- PM2 (`npm install -g pm2`)
- Nginx

## Local Setup
1.  **Clone Repository**:
    ```bash
    git clone <repo_url>
    cd peer2loan
    ```

2.  **Backend Setup**:
    ```bash
    cd backend
    npm install
    # Create .env file
    echo "PORT=5000" > .env
    echo "MONGODB_URI=mongodb://localhost:27017/peer2loan" >> .env
    npm start
    ```

3.  **Frontend Setup**:
    - Serve the `frontend` directory using any static file server.
    - Example: `npx http-server frontend -p 8080`

4.  **Access**:
    - Open `http://localhost:8080` in your browser.

## Production Deployment (Ubuntu + Nginx)

1.  **Install Dependencies**:
    ```bash
    sudo apt update
    sudo apt install nodejs npm mongodb
    ```

2.  **Setup Backend**:
    ```bash
    cd /var/www/peer2loan/backend
    npm install --production
    pm2 start server.js --name "peer2loan-api"
    ```

3.  **Setup Nginx**:
    - Create config `/etc/nginx/sites-available/peer2loan`:
    ```nginx
    server {
        listen 80;
        server_name your-domain.com;

        location / {
            root /var/www/peer2loan/frontend;
            index index.html;
            try_files $uri $uri/ /index.html;
        }

        location /api {
            proxy_pass http://localhost:5000;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_cache_bypass $http_upgrade;
        }
    }
    ```
    - Enable site: `sudo ln -s /etc/nginx/sites-available/peer2loan /etc/nginx/sites-enabled/`
    - Restart Nginx: `sudo systemctl restart nginx`

## Seeding Data
- Use the provided API endpoints to create an admin user and initial group.
