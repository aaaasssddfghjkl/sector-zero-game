FROM node:20-alpine
RUN apk add --no-cache unzip
WORKDIR /app
COPY game_bundle.zip /app/game_bundle.zip
RUN unzip -q /app/game_bundle.zip -d /app && rm /app/game_bundle.zip
WORKDIR /app/server
RUN npm install --omit=dev
EXPOSE 3000
CMD ["node", "server.js"]