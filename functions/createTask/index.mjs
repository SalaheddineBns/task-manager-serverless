import { DynamoDBClient, PutItemCommand } from "@aws-sdk/client-dynamodb";
import { PublishCommand, SNSClient } from "@aws-sdk/client-sns";
import { SendMessageCommand, SQSClient } from "@aws-sdk/client-sqs";
import { randomUUID } from "crypto";

const dynamo = new DynamoDBClient({ region: "us-east-1" });
const sns = new SNSClient({ region: "us-east-1" });
const sqs = new SQSClient({ region: "us-east-1" });

export const handler = async (event) => {
  try {
    const body = JSON.parse(event.body);
    const taskId = randomUUID();
    const now = new Date().toISOString();
    // 1. Sauvegarder dans DynamoDB
    await dynamo.send(
      new PutItemCommand({
        TableName: "Tasks",
        Item: {
          taskId: { S: taskId },
          title: { S: body.title },
          description: { S: body.description || "" },
          status: { S: "TODO" },
          priority: { S: body.priority || "MEDIUM" },
          createdAt: { S: now },
          updatedAt: { S: now },
        },
      })
    );

    // 2. Notifier via SNS
    await sns.send(
      new PublishCommand({
        TopicArn: process.env.SNS_TOPIC_ARN,
        Subject: "Nouvelle tache creee",
        Message: JSON.stringify({
          taskId,
          title: body.title,
          priority: body.priority || "MEDIUM",
          createdAt: now,
        }),
      })
    );

    // 3. Envoyer un evenement dans SQS
    await sqs.send(
      new SendMessageCommand({
        QueueUrl: process.env.SQS_QUEUE_URL,
        MessageBody: JSON.stringify({
          eventType: "TASK_CREATED",
          taskId,
          timestamp: now,
        }),
      })
    );
    //API Gateway expects exactly this format to transform the Lambda response into an HTTP response.
    return {
      statusCode: 201,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId, message: "Tache creee" }),
    };
  } catch (error) {
    console.error("Error:", error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Erreur interne" }),
    };
  }
};
