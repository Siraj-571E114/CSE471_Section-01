const app = require('./app');
const connectDB = require('./db');
const { PORT } = require('./config');

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log('Kisti API running at http://127.0.0.1:' + PORT);
      // Module 3 (Member-4): daily SMS reminders + risk scoring, monthly statements
      require('./services/jobs').startScheduler();
      // Telegram bot (instead of paid SMS): links chats to phone numbers while the server runs
      require('./services/telegram').startPolling();
    });
  })
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message);
    console.error('Is MongoDB running? See README > Run it locally.');
    process.exit(1);
  });
