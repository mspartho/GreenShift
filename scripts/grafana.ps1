# Open Grafana on http://localhost:3000 through a private tunnel (no public load balancer = no extra cost).
# Run from the repository root:   .\scripts\grafana.ps1     (press Ctrl+C to close)
$encoded  = kubectl get secret monitoring-grafana -n monitoring -o jsonpath="{.data.admin-password}"
if (-not $encoded) { throw "Grafana is not installed yet - run .\scripts\start.ps1 first" }
$password = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($encoded))

Write-Host "Grafana:   http://localhost:3000/d/greenshift" -ForegroundColor Green
Write-Host "User:      admin"
Write-Host "Password:  $password"
Write-Host "Press Ctrl+C here to close Grafana."
Start-Process "http://localhost:3000/d/greenshift"
kubectl port-forward -n monitoring svc/monitoring-grafana 3000:80
