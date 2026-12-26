# Run the k6 load test against the live GreenShift site (k6 runs in Docker, nothing to install).
# Run from the repository root:   .\scripts\loadtest.ps1
# While it runs, watch Grafana and, in another terminal:  kubectl get hpa -n greenshift --watch
$ip = kubectl get ingress greenshift -n greenshift -o jsonpath="{.status.loadBalancer.ingress[0].ip}"
if (-not $ip) { throw "No public IP yet - check: kubectl get ingress -n greenshift" }

Write-Host "Load testing http://$ip for about 7 minutes..." -ForegroundColor Green
docker run --rm -e BASE_URL="http://$ip" -v "${PWD}/loadtest:/scripts" grafana/k6 run /scripts/k6.js |
    Tee-Object -FilePath loadtest/results.txt
Write-Host "Results saved to loadtest\results.txt" -ForegroundColor Green
