# Solitaire Royale - Build Environment
FROM node:20-bookworm-slim

# Install dependencies for electron-builder
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    fakeroot \
    dpkg \
    rpm \
    file \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy package files first for layer caching
COPY package.json ./

# Install dependencies
RUN npm install --ignore-scripts

# Copy source
COPY tsconfig.json jest.config.js ./
COPY src/ ./src/
COPY scripts/ ./scripts/
COPY tests/ ./tests/

# Build TypeScript
RUN npx tsc

# Default command runs tests
CMD ["npx", "jest", "--config", "jest.config.js"]