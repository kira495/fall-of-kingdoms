FROM node:20-bookworm

WORKDIR /app

COPY package*.json ./
COPY client/package*.json ./client/
COPY server/package*.json ./server/
RUN npm run install:all

COPY . .

ENV AUTORESEARCH_PROVIDER=anthropic
ENV ANTHROPIC_MODEL=claude-sonnet-4-6
ENV ANTHROPIC_BASE_URL=https://api.anthropic.com
ENV ANTHROPIC_VERSION=2023-06-01
ENV ANTHROPIC_MAX_TOKENS=16000
ENV AUTORESEARCH_SLEEP_MS=1800000
ENV AUTORESEARCH_MAX_EXPERIMENTS_PER_DAY=12
ENV AUTORESEARCH_MIN_SCORE_DELTA=0.0001

CMD ["npm", "run", "autoresearch:loop"]
