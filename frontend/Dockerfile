# Frontend - To-Do App (static files served by Nginx)
FROM nginx:alpine

# Remove default nginx static assets and config.
RUN rm -rf /usr/share/nginx/html/* /etc/nginx/conf.d/default.conf

# Copy custom nginx config (SPA fallback).
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy static frontend assets.
COPY index.html styles.css app.js /usr/share/nginx/html/

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]