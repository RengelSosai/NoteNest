const crypto = require("node:crypto");
module.exports = function privateBucket(bucket) {
  const {
    S3Client,
    PutObjectCommand,
    DeleteObjectCommand,
    GetObjectCommand,
  } = require("@aws-sdk/client-s3");
  const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
  const client = new S3Client({});
  const args = (Key) => ({ Bucket: bucket, Key });
  return {
    stream: async (key) =>
      (await client.send(new GetObjectCommand(args(key)))).Body,
    read: async (key) =>
      Buffer.from(
        await (
          await client.send(new GetObjectCommand(args(key)))
        ).Body.transformToByteArray(),
      ),
    put: async (Body, ext = "", type = "application/pdf") => {
      const key = crypto.randomUUID() + ext;
      await client.send(
        new PutObjectCommand({
          ...args(key),
          Body,
          ContentType: type,
        }),
      );
      return key;
    },
    remove: (key) => client.send(new DeleteObjectCommand(args(key))),
    link: (key) =>
      getSignedUrl(
        client,
        new GetObjectCommand({
          ...args(key),
          ResponseContentDisposition: 'attachment; filename="resource.pdf"',
        }),
        { expiresIn: 60 },
      ),
  };
};
