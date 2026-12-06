# 🪐 TaskOrbit

A todo app with priorities, categories, due dates, search, live stats, dark mode and a REST API.
Node.js + Express, containerised and ready for **AWS ECR + ECS Fargate** behind an Application Load Balancer.

```
Browser ──► ALB (:80) ──► ECS Fargate tasks (:8000) ◄── image from ECR
                                   ▲
              GitHub Actions / Jenkins: test → scan → build → push ECR → deploy ECS
```

## Run locally
```bash
npm install && npm test
npm start                     # http://localhost:8000
# or
docker compose up --build
```

## API
| Method | Path | Notes |
|---|---|---|
| GET | `/health` | ALB health check |
| GET | `/api/todos?status=active\|done&category=&q=` | list/filter |
| POST | `/api/todos` | `{title, priority, category, due}` |
| PUT | `/api/todos/:id` | partial update |
| DELETE | `/api/todos/:id` | |
| DELETE | `/api/todos?completed=true` | clear done |
| GET | `/api/stats` | totals, overdue, completion % |

## Deploy to AWS (ECR + ECS)

Prereqs: AWS CLI configured, Docker, Terraform >= 1.5.

**1. Create ECR first (the ECS service needs an image to start)**
```bash
cd terraform
terraform init
terraform apply -target=aws_ecr_repository.app
```

**2. Push the first image**
```bash
cd ..
./scripts/deploy.sh      # will fail at the ECS step until step 3 - that's fine, the image is pushed
```
Or manually:
```bash
REGION=ap-south-1; ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
aws ecr get-login-password --region $REGION | docker login --username AWS --password-stdin $ACCOUNT.dkr.ecr.$REGION.amazonaws.com
docker build -t taskorbit .
docker tag taskorbit:latest $ACCOUNT.dkr.ecr.$REGION.amazonaws.com/taskorbit:latest
docker push $ACCOUNT.dkr.ecr.$REGION.amazonaws.com/taskorbit:latest
```

**3. Create the rest (VPC, ALB, ECS cluster/service, IAM, logs)**
```bash
cd terraform && terraform apply
terraform output alb_url      # open this in your browser
```

**4. Automate with CI/CD** (pick one)
- **GitHub Actions**: `.github/workflows/deploy.yml`. Add repo secrets `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ACCOUNT_ID`.
- **Jenkins**: `Jenkinsfile` (simple) or `DevSecOps/Jenkinsfile` (SonarQube + OWASP + Trivy). Credentials: `aws-creds` (username/password = access key/secret) and `aws-account-id` (secret text).
- **Azure DevOps**: `azure-pipelines.yml` (define the AWS variables as secret pipeline variables).

**Tear down:** `cd terraform && terraform destroy`

## Notes
- Todos are stored in a JSON file inside the container, so they are **ephemeral** and per-task. For real persistence move `load()/save()` in `app.js` to DynamoDB or RDS (add permissions to the `taskorbit-ecs-task-role`).
- Tasks run in public subnets with public IPs to avoid NAT Gateway cost; for production use private subnets + NAT/VPC endpoints and HTTPS (ACM cert on the ALB).
- Terraform's ECS service ignores `task_definition` changes because CI/CD registers new revisions.
- Costs: ALB + 2 Fargate tasks run roughly a few dollars per day; destroy when done.
