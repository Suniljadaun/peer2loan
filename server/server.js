// server/server.js
const app = require('./app'); // This imports your express app setup
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => { // This is what keeps the server running
    console.log(`Server running on port ${PORT}`);
});