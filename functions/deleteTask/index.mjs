import { DynamoDBClient, DeleteItemCommand } from "@aws-sdk/client-dynamodb";
import { SQSClient, SendMessageCommand } from "@aws-sdk/client-sqs";
const dynamo = new DynamoDBClient({ region: "us-east-1" });
const sqs = new SQSClient({ region: "us-east-1" });
export const handler = async (event) => {
  const taskId = event.pathParameters.taskId;
  await dynamo.send(
    new DeleteItemCommand({
      TableName: "Tasks",
      Key: { taskId: { S: taskId } },
    })
  );
  await sqs.send(
    new SendMessageCommand({
      QueueUrl: process.env.SQS_QUEUE_URL,
      MessageBody: JSON.stringify({
        eventType: "TASK_DELETED",
        taskId,
        timestamp: new Date().toISOString(),
      }),
    })
  );
  return {
    statusCode: 200,
    body: JSON.stringify({ message: "Tache supprimee" }),
  };
};
