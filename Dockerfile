FROM node:24-slim

# Install Python 3 + C/C++ toolchains for real server-side coding execution (runs non-root)
RUN apt-get update && apt-get install -y --no-install-recommends python3 gcc g++ && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build && mkdir -p /app/server/data && chown -R node:node /app

ENV NODE_ENV=production
ENV PORT=4000

EXPOSE 4000

USER node

CMD ["npm", "start"]
