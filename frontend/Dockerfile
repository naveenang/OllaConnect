### STAGE 1: Build ###

#FROM node:12.20.0  as build
FROM node:20.19 as build

LABEL author="devteam"

WORKDIR /apps

COPY package.json /apps/
#COPY package-lock.json /apps/

#COPY ./nginx/default.conf /apps/nginx/default.conf
#COPY ./nginx/demo.ollaconnect.com.crt /apps/nginx/demo.ollaconnect.com.crt
#COPY ./nginx/demo.ollaconnect.com.key /apps/nginx/demo.ollaconnect.com.key


RUN npm install
RUN npm install -g @angular/cli
RUN chmod 777 /apps



COPY . /apps

RUN ng build --configuration=production --base-href /ollaconnect --output-path=dist
# RUN ng build --configuration=production --output-path=dist
### STAGE 2: ###
### Deploy apps ###

RUN echo "$PWD"
FROM nginx:1.16.0-alpine

WORKDIR /apps

## Copy our default nginx config
COPY ./nginx/default.conf /etc/nginx/conf.d/
COPY ./nginx/demo.ollaconnect.com.crt /etc/nginx/certs/
COPY ./nginx/demo.ollaconnect.com.key /etc/nginx/certs/


## Remove default nginx website
RUN rm -rf /usr/share/nginx/html/*

## From 'builder' stage copy over the artifacts in dist folder to default nginx public folder
COPY --from=build /apps/dist /usr/share/nginx/html

CMD ["nginx", "-g", "daemon off;"]
