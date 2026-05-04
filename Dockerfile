FROM node:18

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

EXPOSE 4000 4001 4002 4003 4004 4005 6060 3000

# Default command will be overridden by docker-compose
CMD ["node", "sync-engine/server.js"]
