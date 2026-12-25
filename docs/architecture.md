# Architecture

ResearchConnect is organised as a monorepo with three primary services:

1. `client/`: React + Vite user interface.
2. `server/`: Node.js + Express API and application backend.
3. `ai-service/`: Python + FastAPI services for academic data workflows and AI-assisted capabilities.

The backend is the application API. The AI service is separated so data collection,
matching, and paper-analysis workloads can evolve independently.
