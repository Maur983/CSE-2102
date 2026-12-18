# Stage 1: Build the React app
FROM node:20
WORKDIR /app
COPY package.json .
RUN npm i --legacy-peer-deps=
COPY . .
RUN npm run build
EXPOSE 5173
CMD ["npm", "run", "dev"]