FROM mcr.microsoft.com/dotnet/sdk:10.0-noble AS build
WORKDIR /src

COPY global.json ./
COPY backend/src/Notification.Service/Notification.Service.csproj backend/src/Notification.Service/
RUN dotnet restore backend/src/Notification.Service/Notification.Service.csproj

COPY backend/src/Notification.Service/ backend/src/Notification.Service/
RUN dotnet publish backend/src/Notification.Service/Notification.Service.csproj \
    --configuration Release --no-restore --output /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble AS runtime
WORKDIR /app

# curl is used by the Compose readiness check.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/publish/ ./
ENV ASPNETCORE_HTTP_PORTS=8080
ENV RECEIPT_DIRECTORY=/data
RUN mkdir -p /data && chown "$APP_UID" /data
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["dotnet", "Notification.Service.dll"]
