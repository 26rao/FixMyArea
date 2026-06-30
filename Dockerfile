# Use the official lightweight Node.js 20 image
FROM node:20-alpine

# Set the working directory inside the container
WORKDIR /app

# Copy the package description files
COPY package.json package-lock.json ./

# Install only production dependencies
RUN npm ci --only=production

# Copy the pre-built dist folder containing client assets and the server bundle
COPY dist/ ./dist/

# Copy database caching and config parameters
COPY db.json ./
COPY firebase-applet-config.json ./

# Expose the default port (Cloud Run sets this dynamically via PORT env)
EXPOSE 8080

# Configure production environment variables
ENV PORT=8080
ENV NODE_ENV=production

# Command to launch the compiled server
CMD ["node", "dist/server.cjs"]
