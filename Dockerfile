FROM node:20-alpine

ARG SERVICE

WORKDIR /app

COPY package.json package-lock.json* tsconfig.base.json ./
COPY shared-kernel ./shared-kernel
COPY ${SERVICE} ./${SERVICE}

RUN npm install --workspace=shared-kernel --workspace=${SERVICE}
RUN npm run build --workspace=shared-kernel
RUN npm run build --workspace=${SERVICE}

WORKDIR /app/${SERVICE}

CMD ["npm", "run", "start"]
