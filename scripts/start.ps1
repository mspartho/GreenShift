# Start a GreenShift work session: create the cluster, connect kubectl, deploy the app.
# Run from the repository root:   .\scripts\start.ps1
$Project = "greenshift-pg6-123456"
$Zone    = "europe-north1-b"

Write-Host "1/4 Creating the GKE cluster with Terraform (about 10 minutes)..." -ForegroundColor Green
terraform -chdir=infra/terraform apply -auto-approve
if ($LASTEXITCODE -ne 0) { throw "Terraform failed" }

Write-Host "2/4 Connecting kubectl to the cluster..." -ForegroundColor Green
gcloud container clusters get-credentials greenshift --zone $Zone --project $Project
if ($LASTEXITCODE -ne 0) { throw "Could not connect to the cluster" }

Write-Host "3/4 Creating the namespace and database password (never stored in git)..." -ForegroundColor Green
kubectl apply -f k8s/namespace.yaml
$exists = kubectl get secret postgres-credentials -n greenshift --ignore-not-found -o name
if (-not $exists) {
    $password = [guid]::NewGuid().ToString("N")
    kubectl create secret generic postgres-credentials -n greenshift `
        --from-literal=POSTGRES_USER=greenshift `
        --from-literal=POSTGRES_DB=greenshift `
        --from-literal=POSTGRES_PASSWORD=$password
}

Write-Host "4/4 Deploying GreenShift..." -ForegroundColor Green
kubectl apply -k k8s
if ($LASTEXITCODE -ne 0) { throw "kubectl apply failed" }
kubectl rollout status deployment/frontend -n greenshift --timeout=300s
kubectl rollout status deployment/api -n greenshift --timeout=300s

Write-Host ""
Write-Host "Done. The load balancer takes 5-10 minutes to get a public address. Watch it with:" -ForegroundColor Green
Write-Host "  kubectl get ingress -n greenshift --watch"
