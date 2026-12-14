FROM node:20-alpine
WORKDIR /app
COPY . /app
WORKDIR /app/server
RUN npm install --omit=dev
EXPOSE 3000
CMD ["node", "server.js"]
