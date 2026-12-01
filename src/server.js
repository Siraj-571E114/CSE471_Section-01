const app = require('./app');
const connectDB = require('./db');
const { PORT } = require('./config');

connectDB()
  .then(() => {
    app.listen(PORT, () => console.log('Kisti API running at http://127.0.0.1:' + PORT));
  })
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message);
    console.error('Is MongoDB running? See README step 1.');
    process.exit(1);
  });
