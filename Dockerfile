# Sahab — one image for the web app and the WhatsApp/PDF worker.
# The official Playwright image ships Chromium (needed for voucher/report PDFs) and Node.
FROM mcr.microsoft.com/playwright:v1.63.0-noble AS build
WORKDIR /app
# Optional: extra CA certificates (e.g. a corporate HTTPS proxy). Put *.crt files in docker/extra-ca/;
# with the folder empty (the default) this changes nothing.
COPY docker/extra-ca/ /usr/local/share/ca-certificates/extra/
RUN update-ca-certificates
ENV NODE_EXTRA_CA_CERTS=/etc/ssl/certs/ca-certificates.crt
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build

FROM mcr.microsoft.com/playwright:v1.63.0-noble
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 TZ=Asia/Riyadh STORAGE_DIR=/app/storage
# The worker runs TypeScript via tsx and the seed needs it too, so dev tooling stays in the image.
COPY --from=build /app ./
RUN mkdir -p /app/storage
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && npx next start -p 3000"]
