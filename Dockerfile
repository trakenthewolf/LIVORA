FROM node:20-alpine

WORKDIR /app

# Copy project files
COPY . .

# Create data dirs (volume will be mounted at /data in production)
RUN mkdir -p /data/uploads

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["node", "server/index.js"]
