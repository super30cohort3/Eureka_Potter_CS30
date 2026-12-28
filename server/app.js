const cors = require('cors');
const express = require('express');
const helmet = require('helmet');
const { clientOrigins, trustProxy } = require('./config/env');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const routes = require('./routes');

const app = express();
app.set('trust proxy', trustProxy);
app.use(helmet());
app.use(cors({ origin: clientOrigins }));
// Large enough for the longest chat history that the AI service accepts.
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'researchconnect-server' });
});
app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
