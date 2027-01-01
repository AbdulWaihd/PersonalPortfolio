FROM mcr.microsoft.com/dotnet/sdk:10.0-noble AS build
WORKDIR /src

COPY global.json ./
COPY backend/src/Portfolio.Api/Portfolio.Api.csproj backend/src/Portfolio.Api/
RUN dotnet restore backend/src/Portfolio.Api/Portfolio.Api.csproj

COPY backend/src/Portfolio.Api/ backend/src/Portfolio.Api/
RUN dotnet publish backend/src/Portfolio.Api/Portfolio.Api.csproj \
    --configuration Release --no-restore --output /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble AS runtime
WORKDIR /app

# curl is used by the Compose readiness check.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/publish/ ./
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["dotnet", "Portfolio.Api.dll"]
