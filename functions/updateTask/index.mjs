import { DynamoDBClient, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
const dynamo = new DynamoDBClient({ region: "us-east-1" });
export const handler = async (event) => {
  const taskId = event.pathParameters.taskId;
  const body = JSON.parse(event.body);
  const now = new Date().toISOString();
  const result = await dynamo.send(
    new UpdateItemCommand({
      TableName: "Tasks",
      Key: { taskId: { S: taskId } },
      UpdateExpression: "SET #s = :s, title = :t, updatedAt = :u",
      ExpressionAttributeNames: { "#s": "status" },
      ExpressionAttributeValues: {
        ":s": { S: body.status },
        ":t": { S: body.title },
        ":u": { S: now },
      },
      ReturnValues: "ALL_NEW",
    })
  );
  return { statusCode: 200, body: JSON.stringify(result.Attributes) };
};
