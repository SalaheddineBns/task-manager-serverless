# Serverless Task Manager API on AWS

Practical companion code for the Medium article: [Build a Serverless Task Manager API on AWS in Under 1 Hour](https://medium.com/@benkhanoussalah/build-a-serverless-task-manager-api-on-aws-in-under-1-hour-8c173525d523)

## Architecture

![Architecture](images/image.png)

```
Client → API Gateway → Lambda Functions → DynamoDB
                                       → SNS (notifications)
                                       → SQS (event queue)
```

All four Lambda functions share a single IAM role (`TaskManagerLambdaRole`) and are exposed via API Gateway REST endpoints.

## Project Structure

```
task-manager-serverless/
├── functions/
│   ├── createTask/     # POST /tasks
│   ├── getTask/        # GET  /tasks  &  GET /tasks/{taskId}
│   ├── updateTask/     # PUT  /tasks/{taskId}
│   └── deleteTask/     # DELETE /tasks/{taskId}
├── lambda-policy.json  # IAM permissions policy for the Lambda role
└── trust-policy.json   # IAM trust policy (allows Lambda to assume the role)
```

## AWS Services Used

| Service | Purpose |
|---|---|
| **API Gateway** | HTTP REST API — routes requests to the right Lambda |
| **Lambda** | Serverless compute — one function per CRUD operation |
| **DynamoDB** | NoSQL database — stores tasks with `taskId` as partition key |
| **SNS** | Publishes a notification on every task creation |
| **SQS** | Receives task events (`TASK_CREATED`, `TASK_DELETED`) for async processing |
| **IAM** | Role + policy granting Lambdas the minimum required permissions |

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `POST` | `/tasks` | Create a new task |
| `GET` | `/tasks` | List all tasks |
| `GET` | `/tasks/{taskId}` | Get a single task |
| `PUT` | `/tasks/{taskId}` | Update task status/title |
| `DELETE` | `/tasks/{taskId}` | Delete a task |

### Create Task — request body

```json
{
  "title": "My task",
  "description": "Optional description",
  "priority": "HIGH"
}
```

`priority` accepts: `LOW`, `MEDIUM` (default), `HIGH`.

## Setup & Deployment

### Prerequisites

- AWS account
- [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/install-cliv2.html) configured
- Node.js 18+

### 1. Create the DynamoDB table

```bash
aws dynamodb create-table \
  --table-name Tasks \
  --attribute-definitions AttributeName=taskId,AttributeType=S \
  --key-schema AttributeName=taskId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  --region us-east-1
```

### 2. Create SNS topic and SQS queue

```bash
# SNS
aws sns create-topic --name TaskNotifications --region us-east-1

# SQS
aws sqs create-queue --queue-name TaskEventsQueue --region us-east-1
```

Note the ARNs returned — you will need them as Lambda environment variables.

### 3. Create the IAM role

```bash
# Trust policy
aws iam create-role \
  --role-name TaskManagerLambdaRole \
  --assume-role-policy-document file://trust-policy.json

# Permissions policy (replace YOUR_ACCOUNT_ID first)
aws iam put-role-policy \
  --role-name TaskManagerLambdaRole \
  --policy-name TaskManagerPolicy \
  --policy-document file://lambda-policy.json
```

> **Before running:** replace every `YOUR_ACCOUNT_ID` placeholder in `lambda-policy.json` with your real AWS account ID.

### 4. Install dependencies and package each function

```bash
for fn in createTask getTask updateTask deleteTask; do
  cd functions/$fn
  npm install
  zip -r ../../${fn}.zip .
  cd ../..
done
```

### 5. Deploy Lambda functions

```bash
ROLE_ARN="arn:aws:iam::YOUR_ACCOUNT_ID:role/TaskManagerLambdaRole"
SNS_ARN="arn:aws:sns:us-east-1:YOUR_ACCOUNT_ID:TaskNotifications"
SQS_URL="https://sqs.us-east-1.amazonaws.com/YOUR_ACCOUNT_ID/TaskEventsQueue"

for fn in createTask getTask updateTask deleteTask; do
  aws lambda create-function \
    --function-name $fn \
    --runtime nodejs18.x \
    --handler index.handler \
    --role $ROLE_ARN \
    --zip-file fileb://${fn}.zip \
    --environment "Variables={SNS_TOPIC_ARN=$SNS_ARN,SQS_QUEUE_URL=$SQS_URL}" \
    --timeout 30 \
    --region us-east-1
done
```

### 6. Create API Gateway and wire up the routes

Follow the step-by-step walkthrough in the [Medium article](https://medium.com/@benkhanoussalah/build-a-serverless-task-manager-api-on-aws-in-under-1-hour-8c173525d523).

## Environment Variables

Each Lambda function reads these at runtime (set via the AWS console or CLI):

| Variable | Description |
|---|---|
| `SNS_TOPIC_ARN` | ARN of the `TaskNotifications` SNS topic |
| `SQS_QUEUE_URL` | URL of the `TaskEventsQueue` SQS queue |

Do **not** commit `.env` files — they are listed in `.gitignore`.

## License

MIT
