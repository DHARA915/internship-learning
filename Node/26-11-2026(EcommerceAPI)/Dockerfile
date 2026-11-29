
FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production

# Copy dependency files
COPY package*.json ./

# Install production dependencies only
RUN npm ci --omit=dev

# Copy application source code
COPY --chown=node:node . .

# Run as a non-root user
USER node

EXPOSE 3000

CMD ["node", "src/server.js"]
