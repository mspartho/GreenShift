# End a GreenShift work session.
# Removes the app FIRST, so the load balancer and the database disk are deleted properly
# (deleting only the cluster can leave them behind, still costing money). Then deletes the cluster.
# Run from the repository root:   .\scripts\stop.ps1
$Project = "greenshift-pg6-123456"

Write-Host "1/3 Removing the app, load balancer and database disk (a few minutes)..." -ForegroundColor Yellow
kubectl delete -k k8s --ignore-not-found --wait=true --timeout=10m

Write-Host "2/3 Deleting the GKE cluster with Terraform (about 5 minutes)..." -ForegroundColor Yellow
terraform -chdir=infra/terraform apply -auto-approve -var="cluster_on=false"
if ($LASTEXITCODE -ne 0) { throw "Terraform failed - run this script again" }

Write-Host "3/3 Checking nothing is left that costs money (both lists should be empty):" -ForegroundColor Yellow
gcloud compute forwarding-rules list --project $Project
gcloud compute disks list --project $Project

Write-Host ""
Write-Host "Session ended. Next time run .\scripts\start.ps1" -ForegroundColor Green
