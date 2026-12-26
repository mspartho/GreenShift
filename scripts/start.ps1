# Start a GreenShift work session: create the cluster, connect kubectl, deploy the app.
# Run from the repository root:   .\scripts\start.ps1
$Project = "greenshift-pg6-123456"
$Zone    = "europe-north1-b"

Write-Host "1/5 Creating the GKE cluster with Terraform (about 10 minutes)..." -ForegroundColor Green
terraform -chdir=infra/terraform apply -auto-approve
if ($LASTEXITCODE -ne 0) { throw "Terraform failed" }

Write-Host "2/5 Connecting kubectl to the cluster..." -ForegroundColor Green
gcloud container clusters get-credentials greenshift --zone $Zone --project $Project
if ($LASTEXITCODE -ne 0) { throw "Could not connect to the cluster" }

Write-Host "3/5 Creating the namespace and database password (never stored in git)..." -ForegroundColor Green
kubectl apply -f k8s/namespace.yaml
$exists = kubectl get secret postgres-credentials -n greenshift --ignore-not-found -o name
if (-not $exists) {
    $password = [guid]::NewGuid().ToString("N")
    kubectl create secret generic postgres-credentials -n greenshift `
        --from-literal=POSTGRES_USER=greenshift `
        --from-literal=POSTGRES_DB=greenshift `
        --from-literal=POSTGRES_PASSWORD=$password
}

Write-Host "4/5 Deploying GreenShift..." -ForegroundColor Green
kubectl apply -k k8s
if ($LASTEXITCODE -ne 0) { throw "kubectl apply failed" }
kubectl rollout status deployment/frontend -n greenshift --timeout=300s
kubectl rollout status deployment/api -n greenshift --timeout=300s

Write-Host "5/5 Installing monitoring: Prometheus + Grafana (about 3 minutes)..." -ForegroundColor Green
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts --force-update | Out-Null
$grafanaPassword = [guid]::NewGuid().ToString("N").Substring(0, 16)
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack --version 96.10.0 `
    --namespace monitoring --create-namespace `
    -f k8s/monitoring/values.yaml `
    --set grafana.adminPassword=$grafanaPassword `
    --wait --timeout 10m
if ($LASTEXITCODE -ne 0) {
    Write-Warning "Monitoring did not install. The app still works; run this script again to retry."
} else {
    kubectl apply -f k8s/monitoring/servicemonitor-api.yaml -f k8s/monitoring/dashboard-greenshift.yaml
}

Write-Host ""
Write-Host "Done. The load balancer takes 5-10 minutes to get a public address. Watch it with:" -ForegroundColor Green
Write-Host "  kubectl get ingress -n greenshift --watch"
Write-Host "Grafana dashboards:  .\scripts\grafana.ps1" -ForegroundColor Green
Write-Host "Load test:           .\scripts\loadtest.ps1" -ForegroundColor Green
