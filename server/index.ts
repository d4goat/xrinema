import app from './app';

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);

  if (!process.env.TMDB_API_KEY) {
    console.error('WARNING: TMDB_API_KEY is not set in environment variables!');
    console.error('Please set TMDB_API_KEY in your .env file');
  } else {
    console.log('TMDB_API_KEY loaded successfully');
  }
});
