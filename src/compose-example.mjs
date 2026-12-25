// The file the page starts with. It has typical mistakes; the count is tested.
export const composeExample=`version: "3.9"
services:
  web:
    image: nginx:1.29
    ports: "8080:80"
    depends_on:
      - api
  api:
    build: .
    environment:
      DATABASE_URL: postgres://app:\${DB_PASSWORD}@db/app
    depends_on:
      db:
        condition: service_healthy
    networks:
      - backend
  db:
    image: postgres:18
    volumes:
      - dbdata:/var/lib/postgresql
volumes:
  db-data:
`;
// A file without findings, shown on the page as a starting point.
export const composeTemplate=`services:
  web:
    build: .
    ports:
      - "8080:80"
    environment:
      DATABASE_URL: postgres://app:\${DB_PASSWORD}@db/app
    depends_on:
      db:
        condition: service_healthy
    restart: unless-stopped
  db:
    image: postgres:18
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: \${DB_PASSWORD}
    volumes:
      - db-data:/var/lib/postgresql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app"]
      interval: 5s
      retries: 10
    restart: unless-stopped
volumes:
  db-data:
`;
