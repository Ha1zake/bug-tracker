FROM eclipse-temurin:25-jdk-noble AS build
WORKDIR /workspace

COPY backend/ backend/
COPY frontend/ frontend/

WORKDIR /workspace/backend
RUN --mount=type=cache,target=/root/.m2 \
    sed -i 's/\r$//' mvnw && chmod +x mvnw \
    && ./mvnw -B -DskipTests package

FROM eclipse-temurin:25-jre-noble
WORKDIR /app
COPY --from=build /workspace/backend/target/*.jar app.jar
ENTRYPOINT ["java", "-jar", "app.jar"]