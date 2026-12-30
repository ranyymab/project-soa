#!/usr/bin/env bash
# Starts the legacy SOAP service and the 4 REST services (run "mvn install" first).
cd "$(dirname "$0")/.."
mkdir -p logs
start() {
  local name=$1 jar=$2
  if curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$3/" 2>/dev/null; then
    echo "$name already running on port $3"
    return
  fi
  nohup java -jar "$jar" > "logs/$name.log" 2>&1 &
  echo "$name started (pid $!)"
}
start legacy-lab-soap-service legacy-lab-soap-service/target/legacy-lab-soap-service-1.0.0.jar 8085
sleep 3
start patient-service patient-service/target/patient-service-1.0.0.jar 8081
start appointment-service appointment-service/target/appointment-service-1.0.0.jar 8082
start prescription-service prescription-service/target/prescription-service-1.0.0.jar 8083
start laboratory-service laboratory-service/target/laboratory-service-1.0.0.jar 8084
