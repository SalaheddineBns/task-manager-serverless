import {
  DynamoDBClient,
  GetItemCommand,
  ScanCommand,
} from "@aws-sdk/client-dynamodb";

const dynamo = new DynamoDBClient({ region: "us-east-1" });

export const handler = async (event) => {
  const taskId = event.pathParameters?.taskId;
  if (taskId) {
    // GET /tasks/{taskId} - une seule tache
    const result = await dynamo.send(
      new GetItemCommand({
        TableName: "Tasks",
        Key: { taskId: { S: taskId } },
      })
    );
    if (!result.Item)
      return {
        statusCode: 404,
        body: JSON.stringify({ error: "Tache non trouvee" }),
      };
    return { statusCode: 200, body: JSON.stringify(result.Item) };
  }
  // GET /tasks - toutes les taches
  const result = await dynamo.send(new ScanCommand({ TableName: "Tasks" }));
  return { statusCode: 200, body: JSON.stringify(result.Items) };
};
