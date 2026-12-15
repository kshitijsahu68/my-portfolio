FROM eclipse-temurin:8-jdk AS build
WORKDIR /app
COPY src ./src
RUN mkdir -p out && javac -encoding UTF-8 -d out $(find src -name "*.java")

FROM eclipse-temurin:8-jre-alpine
WORKDIR /app
COPY --from=build /app/out ./out
COPY public ./public
COPY data ./data

ENV HOST=0.0.0.0
ENV PORT=8080
EXPOSE 8080

CMD ["java", "-cp", "out", "com.portfolio.Main"]
