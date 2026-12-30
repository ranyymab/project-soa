#!/usr/bin/env bash
# Stops the services started by start-all.sh (their java processes).
for port in 8081 8082 8083 8084 8085; do
  pid=$(netstat -ano 2>/dev/null | grep "LISTENING" | grep ":$port " | awk '{print $NF}' | head -1)
  if [ -n "$pid" ]; then
    taskkill //F //PID "$pid" > /dev/null 2>&1 && echo "stopped service on port $port (pid $pid)"
  fi
done
