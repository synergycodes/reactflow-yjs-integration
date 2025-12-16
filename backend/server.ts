import {
  Server,
  type onLoadDocumentPayload,
  type onStoreDocumentPayload,
} from "@hocuspocus/server";
import { open } from "sqlite";
import sqlite3 from "sqlite3";
import * as Y from "yjs";

const db = await open({
  filename: "./hocuspocus.db",
  driver: sqlite3.Database,
});

await db.exec(`
  CREATE TABLE IF NOT EXISTS documents (
    name TEXT PRIMARY KEY,
    data BLOB,
    updated_at INTEGER
  )
`);

const onLoadDocument = async ({
  documentName,
  document,
}: onLoadDocumentPayload): Promise<void> => {
  const row = await db.get(
    "SELECT data FROM documents WHERE name = ?",
    documentName
  );

  if (!row) return;

  const update = new Uint8Array(row.data);
  Y.applyUpdate(document, update);
};

const onStoreDocument = async ({
  documentName,
  document,
}: onStoreDocumentPayload): Promise<void> => {
  const update = Y.encodeStateAsUpdate(document);

  await db.run(
    `
      INSERT INTO documents (name, data, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(name)
      DO UPDATE SET
        data = excluded.data,
        updated_at = excluded.updated_at
      `,
    documentName,
    Buffer.from(update),
    Date.now()
  );
};

const server = new Server({
  port: 1234,
  onLoadDocument,
  onStoreDocument,
});

server.listen();
