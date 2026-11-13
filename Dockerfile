FROM node:22-alpine
RUN apk add --no-cache openssl

EXPOSE 3000

WORKDIR /app

COPY package.json ./

RUN npm install --legacy-peer-deps && npm cache clean --force

COPY . .

RUN npx prisma generate && npm run build

ENV NODE_ENV=production

CMD ["npm", "run", "start"]